import * as v from 'valibot';
import { decisionContract } from './decision-frame-v2.ts';
import { happeningBindingRules, happeningId, happeningReferenceErrors } from './decision-happening.ts';
import { campBindingRules, campReferenceErrors } from './decision-camp.ts';
import { isJsonData } from './json.ts';
import { SCRIPT_COMMANDS, SCRIPT_EVENTS, SCRIPT_LISTS, SCRIPT_READS } from './script-abi-ids.ts';
import { CAMP_COMMANDS, SENSE_EVENTS, WEATHER_EVENTS, WORLD_READS } from './script-abi-world.ts';
import { SCRIPT_LIMITS } from './scriptLimits.ts';
import { SCRIPT_SIDES, VIEW_WRITES_GAMEPLAY, isViewCommand } from './script-sides.ts';

function keys<T extends Readonly<Record<string, number>>>(table: T): (keyof T & string)[] { return Object.keys(table); }
const id = v.pipe(v.string(), v.regex(/^[A-Za-z][A-Za-z0-9.:-]*$/u), v.maxLength(128));
const local = v.pipe(v.string(), v.regex(/^[A-Za-z_][A-Za-z0-9_.-]*$/u), v.maxLength(64));
const finite = v.pipe(v.number(), v.finite());
const positive = v.pipe(finite, v.integer(), v.minValue(1), v.maxValue(0x7fffffff));
const HIT_TAG_LENGTH = 64;
/** WASM-HOST H8 (W9): the sim lane's fast rate, and the most a row writes for why it needs it. */
const SIM_RATE = { fast: 30, reason: 200 } as const;
const HIT_TAGS = 16;
const hitTag = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9_-]*(?:\.[a-z0-9_-]+)+$/u), v.maxLength(HIT_TAG_LENGTH));
const hitTags = v.pipe(v.record(local, hitTag), v.check((value: Readonly<Record<string, string>>): boolean => Object.keys(value).length <= HIT_TAGS, 'at most 16 hit tags'));
const aliases = v.pipe(v.record(local, id), v.check(value => Object.keys(value).length <= 256, 'bounded script id map'));
const unique = (values: readonly unknown[]): boolean => new Set(values).size === values.length;
const readNames: ("x" | "y" | "z" | "yaw" | "hpShare" | "alive" | "field" | "distance" | "nearestPlayer" | "flag" | "timerLeft" | "random" | "actorInZone" | "playersInZone" | "moving" | "strikeState" | "playerFlag" | "spawnGroupAlive" | "bearing" | "bodyX" | "bodyY" | "bodyZ" | "bodyAlive" | "bodyYaw" | "bodyVisible" | "playerIntent" | "worldLight" | "waterLevel" | "weatherShare" | "night" | "weatherChannel" | "actorsInZone" | "playersWithin" | "groundHeight" | "nearestWalkable" | "path" | "radial" | "declaredFloor")[] = [...keys(SCRIPT_READS), ...keys(SCRIPT_LISTS)];
const state = v.strictObject({ name: local, type: v.picklist(['bool', 'i32', 'f64']), default: v.union([v.boolean(), finite]),
  scope: v.picklist(['binding', 'actor', 'player']), min: v.exactOptional(finite), max: v.exactOptional(finite) });
