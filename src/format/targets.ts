import * as v from 'valibot';
import { isJsonData } from './json.ts';
import { PlaceTagListSchema } from './place-tags.ts';
import { hookRules, type ShardHooks } from './hooks.ts';
import type { StateFieldRows, StateSchema } from './state.ts';
import type { ShardScriptBindings } from './scripts.ts';
import type { ShardItems } from './items.ts';

const id = v.pipe(v.string(), v.regex(/^[a-z][a-zA-Z0-9.-]*$/u), v.maxLength(128));
const finite = v.pipe(v.number(), v.finite());
const coord = v.pipe(finite, v.minValue(-250), v.maxValue(250));
/** How many talks a shard may declare. */
const TALK_ROWS = 64;
const NO_BINDINGS = 0;
/** A prompt's place, reach and text: an interaction's, and a talk's (TE-ENG3). */
/** HA8 (G12): a placed row's optional tags, declared in `world/tags`. */
const placeTags = v.exactOptional(PlaceTagListSchema);
const prompt = { id, tags: placeTags, at: v.tuple([coord, coord, coord]), radius: v.pipe(finite, v.minValue(0.1), v.maxValue(8)), label: v.pipe(v.string(), v.minLength(1), v.maxLength(128)) };
/** A use target: its prompt runs `scene`. `unless` (TE-ENG6) names a `hooks.conditions` row: while it holds, the use is
 *  spent and its prompt is gone (a lit brazier). */
const interactionRow = v.strictObject({ ...prompt, scene: id, unless: v.exactOptional(id) });
const FLAG_NAME_MIN = 1;
const FLAG_NAME_MAX = 128;
const questFlag = v.pipe(v.string(), v.minLength(FLAG_NAME_MIN), v.maxLength(FLAG_NAME_MAX));
const itemActionRow = v.strictObject({ scene: id, item: id, action: v.picklist([3, 4]), setsFlag: v.exactOptional(questFlag) });
/** Named panels and colliders follow published state; interactions enqueue a named scene on the existing input path. */
export const TargetsSchema: v.GenericSchema<ShardTargetsInput, ShardTargets> = v.strictObject({
  panels: v.pipe(v.array(v.strictObject({ panel: id, scope: v.picklist(['shared', 'player']), fieldId: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(0x7fffffff)), equals: finite, visibleWhenMatched: v.boolean(), colliders: v.array(id), activeWhenMatched: v.boolean() })), v.maxLength(64)),
  interactions: v.pipe(v.array(interactionRow), v.maxLength(64)),
  itemActions: v.exactOptional(v.pipe(v.array(itemActionRow), v.maxLength(64))),
  itemFields: v.exactOptional(v.pipe(v.array(v.strictObject({ item: id, fieldId: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(0x7fffffff)), property: v.picklist(['fuel', 'lit', 'taken']) })), v.maxLength(64))),
  /** TE-ENG3: a quest-giver who talks from rows. `at` is its feet; its talk prompt stands over them and reaches `radius`. E
   *  opens its `quests.dialogue` tree on the player's node. `figure` names the props model or panel that draws it; none: a
   *  stand-in figure. It is never a combat target. */
  talks: v.exactOptional(v.pipe(v.array(v.strictObject({ ...prompt, dialogue: id, figure: v.exactOptional(id) })), v.maxLength(TALK_ROWS))),
});
/** Plain target bindings, without authored callbacks or collider mutations. */

/** A declared lever-action (TE-ENG2) is the one weapon an item scene may name: its action 3 takes it from a rack, 4 reloads it. */
const LEVER_FAMILY = 'kit.lever';
/** A melee weapon an item scene takes off its rack (action 3), TEMPLATE-E2E TC-E4. */
const MELEE_FAMILY = 'kit.melee', RACK_TAKE = 3;
/** Each row's id. */
function idsOf(rows: readonly Readonly<{ id: string }>[]): Set<string> {
  const out = new Set<string>();
  for (const row of rows) {
    out.add(row.id);
  }
  return out;
}
/** An item use writes only a flag declared by this shard's quest contract. */
function itemActionFlags(actions: readonly Readonly<{ setsFlag?: string }>[], flags: readonly string[]): string[] {
  for (const row of actions) {
    if (row.setsFlag !== undefined && !flags.includes(row.setsFlag)) {
      return ['declared item action quest flags'];
    }
  }
  return [];
}
/** TE-ENG6: an interaction's `unless` names a declared condition a page can read: a shared field, or a player field an
 *  item projects (the page sees no other player field). */
function unlessRefused(
  rows: readonly Readonly<{ unless?: string }>[],
  conditions: readonly Readonly<{ id: string; scope: string; fieldId: number }>[],
  projected: ReadonlySet<number>,
): boolean {
  for (const row of rows) {
    const condition = row.unless === undefined ? undefined : conditions.find((entry): boolean => entry.id === row.unless);
    if (row.unless !== undefined && (condition === undefined || (condition.scope !== 'shared' && !projected.has(condition.fieldId)))) {
      return true;
    }
  }
  return false;
}
/** TE-ENG6: a panel on a projected player field is drawn only: the server's colliders read the script's fields, which a
 *  projection never writes, so a collider there would stand differently on the page and the server. */