/** Named ids that must resolve in another platform section. Timers are binding-local names. */
export const SCRIPT_REFERENCE_KINDS = ['actors', 'moves', 'strikes', 'cues', 'fields', 'flags', 'zones', 'spots', 'targets', 'spawns', 'signals', 'facts', 'rewards', 'channels', 'impulses', 'weather', 'bodies', 'colliders'] as const;
export type ScriptReferenceKind = typeof SCRIPT_REFERENCE_KINDS[number];
/** @deprecated HOST-AUDIT HA27: use `SCRIPT_REFERENCE_KINDS` (kept one release). */
// oxlint-disable-next-line import/group-exports, import/exports-last -- a deprecated HA27 alias beside its new name, kept one release
export const SCRIPT_V1_REFERENCE_KINDS: typeof SCRIPT_REFERENCE_KINDS = SCRIPT_REFERENCE_KINDS;
/** @deprecated HOST-AUDIT HA27: use `ScriptReferenceKind` (kept one release). */
// oxlint-disable-next-line import/group-exports, import/exports-last -- a deprecated HA27 alias beside its new name, kept one release
export type ScriptV1ReferenceKind = ScriptReferenceKind;
const rowEntries = {
  // SERVER-PARITY SS7: `sim` is server-owned gameplay; `view` runs on the page only and writes no gameplay (row rules).
  // Per-frame view is still the v2 view lane's (view/modules, client view.program).
  // WASM-HOST H13: '2.0' is the same row compiled as an ABI v2 module over the decision frame (decisionLayoutV2). A view
  // row may be '2.0' too (HOST-AUDIT HA27 follow-up): the page runs it, it keeps the view rules (view commands only, no 30
  // Hz, no input edges), and sim/scripts and spawn rows stay sim (script-sides, spawnScripts).
  id, abi: v.picklist(['1.0', '2.0']), side: v.picklist(SCRIPT_SIDES),
  module: v.pipe(v.string(), v.regex(/^blobs\/wasm\/[a-f0-9]{64}\.wasm$/u)),
  source: v.pipe(v.string(), v.maxLength(256), v.regex(/^behaviour\/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.as$/u),
    v.check(value => !value.split('/').includes('generated'), 'authored script source, not generated glue')),
  sourceHash: v.exactOptional(v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/u))),
  // CC59: `brain` hooks a script onto a brain-owned creature; the brain keeps its body (no move, strike or stop).
  // HOST-AUDIT HA19: `happening` binds a row to a quests/quests happening: active while one runs (its `active` flag)
  binding: v.union([v.strictObject({ encounter: id }), v.strictObject({ quest: id }), v.strictObject({ zone: id }), v.strictObject({ shard: v.literal(true) }), v.strictObject({ spawnGroup: id }), v.strictObject({ brain: id }), v.strictObject({ happening: happeningId }), v.strictObject({ camp: id })]),
  pages: v.optional(v.pipe(positive, v.maxValue(4)), 1), onFail: v.picklist(['hold', 'reset', 'skip']),
  on: v.pipe(v.array(v.picklist(keys(SCRIPT_EVENTS))), v.minLength(1), v.maxLength(28), v.check(values => unique(values), 'unique subscribed events')),
  // WASM-HOST H8 (W9): 10 Hz is the sim lane's rate; 30 Hz needs an ABI 2 row and its written reason.
  tick: v.optional(v.nullable(v.picklist([1, 2, 5, 10, SIM_RATE.fast])), null),
  tickReason: v.exactOptional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(SIM_RATE.reason))),
  // WASM-HOST H8: an ABI 2 row that reads its seats and their input edges (W28) in its v2 frame.
  inputs: v.exactOptional(v.literal(true)),
  reads: v.pipe(v.array(v.picklist(readNames)), v.maxLength(readNames.length), v.check(values => unique(values), 'unique script reads')),
  commands: v.pipe(v.array(v.picklist(keys(SCRIPT_COMMANDS))), v.maxLength(21), v.check(values => unique(values), 'unique script commands')),
  actors: v.optional(aliases, {}), moves: v.optional(aliases, {}), strikes: v.optional(aliases, {}), cues: v.optional(aliases, {}),
  fields: v.optional(aliases, {}), flags: v.optional(aliases, {}), zones: v.optional(aliases, {}), spots: v.optional(aliases, {}),
  targets: v.optional(aliases, {}), spawns: v.optional(aliases, {}), signals: v.optional(aliases, {}), facts: v.optional(aliases, {}),
  rewards: v.optional(aliases, {}), channels: v.optional(aliases, {}), impulses: v.optional(aliases, {}), weather: v.optional(aliases, {}),
  bodies: v.exactOptional(aliases), colliders: v.exactOptional(aliases),
  // CC59: combat tags a hit event reports as a mask, bit i for the i-th alias in sorted order.
  tags: v.exactOptional(hitTags),
  timers: v.optional(v.pipe(v.array(local), v.maxLength(64), v.check(values => unique(values), 'unique timer names')), []),
  stateVersion: positive, state: v.pipe(v.array(state), v.maxLength(16)),
  params: v.pipe(v.record(local, finite), v.check(value => Object.keys(value).length <= 32, 'bounded script parameters')),
} as const;
const row: v.GenericSchema<DecisionScriptRowInput, DecisionScriptRow> = v.strictObject(rowEntries);

/** Unused additive namespaces have no wire representation in pre-extension programs. */
function omitEmptyBodyMaps(script: DecisionScriptRow): DecisionScriptRow {
  const { bodies, colliders, ...original } = script;
  return { ...original, ...(bodies === undefined || Object.keys(bodies).length === 0 ? {} : { bodies }),
    ...(colliders === undefined || Object.keys(colliders).length === 0 ? {} : { colliders }) };
}
const reserved = new Set('abstract as assert async await boolean break case catch class const constructor continue debugger declare default delete do else enum export extends false final finally for from function get if implements import in instanceof interface is keyof let namespace never new null number of package private protected public readonly return set static string super switch symbol __proto__ prototype this throw true try type typeof undefined unknown var void while with yield bool i32 i64 f32 f64 usize'.split(' '));
/** The same generated identifier rule applies to all namespaces, slots and parameters. */
export function scriptIdentifier(name: string): string {
  const value = name.replaceAll(/[._-]+([A-Za-z0-9])/gu, (_match, next: string) => next.toUpperCase());
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/u.test(value) || reserved.has(name) || reserved.has(value)) throw new Error(`Invalid script binding identifier ${name}`);
  return value;
}
/** @deprecated HOST-AUDIT HA27: use `scriptIdentifier` (kept one release). */
// oxlint-disable-next-line import/group-exports, import/exports-last -- a deprecated HA27 alias beside its new name, kept one release
export const scriptV1Identifier: typeof scriptIdentifier = scriptIdentifier;
function validNames(names: readonly string[]): boolean {
  try { return unique(names.map(scriptIdentifier)); } catch { return false; }
}
/** Row-local checks, independent of any renderer, module execution or source-code evaluator. */
export function decisionScriptRowRules(script: DecisionScriptRow): string[] {
  const errors: string[] = [];
  if ('spawnGroup' in script.binding && (Object.keys(script.actors).length === 0 || script.state.some(slot => slot.scope !== 'actor')))
    errors.push('spawn groups declare members and actor-scoped simulation state');
  if ((script.tick !== null) !== script.on.includes('tick')) errors.push('tick subscription has a declared 1/2/5/10/30 Hz rate');
  if ((script.tick === SIM_RATE.fast) !== (script.tickReason !== undefined)) { errors.push('a 30 Hz row, and only one, gives its written reason (W9)'); }
  if ((script.tick === SIM_RATE.fast || script.inputs === true) && (script.abi !== '2.0' || script.side !== 'sim')) { errors.push('30 Hz and input edges are ABI 2 sim rows'); }
  if ('brain' in script.binding && (!Object.values(script.actors).includes(script.binding.brain)
    || script.commands.some((name): boolean => name === 'move' || name === 'strike' || name === 'stop'))) {
    errors.push('a brain hook names its creature and leaves move, strike and stop to the brain');
  }
  // Codex HA20 r2: the world reads and senses events are ABI 2 operations; HA9's weather events too
  if (script.abi !== '2.0' && (script.on.some((name): boolean => name in SENSE_EVENTS || name in WEATHER_EVENTS) || script.reads.some((name): boolean => name in WORLD_READS) || script.commands.some((name): boolean => name in CAMP_COMMANDS))) { errors.push('world reads, camp commands and senses events are ABI 2 rows'); }
  if (script.tags !== undefined && !validNames(Object.keys(script.tags))) { errors.push('unique nonreserved generated binding names'); }
  errors.push(...happeningBindingRules(script), ...campBindingRules(script));
  if (script.on.some(name => SCRIPT_EVENTS[name] >= 30) || script.commands.some(name => SCRIPT_COMMANDS[name] >= 100)) errors.push('simulation script uses only simulation ops');
  if (script.side === 'view' && !script.commands.every(isViewCommand)) { errors.push(VIEW_WRITES_GAMEPLAY); }
  for (const names of [...SCRIPT_REFERENCE_KINDS.map(kind => Object.keys(script[kind] ?? {})), script.timers, script.state.map(slot => slot.name), Object.keys(script.params)]) {
    if (!validNames(names)) errors.push('unique nonreserved generated binding names');
  }
  for (const slot of script.state) {
    if (slot.type === 'bool') {
      if (typeof slot.default !== 'boolean' || slot.min !== undefined || slot.max !== undefined) errors.push('typed script state defaults and bounds');
    } else {
      const low = slot.type === 'i32' ? -2147483648 : -Number.MAX_VALUE, high = slot.type === 'i32' ? 2147483647 : Number.MAX_VALUE;
      const min = slot.min ?? low, max = slot.max ?? high;
      if (typeof slot.default !== 'number' || slot.default < min || slot.default > max || min < low || max > high || min > max
        || (slot.type === 'i32' && ![slot.default, min, max].every(Number.isInteger))) errors.push('typed script state defaults and bounds');
    }
  }
  return [...new Set(errors)];
}
function safeInput(value: unknown): boolean {
  if (!isJsonData(value)) return false;
  const safe = (input: unknown): boolean => {
    if (typeof input !== 'object' || input === null) return true;
    return Object.entries(input).every(([key, child]) => !['__proto__', 'constructor', 'prototype'].includes(key) && safe(child));
  };
  return safe(value);
}