function projectedColliders(panels: readonly Readonly<{ scope: string; fieldId: number; colliders: readonly string[] }>[], projected: ReadonlySet<number>): boolean {
  for (const panel of panels) {
    const [collider] = panel.colliders;
    if (panel.scope === 'player' && projected.has(panel.fieldId) && collider !== undefined) {
      return true;
    }
  }
  return false;
}
/** A tool projects its fuel or light; a kit.lever (TE-ENG6) whether this player has taken it from its rack. */
function projects(items: readonly Readonly<{ id: string; kind: string; family?: string }>[], row: Readonly<{ item: string; property: string }>): boolean {
  const item = items.find((entry) => entry.id === row.item);
  if (row.property === 'taken') {
    return item?.kind === 'weapon' && item.family === LEVER_FAMILY;
  }
  return item?.kind === 'tool';
}
/** TE-ENG6: what a spent use and a projected panel may read. */
function spentRules(
  targets: Readonly<{
    interactions: readonly Readonly<{ unless?: string }>[];
    panels: readonly Readonly<{ scope: string; fieldId: number; colliders: readonly string[] }>[];
    itemFields?: readonly Readonly<{ fieldId: number }>[];
  }>,
  conditions: readonly Readonly<{ id: string; scope: string; fieldId: number }>[],
  scriptFields: readonly number[]): string[] {
  const projected = new Set<number>();
  for (const row of targets.itemFields ?? []) {
    projected.add(row.fieldId);
  }
  const errors: string[] = [];
  if (unlessRefused(targets.interactions, conditions, new Set([...projected, ...scriptFields]))) {
    errors.push('declared target interaction conditions');
  }
  if (projectedColliders(targets.panels, projected)) {
    errors.push('declared item projection colliders');
  }
  return errors;
}
/** TE-ENG3: a talk speaks a declared tree no other talk speaks, under its own id (never an interaction's), drawn by a props figure. */
function talksRefused(
  targets: Readonly<{ interactions: readonly Readonly<{ id: string }>[]; talks?: readonly Readonly<{ id: string; dialogue: string; figure?: string }>[] }>,
  shard: Readonly<{ quests?: Readonly<{ dialogue: readonly Readonly<{ id: string }>[] }> }>,
  props: Readonly<{ panels: readonly Readonly<{ id: string }>[]; models?: readonly Readonly<{ id: string }>[] }> | null,
): boolean {
  const ids = idsOf(targets.interactions);
  const spoken = new Set<string>();
  const trees = idsOf(shard.quests?.dialogue ?? []);
  const figures = idsOf([...props?.panels ?? [], ...props?.models ?? []]);
  for (const row of targets.talks ?? []) {
    if (ids.has(row.id) || spoken.has(row.dialogue) || !trees.has(row.dialogue) || (row.figure !== undefined && !figures.has(row.figure))) {
      return true;
    }
    ids.add(row.id);
    spoken.add(row.dialogue);
  }
  return false;
}
/** The script lane publishes each visible numeric player field to its owner. */
function ownedScriptFields(fields: readonly Readonly<StateFieldRows>[], hasBindings: boolean): number[] {
  if (!hasBindings) {
    return [];
  }
  return fields.filter((field): boolean => field.privacy !== 'host' && field.type !== 'string').map((field): number => field.id);
}
/** Refuse dangling identities, private fields and two writers for the same visual or collider. */
export function targetRules(targets: ShardTargets, shard: { state: v.InferOutput<typeof StateSchema>; hooks: ShardHooks; sim: { scripts: readonly string[]; bindings: ShardScriptBindings }; items: ShardItems; quests?: { dialogue: readonly { id: string }[]; flags?: readonly string[] } }, props: { panels: readonly { id: string }[]; colliders: readonly { id: string }[]; models?: readonly { id: string }[] } | null): string[] {
  const errors = hookRules({ conditions: targets.panels.map((row) => ({ id: row.panel, ...row })), scenes: [] }, shard.state);
  const panels = new Set(props?.panels.map((row) => row.id)), colliders = new Set(props?.colliders.map((row) => row.id)), scenes = new Set(shard.hooks.scenes.map((row) => row.id));
  const bound = targets.panels.flatMap((row) => row.colliders);
  if (new Set(bound).size !== bound.length || targets.panels.some((row) => !panels.has(row.panel) || row.colliders.some((collider) => !colliders.has(collider)))) errors.push('declared target panel/collider references');
  if (new Set(targets.interactions.map((row) => row.id)).size !== targets.interactions.length || targets.interactions.some((row) => !scenes.has(row.scene))) errors.push('declared target interaction scenes');
  const scriptFields = ownedScriptFields(shard.state.player, shard.sim.bindings.length > NO_BINDINGS);
  errors.push(...spentRules(targets, shard.hooks.conditions, scriptFields));
  if (targets.panels.length > 0 && shard.sim.bindings.length === 0) errors.push('target fields require script bindings');
  const actions = targets.itemActions ?? [], fields = targets.itemFields ?? [];
  if (new Set(actions.map((row) => row.scene)).size !== actions.length || actions.some((row) => !scenes.has(row.scene) || !shard.items.rows.some((item) => item.id === row.item && (item.kind === 'tool' || item.family === LEVER_FAMILY || item.family === MELEE_FAMILY && row.action === RACK_TAKE)))) errors.push('declared item action scenes');
  // TC-E7: item uses may raise only a declared quest flag, for the player who uses the scene.
  errors.push(...itemActionFlags(actions, shard.quests?.flags ?? []));
  if (new Set(fields.map((row) => row.fieldId)).size !== fields.length || fields.some((row) => {
    const field = shard.state.player.find((entry) => entry.id === row.fieldId);
    return !projects(shard.items.rows, row) || field === undefined || field.privacy === 'host' || field.type !== (row.property === 'fuel' ? 'f64' : 'bool') || (field.min ?? 0) > 0 || (field.max ?? 1) < 1;
  })) errors.push('declared item state projections');
  if (fields.length > 0 && shard.sim.scripts.length === 0) errors.push('item projections require declared state lane');
  if (talksRefused(targets, shard, props)) {
    errors.push('declared talk dialogues and figures');
  }
  return errors;
}