/** Plain platform section: v1 script rows. Existing v0 bindings remain a separate format during the W1 migration. */
/** A row's logical bindings as its section counts them: a spawn group's actors, else one; a camp row's bodies are the
 *  whole-file rule's to count (Codex HA15 r3: a camp may stand none). */
const NO_BINDINGS = 0;
function sectionBindings(value: { readonly binding: object; readonly actors: Readonly<Record<string, string>> }): number { if ('spawnGroup' in value.binding) { return Object.keys(value.actors).length; } return 'camp' in value.binding ? NO_BINDINGS : 1; }
export const DecisionScriptsSchema: v.GenericSchema<unknown, DecisionScripts> & { readonly pipe: readonly [unknown, unknown, v.ArraySchema<typeof row, undefined>, unknown, unknown, unknown, unknown, unknown] } = v.pipe(v.unknown(), v.check(safeInput, 'plain JSON without unsafe property names'), v.array(v.pipe(row, v.check(value => decisionScriptRowRules(value).length === 0, 'script row semantic rules'))),
  v.maxLength(64), v.check(rows => unique(rows.map(value => value.id)), 'unique script ids'),
  v.check(rows => rows.reduce((count, value) => count + sectionBindings(value), 0) <= 64, 'at most 64 logical decision bindings'),
  // HOST-AUDIT HA21 (S48): the host's instance cap, one budget for every shard (SCRIPT_LIMITS.instances).
  v.check(rows => new Set(rows.map(value => value.module)).size <= SCRIPT_LIMITS.instances, 'at most nine decision modules'),
  v.transform(rows => rows.map(omitEmptyBodyMaps)));

/** Exact authored script document: the original native admission validates the
 * untouched value, while the structural view preserves omitted default fields.
 * Runtime parsing still owns normalization and every resource/owner check. */
export const DecisionScriptRowDocumentSchema: v.GenericSchema<unknown, DecisionScriptRowInput> = v.pipe(
  v.unknown(), v.check(input => v.safeParse(DecisionScriptsSchema, [input]).success, 'Complete native script admission'),
  v.strictObject({ ...rowEntries,
    pages: v.exactOptional(rowEntries.pages.wrapped),
    tick: v.exactOptional(rowEntries.tick.wrapped),
    actors: v.exactOptional(rowEntries.actors.wrapped),
    moves: v.exactOptional(rowEntries.moves.wrapped),
    strikes: v.exactOptional(rowEntries.strikes.wrapped),
    cues: v.exactOptional(rowEntries.cues.wrapped),
    fields: v.exactOptional(rowEntries.fields.wrapped),
    flags: v.exactOptional(rowEntries.flags.wrapped),
    zones: v.exactOptional(rowEntries.zones.wrapped),
    spots: v.exactOptional(rowEntries.spots.wrapped),
    targets: v.exactOptional(rowEntries.targets.wrapped),
    spawns: v.exactOptional(rowEntries.spawns.wrapped),
    signals: v.exactOptional(rowEntries.signals.wrapped),
    facts: v.exactOptional(rowEntries.facts.wrapped),
    rewards: v.exactOptional(rowEntries.rewards.wrapped),
    channels: v.exactOptional(rowEntries.channels.wrapped),
    impulses: v.exactOptional(rowEntries.impulses.wrapped),
    weather: v.exactOptional(rowEntries.weather.wrapped),
    timers: v.exactOptional(rowEntries.timers.wrapped),
  }),
);

/** Parse unknown direct input only after rejecting accessors, prototypes and non-JSON values. */
export function parseDecisionScripts(input: unknown): DecisionScripts {
  if (!isJsonData(input)) throw new Error('Decision scripts must be plain JSON');
  return v.parse(DecisionScriptsSchema, input);
}
/** Mechanical continuation identity excludes provenance and unused additive body namespaces.
 * Pre-extension scripts retain their exact original serialized declaration. */
export function decisionScriptContract(script: DecisionScriptRow): Omit<DecisionScriptRow, 'sourceHash' | 'bodies' | 'colliders'> & Partial<Pick<DecisionScriptRow, 'bodies' | 'colliders'>> {
  const { sourceHash: _sourceHash, ...original } = script;
  return omitEmptyBodyMaps(original);
}
/** One authored group row resolves to one logical invocation/state owner per member.
 * Every invocation still shares the admitted module image. Alias order never changes identities.
 */