/** Ordered native ray and aim projections. Owners are concrete entered loans;
 * declarations contain only ids, memory exclusions and readiness policy. */
export const CombatTargetRowsSchema: v.GenericSchema<CombatTargetRowsInput, CombatTargetRows> = v.pipe(v.unknown(), v.check(isJsonData, 'Combat targets require plain JSON data'), v.strictObject({
  ray: v.exactOptional(v.strictObject({ sources: v.pipe(v.array(id), v.maxLength(32), v.check(ids => new Set(ids).size === ids.length)),
    result: v.picklist(['copy', 'in-place']), requires: v.exactOptional(v.literal('population.wildlife')) })),
  aim: v.exactOptional(v.strictObject({ exclude: v.pipe(v.array(v.strictObject({ field: id, equals: finite })), v.maxLength(16)),
    append: v.pipe(v.array(id), v.maxLength(32), v.check(ids => new Set(ids).size === ids.length)) })),
}), v.check(row => row.ray !== undefined || row.aim !== undefined));


/** Concrete entered owner selection for the existing ordered target reducer. */
export const DeclaredCombatTargetsSchema: v.StrictObjectSchema<{
  kind:v.LiteralSchema<'combat.targets',undefined>; rows:v.GenericSchema<unknown,CombatTargetRows>;
  bindings:v.GenericSchema<unknown,{id:string;kind:'arena-room'|'timed-encounters';owner:string}[]>;
},undefined> = v.strictObject({kind:v.literal('combat.targets'),rows:CombatTargetRowsSchema,
  bindings:v.pipe(v.array(v.strictObject({id,kind:v.picklist(['arena-room','timed-encounters']),owner:id})),v.maxLength(32),v.check(rows=>new Set(rows.map(row=>row.id)).size===rows.length,'Unique target owner bindings'))});

/** Admitted data contracts, independent of validator implementation metadata. */
export type ShardTargetsInput = ShardTargets;
interface ShardTargetsFields {
    panels: ({
        panel: string;
        scope: 'shared' | 'player';
        fieldId: number;
        equals: number;
        visibleWhenMatched: boolean;
        colliders: (string)[];
        activeWhenMatched: boolean;
    })[];
    interactions: ({
        id: string;
        tags?: (string)[];
        at: [
            number,
            number,
            number
        ];
        radius: number;
        label: string;
        scene: string;
        unless?: string;
    })[];
    itemActions?: ({
        scene: string;
        item: string;
        action: 3 | 4;
        /** Raise this declared quest flag for the player whose item use is accepted. */
        setsFlag?: string;
    })[];
    itemFields?: ({
        item: string;
        fieldId: number;
        property: 'fuel' | 'lit' | 'taken';
    })[];
    talks?: ({
        id: string;
        tags?: (string)[];
        at: [
            number,
            number,
            number
        ];
        radius: number;
        label: string;
        dialogue: string;
        figure?: string;
    })[];
}
export type ShardTargets = { [Key in keyof ShardTargetsFields]: ShardTargetsFields[Key] };
export type CombatTargetRowsInput = unknown;
interface CombatTargetRowsFields {
    ray?: {
        sources: (string)[];
        result: 'copy' | 'in-place';
        requires?: 'population.wildlife';
    };
    aim?: {
        exclude: ({
            field: string;
            equals: number;
        })[];
        append: (string)[];
    };
}
export type CombatTargetRows = { [Key in keyof CombatTargetRowsFields]: CombatTargetRowsFields[Key] };