export function actorDecisionRows(script: DecisionScriptRow): readonly DecisionScriptRow[] {
  if (!('spawnGroup' in script.binding)) return [script];
  const members: DecisionScriptRow[] = [];
  for (const [alias, actor] of Object.entries(script.actors).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    members.push({ ...script, id: `${script.id}.actor.${alias}`, actors: { [alias]: actor } });
  }
  return members;
}
/** Cross-section facts come from admitted platform registries, never from aliases in the script row itself. */
export interface DecisionScriptReferences {
  modules: ReadonlyMap<string, { abi: number; pages: number }>;
  ids: Readonly<Partial<Record<ScriptReferenceKind, ReadonlySet<string>>>>;
  /** `happenings`: the quests/quests happening ids (HA19); absent, a happening binding resolves nowhere. `camps`: the
   *  actors/creatures camp ids (HA15); absent, a camp binding resolves nowhere. */
  bindings: { encounters: ReadonlySet<string>; quests: ReadonlySet<string>; zones: ReadonlySet<string>; happenings?: ReadonlySet<string>; camps?: ReadonlySet<string> };
  migrations: readonly { scope: string; from: number; to: number }[];
}
/** Every alias resolves in the matching registry, memory matches admitted bytes and migrations reach the latest slots. */
export function decisionScriptRules(scripts: readonly DecisionScriptRow[], references: DecisionScriptReferences): string[] {
  const errors: string[] = [];
  for (const script of scripts) {
    errors.push(...decisionScriptRowRules(script));
    const module = references.modules.get(script.module);
    if (module?.abi !== decisionContract(script).abi || module.pages !== script.pages) errors.push('script module has matching admitted ABI and fixed pages');
    for (const kind of SCRIPT_REFERENCE_KINDS) for (const value of Object.values(script[kind] ?? {})) {
      if (references.ids[kind]?.has(value) !== true) errors.push(`script ${kind} reference resolves in its platform section`);
    }
    const binding = script.binding;
    if (('encounter' in binding && !references.bindings.encounters.has(binding.encounter))
      || ('quest' in binding && !references.bindings.quests.has(binding.quest))
      || ('zone' in binding && !references.bindings.zones.has(binding.zone))) errors.push('script binding resolves in its platform section');
    errors.push(...happeningReferenceErrors(binding, references.bindings.happenings), ...campReferenceErrors(binding, references.bindings.camps));
    const migrations = references.migrations.filter(value => value.scope === `script:${script.id}`);
    if (!unique(migrations.map(value => value.from)) || migrations.some(value => !Number.isSafeInteger(value.from) || value.from < 1 || value.to !== value.from + 1 || value.to > script.stateVersion)) errors.push('unambiguous consecutive script migrations');
    const chain = [...migrations].sort((a, b) => a.from - b.from);
    if (chain.length !== script.stateVersion - 1 || chain.some((value, index) => value.from !== index + 1 || value.to !== index + 2)) errors.push('script migration chain reaches stateVersion');
  }
  return [...new Set(errors)];
}

/** A live species lends its existing body/encounter to one admitted decision script.
 * Presentation fields and contact impulses are names/numbers, never shard callbacks.
 */
export const BorrowedDecisionSchema: v.GenericSchema<BorrowedDecisionRowsInput, BorrowedDecisionRows> = v.pipe(v.strictObject({ script: id, actor: v.exactOptional(id), group: v.exactOptional(id), perch: v.exactOptional(id),
  leanField: v.exactOptional(local), bankField: v.exactOptional(local),
  marks: v.exactOptional(v.strictObject({ fight: local, phase: local })),
  idle: v.exactOptional(v.strictObject({ move: id, progress: local })),
  strikeEffects: v.pipe(v.array(v.strictObject({ strike: id, aimHeight: finite, speed: v.pipe(finite, v.minValue(0), v.maxValue(40)),
    lift: v.pipe(finite, v.minValue(0), v.maxValue(40)) })), v.maxLength(32)),
}), v.check(value => (value.actor === undefined) !== (value.group === undefined), 'one actor or spawn group owner'));
export type BorrowedDecision = v.InferOutput<typeof BorrowedDecisionSchema>;

/** Admitted data contracts, independent of validator implementation metadata. */
interface DecisionScriptRowInputFields {
    id: string;
    abi: '1.0' | '2.0';
    side: 'sim' | 'view';
    module: string;
    source: string;
    sourceHash?: string;
    binding: ({
        encounter: string;
    }) | ({
        quest: string;
    }) | ({
        zone: string;
    }) | ({
        shard: true;
    }) | ({
        spawnGroup: string;
    }) | ({
        brain: string;
    }) | ({
        happening: string;
    }) | ({
        camp: string;
    });
    pages?: number | undefined;
    onFail: 'hold' | 'reset' | 'skip';
    on: (keyof typeof SCRIPT_EVENTS)[];
    tick?: (1 | 2 | 5 | 10 | typeof SIM_RATE.fast) | null | undefined;
    tickReason?: string;
    inputs?: true;
    reads: ((typeof readNames)[number])[];
    commands: (keyof typeof SCRIPT_COMMANDS)[];
    actors?: Record<string, string> | undefined;
    moves?: Record<string, string> | undefined;
    strikes?: Record<string, string> | undefined;
    cues?: Record<string, string> | undefined;
    fields?: Record<string, string> | undefined;
    flags?: Record<string, string> | undefined;
    zones?: Record<string, string> | undefined;
    spots?: Record<string, string> | undefined;
    targets?: Record<string, string> | undefined;
    spawns?: Record<string, string> | undefined;
    signals?: Record<string, string> | undefined;
    facts?: Record<string, string> | undefined;
    rewards?: Record<string, string> | undefined;
    channels?: Record<string, string> | undefined;
    impulses?: Record<string, string> | undefined;
    weather?: Record<string, string> | undefined;
    bodies?: Record<string, string>;
    colliders?: Record<string, string>;
    tags?: Record<string, string>;
    timers?: (string)[] | undefined;
    stateVersion: number;
    state: ({
        name: string;
        type: 'bool' | 'i32' | 'f64';
        default: (boolean) | (number);
        scope: 'binding' | 'actor' | 'player';
        min?: number;
        max?: number;
    })[];
    params: Record<string, number>;
}
export type DecisionScriptRowInput = { [Key in keyof DecisionScriptRowInputFields]: DecisionScriptRowInputFields[Key] };
interface DecisionScriptRowFields {
    id: string;
    abi: '1.0' | '2.0';
    side: 'sim' | 'view';
    module: string;
    source: string;
    sourceHash?: string;
    binding: ({
        encounter: string;
    }) | ({
        quest: string;
    }) | ({
        zone: string;
    }) | ({
        shard: true;
    }) | ({
        spawnGroup: string;
    }) | ({
        brain: string;
    }) | ({
        happening: string;
    }) | ({
        camp: string;
    });
    pages: number;
    onFail: 'hold' | 'reset' | 'skip';
    on: (keyof typeof SCRIPT_EVENTS)[];
    tick: (1 | 2 | 5 | 10 | typeof SIM_RATE.fast) | null;
    tickReason?: string;
    inputs?: true;
    reads: ((typeof readNames)[number])[];
    commands: (keyof typeof SCRIPT_COMMANDS)[];
    actors: Record<string, string>;
    moves: Record<string, string>;
    strikes: Record<string, string>;
    cues: Record<string, string>;
    fields: Record<string, string>;
    flags: Record<string, string>;
    zones: Record<string, string>;
    spots: Record<string, string>;
    targets: Record<string, string>;
    spawns: Record<string, string>;
    signals: Record<string, string>;
    facts: Record<string, string>;
    rewards: Record<string, string>;
    channels: Record<string, string>;
    impulses: Record<string, string>;
    weather: Record<string, string>;
    bodies?: Record<string, string>;
    colliders?: Record<string, string>;
    tags?: Record<string, string>;
    timers: (string)[];
    stateVersion: number;
    state: ({
        name: string;
        type: 'bool' | 'i32' | 'f64';
        default: (boolean) | (number);
        scope: 'binding' | 'actor' | 'player';
        min?: number;
        max?: number;
    })[];
    params: Record<string, number>;
}
export type DecisionScriptRow = { [Key in keyof DecisionScriptRowFields]: DecisionScriptRowFields[Key] };
export type BorrowedDecisionRowsInput = BorrowedDecisionRows;
interface BorrowedDecisionRowsFields {
    script: string;
    actor?: string;
    group?: string;
    perch?: string;
    leanField?: string;
    bankField?: string;
    marks?: {
        fight: string;
        phase: string;
    };
    idle?: {
        move: string;
        progress: string;
    };
    strikeEffects: ({
        strike: string;
        aimHeight: number;
        speed: number;
        lift: number;
    })[];
}
export type BorrowedDecisionRows = { [Key in keyof BorrowedDecisionRowsFields]: BorrowedDecisionRowsFields[Key] };
export type DecisionScripts = (DecisionScriptRow)[];
