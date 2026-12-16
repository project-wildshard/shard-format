/* oxlint-disable import/max-dependencies -- HA8 (G12): a spawn row's tags come from world/tags' one list schema */
import { spawnCopyErrors } from './spawn-copies.ts';
import { CreaturePerchBodiesSchema, creaturePerchRules } from './creature-perch.ts';
import type { CreaturePerchBodyInput, CreaturePerchBody } from './creature-perch.ts';
import { StrikeDebrisSchema } from './strike-debris.ts';
import type { StrikeDebrisPolicy } from './strike-debris.ts';
import * as v from 'valibot';
import { BodyScheduleSchema, LimbPosesSchema, campBodyRows } from './camp-parts.ts';
import type { BodySchedule, CampParts, LimbPoseRow, LimbPoseRowInput } from './camp-parts.ts';
import { PlaceIdSchema, PlaceTagListSchema } from './place-tags.ts';
import { ReturnProgramSchema } from './namedJsonContracts.ts';
import { NativeRidingSchema } from './nativeRiding.ts';
import { isJsonData } from './json.ts';
import { StalkerSchema, GuardianPatternsSchema, SkirmisherSchema, GuardianSchema, PerchHunterSchema, ScriptBrainSchema } from './brains.ts';
import type { CreaturePatrol } from './groupBrains.ts';
import { CreaturePatrolsSchema, patrolsAdmitted, GroupBrainSchema, groupBrainRules, GuardedHerdGuestSchema, GroupGuestBindingSchema } from './groupBrains.ts';
import { RamGrazerSchema, ChallengeGrazerSchema, GrazerSchema } from './grazers.ts';
import { DiverSchema, OrbitDiverSchema, PatrolDiverSchema, BurstFlyerSchema } from './flyers.ts';
import { STRIKE_PARTS } from './item-template.ts';
import { CampsSchema, LeashSchema, PopulationSchema, SPAWN_CONDITION_PARTS, conditionCoherent } from './population.ts';
import type { Camp, Leash, Population, SpawnConditionParts } from './population.ts';
import type { StrikePartEntries, StrikeParts } from './item-template.ts';
/** One creature spawn row; input and output differ only in the home they carry. */
interface CreatureSpawnRow<Home> { tags?: string[]; place?: string; hold?: { field: string; until: string }; perchBody?: string; group?: string; rank?: 'veteran' | 'elite' | 'champion' | 'legendary'; count?: { per: number; max: number }; when?: { quest?: { id: string; stage: number }; wave?: { set: string; index: number } } & SpawnConditionParts; leash?: Leash; phaseOffset?: number | undefined; respawn?: number | undefined; respawnWhen?: CreatureRespawnWhen; home?: Home | undefined; id: string; species: string; variant: string; brain: (string) | null; strike: (string) | null; seed: number; scale: number; at: [number, number, number]; yaw: number; }

const ID_LENGTH = 128;
const id = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9.:-]*$/u), v.maxLength(ID_LENGTH));
/** A species row id may carry capitals (OF11a): the spawn that places it names it the same way. */
const speciesId = v.pipe(v.string(), v.regex(/^[a-z][a-zA-Z0-9.:-]*$/u), v.maxLength(ID_LENGTH));
const finite = v.pipe(v.number(), v.finite());
const radius = v.pipe(finite, v.minValue(0), v.maxValue(500));
const speed = v.pipe(finite, v.minValue(0), v.maxValue(15));
const ticks = v.pipe(finite, v.integer(), v.minValue(1), v.maxValue(36000));
const coord = v.pipe(finite, v.minValue(-250), v.maxValue(250));
const brain = v.pipe(v.strictObject({ id, kind: v.literal('pursue'), awareRadius: radius, leashRadius: radius, speed, returnSpeed: speed, stopDistance: radius,
  turnRate: v.pipe(finite, v.minValue(0), v.maxValue(30)), thinkDivisor: v.pipe(ticks, v.check((n) => 60 % n === 0, 'brain divisor divides 60')), attackCooldownTicks: ticks, wanderRadius: radius, wanderEveryTicks: ticks }),
v.check((b) => b.stopDistance <= b.awareRadius && b.awareRadius <= b.leashRadius && b.wanderRadius <= b.leashRadius, 'ordered brain radii'));
/** One authored body's home; never inferred from a species or another actor. */
export const CreatureHomeSchema: v.GenericSchema<ShardCreatureHomeInput, ShardCreatureHome> = v.strictObject({ x: coord, y: coord, z: coord, r: v.pipe(radius, v.minValue(Number.MIN_VALUE)) });
/** Bounded per-spawn home for an admitted home-aware or perch policy. */

const memoryKey = v.pipe(v.string(), v.regex(/^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/u),
  v.check(key => !['constructor', 'prototype', '__proto__'].includes(key), 'safe memory key'));
const memoryTest = v.picklist(['truthy', 'falsy']);
/** Ordered actor-memory contact gates; the owning body retains its attack phase and save fields. */
export const CreatureMemoryActionsSchema: v.GenericSchema<CreatureMemoryActionsRowsInput, CreatureMemoryActionsRows> = v.strictObject({ stateKey: memoryKey,
  states: v.pipe(v.array(memoryKey), v.minLength(1), v.maxLength(32)),
  actions: v.pipe(v.array(v.strictObject({ state: v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(31)),
    phase: v.pipe(finite, v.minValue(0), v.maxValue(1)), strike: id,
    once: v.strictObject({ key: memoryKey, value: finite, test: v.picklist(['falsy', 'not-value']) }),
    when: v.exactOptional(v.strictObject({ key: memoryKey, test: memoryTest })),
    damage: v.exactOptional(v.literal('charge')),
    radiusScale: v.exactOptional(v.strictObject({ minimum: radius, factor: v.pipe(finite, v.minValue(0), v.maxValue(10)) })),
    sound: v.exactOptional(v.pipe(v.string(), v.minLength(1), v.maxLength(128))) })), v.maxLength(16)),
});
/** Immutable contact/action recipe, resolved against the admitted strike catalogue. */
type MemoryActions = v.InferOutput<typeof CreatureMemoryActionsSchema>;
export type CreatureMemoryActions = Omit<MemoryActions, 'states' | 'actions'> & {
  readonly states: readonly string[]; readonly actions: readonly MemoryActions['actions'][number][] };

/** Explicit native body authority; decisions never infer flight, contact origin or an attack grant. */
export const CreatureBodyRecipeSchema: v.GenericSchema<CreatureBodyRecipeRowsInput, CreatureBodyRecipeRows> = v.strictObject({
  actions: v.exactOptional(CreatureMemoryActionsSchema),
  /** Presentation depth on the same body: smoothstep from/to using normalized admitted actor memory. */
  offset: v.exactOptional(v.strictObject({ field: memoryKey, from: coord, to: coord })),
  kind: v.literal('animal'), motion: v.picklist(['ground', 'flight']),
  attack: v.picklist(['keeper', 'unlimited']), stunned: v.picklist(['none', 'look-hold']),
  contact: v.variant('kind', [
    v.strictObject({ kind: v.literal('environment'), halfArc: v.pipe(finite, v.minValue(0), v.maxValue(Math.PI)) }),
    v.strictObject({ kind: v.literal('actor'), halfArc: v.pipe(finite, v.minValue(0), v.maxValue(Math.PI)), move: v.pipe(v.string(), v.regex(/^[a-z][A-Za-z0-9._:-]*$/u), v.maxLength(128)) }),
  ]),
});
/** Serializable selection of the native motor and the exact existing creature-contact protocol. */
export type CreatureBodyRecipe = Omit<v.InferOutput<typeof CreatureBodyRecipeSchema>, 'actions'> & { readonly actions?: CreatureMemoryActions };
const phase = v.pipe(finite, v.minValue(-2 * Math.PI), v.maxValue(2 * Math.PI));
/** Seconds after its death that a spawn's body comes back at its `at` (TEMPLATE-E2E TC-E2); absent, it stays dead. */
const RESPAWN_MAX = 3600, RESPAWN_MIN = 1;
const respawn = v.pipe(finite, v.minValue(RESPAWN_MIN), v.maxValue(RESPAWN_MAX));
const RESPAWN_AWAY_MAX = 250, RESPAWN_FADE_MAX = 60, RESPAWN_LEAST = 0;
/** OF22b3: what else a return waits for once its `respawn` seconds are spent, as an island's returns do: up to `spread` more
 *  seconds (one seeded draw a death), no player within `away` metres of its `at`, night when `night`, then `fade` seconds
 *  for the fallen body to fade before the new one stands. */
const respawnSpread = v.pipe(finite, v.minValue(RESPAWN_LEAST), v.maxValue(RESPAWN_MAX));
const respawnAway = v.pipe(finite, v.minValue(RESPAWN_LEAST), v.maxValue(RESPAWN_AWAY_MAX));
const respawnFade = v.pipe(finite, v.minValue(RESPAWN_LEAST), v.maxValue(RESPAWN_FADE_MAX));
const respawnWhen = v.strictObject({ spread: v.exactOptional(respawnSpread), away: v.exactOptional(respawnAway),
  night: v.exactOptional(v.literal(true)), fade: v.exactOptional(respawnFade) }, 'unknown respawn condition');
/** OF22b3: a timed return's further conditions (`respawnWhen`). */
interface CreatureRespawnWhen { spread?: number; away?: number; night?: true; fade?: number }
/** Social membership names no controller; the species temperament owns assistance. */
/** OF28: the rank names of ./creature-ranks.ts (kept in step by its test); the engine applies the multipliers. */
const rank = v.picklist(['veteran', 'elite', 'champion', 'legendary'], 'unknown creature rank');
/** OF28b (Q-CC35): one row grows by one creature per `per` players in the cell, to `max`; the size class weighs `max`. */
const MOST_PER_ROW = 64;
const FIRST_GROWN = 2;
const LAST_STAGE = 255;
const LEAST_PER_ROW = 1;
const FIRST_STAGE = 0;
const countPart = v.pipe(finite, v.integer(), v.minValue(LEAST_PER_ROW), v.maxValue(MOST_PER_ROW));
const count = v.strictObject({ per: countPart, max: v.pipe(countPart, v.minValue(FIRST_GROWN)) });
/** OF28c: when a row lives. `quest`: from that stage on; `wave`: wave `index` of a `set`, after the wave before it in that
 * set has fallen; day or night is the world-phase read (`night`, `phases`; HA15 Wave 3 deleted the old `time`). Respawn timers (`respawn`) and group mix (`group`) stay their own fields. */
const stage = v.pipe(finite, v.integer(), v.minValue(FIRST_STAGE), v.maxValue(LAST_STAGE));
const questWhen = v.strictObject({ id, stage });
const waveWhen = v.strictObject({ set: id, index: countPart });
// HA15 (G8): the world-phase read, weather, water depth, roof cover, height and flags join a quest stage and a wave
const when = v.pipe(v.strictObject({ quest: v.exactOptional(questWhen), wave: v.exactOptional(waveWhen), ...SPAWN_CONDITION_PARTS }, 'unknown spawn condition'), v.check(conditionCoherent, 'a condition names night or phases, not both'));
// OF19b: the body's memory `field` reads 1 until the quest flag `until` is set (a runtime plan's population `holds` row)
const hold = v.strictObject({ field: memoryKey, until: id });
/** HA8 (G12): a placed row's optional tags, declared in `world/tags`. */
const placeTags = v.exactOptional(PlaceTagListSchema);
const spawn = v.strictObject({ leash: v.exactOptional(LeashSchema), tags: placeTags, place: v.exactOptional(PlaceIdSchema), hold: v.exactOptional(hold), perchBody: v.exactOptional(id), group: v.exactOptional(id), rank: v.exactOptional(rank), count: v.exactOptional(count), when: v.exactOptional(when), phaseOffset: v.optional(phase), home: v.optional(CreatureHomeSchema), respawn: v.optional(respawn), respawnWhen: v.exactOptional(respawnWhen), id, species: speciesId, variant: id, brain: v.nullable(id), strike: v.nullable(id), seed: v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(0xffffffff)), scale: v.pipe(finite, v.minValue(0.1), v.maxValue(10)), at: v.tuple([coord, coord, coord]), yaw: finite });
const frameId = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9.:-]*$/u), v.maxLength(ID_LENGTH));
// oxlint-disable-next-line eslint/no-magic-numbers -- the herd's bound, as the other creature rows' caps
const frameIds = v.pipe(v.array(frameId), v.maxLength(16));
const crowdJson = v.pipe(v.string(), v.regex(/^look\/crowd-bodies\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u));
const crowdBin = v.pipe(v.string(), v.regex(/^look\/crowd-bodies\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.bin$/u));
/** HOST-AUDIT HA15 (0.119): the page herd the camps' page draws (its wildlife rows, its crowd body and binary under
 *  `look/crowd-bodies/<id>`, nav steering, the object it publishes and its frame's place), where a shard declared it as
 *  a `population.wildlife` client plan row over `actors/sheep.json` and `actors/sheep.bin`. */
// oxlint-disable-next-line import/exports-last, import/group-exports, eslint/no-magic-numbers -- the page herd's schema sits beside the camps that name it; its caps are the row's
export const PageHerdSchema: v.GenericSchema<PageHerd, PageHerd> = v.strictObject({ file: v.pipe(v.string(), v.minLength(1), v.maxLength(256)),
  crowd: v.strictObject({ json: crowdJson, binary: crowdBin }), navSteer: v.boolean(), publish: v.exactOptional(frameId),
  frame: v.strictObject({ id: frameId, after: frameIds, before: frameIds }) });
// oxlint-disable-next-line import/exports-last, import/group-exports -- the page herd's type sits beside its schema
export interface PageHerd { file: string; crowd: { json: string; binary: string }; navSteer: boolean; publish?: string; frame: { id: string; after: string[]; before: string[] } }
/** Pure-data creature archetypes and stable spawn layouts, expanded before the local sim boots. */
// oxlint-disable-next-line import/exports-last, import/group-exports, unicorn/max-nested-calls, eslint/no-magic-numbers -- a valibot schema nests its pipes; its caps are the herd's
export const CreaturesSchema: v.GenericSchema<ShardCreaturesInput, ShardCreatures> = v.pipe(v.strictObject({ perchBodies: v.exactOptional(CreaturePerchBodiesSchema), brains: v.pipe(v.array(v.variant('kind', [brain, SkirmisherSchema, GuardianSchema, PerchHunterSchema, ScriptBrainSchema, RamGrazerSchema, ChallengeGrazerSchema, OrbitDiverSchema, PatrolDiverSchema, BurstFlyerSchema, GrazerSchema, DiverSchema, GuardianPatternsSchema, StalkerSchema])), v.maxLength(64)), groups: v.optional(v.pipe(v.array(GroupBrainSchema), v.maxLength(64)), []), patrols: v.exactOptional(CreaturePatrolsSchema), population: v.exactOptional(PopulationSchema), camps: v.exactOptional(CampsSchema), limbPoses: v.exactOptional(LimbPosesSchema), schedule: v.exactOptional(BodyScheduleSchema), herd: v.exactOptional(PageHerdSchema), spawns: v.pipe(v.array(spawn), v.maxLength(10000)) }),
v.check((c) => creatureRules(c).length === 0 && patrolsAdmitted(c.patrols ?? [], c.spawns, c.groups), 'creature reference rules'));
/** Validated brain parameters and spawn layout, with no rig or runtime closure. */

/** Unique ids and brain references; species and strikes are resolved against the loader's declared catalogues. */
export function creatureRules(content: { brains: readonly { id: string; kind?: string; pattern?: string }[]; groups?: readonly { id: string; members: readonly string[] }[]; camps?: readonly CampParts[]; perchBodies?: readonly { id: string; policy: { kind: string; strike: string }; projectile: { pool: { count: number } } }[]; spawns: readonly { id: string; count?: { max: number }; species?: string; strike?: string | null; brain: string | null; home?: unknown; phaseOffset?: unknown; perchBody?: string; respawn?: number | undefined; respawnWhen?: unknown }[] }): string[] {
  const errors: string[] = [], brains = new Set(content.brains.map((b) => b.id));
  if (brains.size !== content.brains.length) errors.push('unique brain ids');
  for (const group of content.groups ?? []) { if (brains.has(group.id)) errors.push('unique controller ids'); brains.add(group.id); }
  if (new Set(content.spawns.map((s) => s.id)).size !== content.spawns.length) errors.push('unique spawn ids');
  errors.push(...spawnCopyErrors(content.spawns));
  if (content.spawns.some((s) => s.brain !== null && !brains.has(s.brain))) errors.push('declared spawn brain');
  for (const body of content.spawns) {
    if (body.respawnWhen !== undefined && body.respawn === undefined) { errors.push('a respawn condition needs its respawn'); }
    const policy = content.brains.find(row => row.id === body.brain);
    if (body.phaseOffset !== undefined && !(policy?.kind === 'challenge-grazer'
      || (policy?.kind === 'grazer' && policy.pattern === 'circle-challenge'))) errors.push('declared per-body circle phase policy');
    if (body.home === undefined) continue;
    if (policy === undefined || !(policy.kind === 'ram-grazer' || policy.kind === 'orbit-diver'
      || policy.kind === 'patrol-diver' || policy.kind === 'burst-flyer' || policy.kind === 'diver' || policy.kind === 'perch-hunter'
      || (policy.kind === 'guardian' && policy.pattern === 'perch')
      || (policy.kind === 'grazer' && policy.pattern === 'wander-ram'))) errors.push('declared per-body home policy');
  }
  errors.push(...creaturePerchRules(content), ...groupBrainRules(content.groups ?? [], [...content.spawns, ...campBodyRows(content.camps ?? [])], content.brains.map((row) => row.id)));
  return errors;
}

const strikeFinite = v.pipe(v.number(), v.finite(), v.minValue(-10000000), v.maxValue(10000000));
const strikeNonnegative = v.pipe(strikeFinite, v.minValue(0));
const strikePositive = v.pipe(strikeNonnegative, v.check(n => n > 0, 'positive number'));
const strikeId = v.pipe(v.string(), v.regex(/^[a-z][a-zA-Z0-9.:-]*$/u), v.maxLength(128));
const strikeAngle = v.pipe(strikeNonnegative, v.maxValue(Math.PI));
const strikeShape = v.variant('kind', [
  v.strictObject({ kind: v.literal('arc'), radius: strikeNonnegative, halfAngle: strikeAngle, yawOffset: v.exactOptional(strikeFinite) }),
  v.strictObject({ kind: v.literal('lane'), length: strikeNonnegative, width: strikePositive }),
  v.pipe(v.strictObject({ kind: v.literal('ring'), inner: strikeFinite, outer: strikeFinite }), v.check(r => r.inner <= r.outer, 'ordered ring')),
  v.strictObject({ kind: v.literal('wedge'), length: strikeNonnegative, halfAngle: strikeAngle }),
  v.strictObject({ kind: v.literal('point'), radius: strikeNonnegative, exclusive: v.exactOptional(v.boolean()) }),
  v.strictObject({ kind: v.literal('sphere'), radius: strikeNonnegative }),
]);
const strikeWeight = v.variant('kind', [
  v.strictObject({ kind: v.literal('constant'), value: strikeFinite }),
  v.strictObject({ kind: v.literal('horizontal-distance'), above: strikeNonnegative, far: strikeFinite, near: strikeFinite }),
]);
const strikeTag = v.custom<`${string}.${string}`>(value => typeof value === 'string' && value.length <= 128 && /^[a-z][a-zA-Z0-9.-]*\.[a-zA-Z0-9.*-]+$/u.test(value));
/** Full native strike data, including its finite score program; no author callback is admitted. */
export const CreatureStrikeSchema: v.StrictObjectSchema<{ readonly debris: v.ExactOptionalSchema<v.GenericSchema<StrikeDebrisPolicy>, undefined>; readonly id: v.GenericSchema<CreatureStrikeRowsInput['id'], CreatureStrikeRows['id']>; readonly shape: v.GenericSchema<CreatureStrikeRowsInput['shape'], CreatureStrikeRows['shape']>; readonly windup: v.GenericSchema<CreatureStrikeRowsInput['windup'], CreatureStrikeRows['windup']>; readonly active: v.GenericSchema<CreatureStrikeRowsInput['active'], CreatureStrikeRows['active']>; readonly recover: v.GenericSchema<CreatureStrikeRowsInput['recover'], CreatureStrikeRows['recover']>; readonly cooldown: v.GenericSchema<CreatureStrikeRowsInput['cooldown'], CreatureStrikeRows['cooldown']>; readonly range: v.GenericSchema<CreatureStrikeRowsInput['range'], CreatureStrikeRows['range']>; readonly damage: v.GenericSchema<CreatureStrikeRowsInput['damage'], CreatureStrikeRows['damage']>; readonly tags: v.SchemaWithPipe<readonly [v.ArraySchema<v.GenericSchema<CreatureStrikeRowsInput['tags'][number], CreatureStrikeRows['tags'][number]>, undefined>, v.MaxLengthAction<CreatureStrikeRows['tags'], 32, undefined>]>; readonly weight: v.GenericSchema<CreatureStrikeRowsInput['weight'], CreatureStrikeRows['weight']>; readonly units: v.ExactOptionalSchema<v.GenericSchema<Exclude<CreatureStrikeRowsInput['units'], undefined>, Exclude<CreatureStrikeRows['units'], undefined>>, undefined>; readonly alternatives: v.ExactOptionalSchema<v.GenericSchema<Exclude<CreatureStrikeRowsInput['alternatives'], undefined>, Exclude<CreatureStrikeRows['alternatives'], undefined>>, undefined>; readonly motion: v.ExactOptionalSchema<v.GenericSchema<Exclude<CreatureStrikeRowsInput['motion'], undefined>, Exclude<CreatureStrikeRows['motion'], undefined>>, undefined>; readonly eligibility: v.ExactOptionalSchema<v.GenericSchema<Exclude<CreatureStrikeRowsInput['eligibility'], undefined>, Exclude<CreatureStrikeRows['eligibility'], undefined>>, undefined>; } & StrikePartEntries, undefined> = v.strictObject({ ...STRIKE_PARTS,
  debris: v.exactOptional(StrikeDebrisSchema), id: strikeId, shape: strikeShape, windup: strikeNonnegative, active: strikeNonnegative, recover: strikeNonnegative, cooldown: strikeNonnegative,
  range: v.nullable(strikeNonnegative), damage: strikeNonnegative, tags: v.pipe(v.array(strikeTag), v.maxLength(32)), weight: strikeWeight,
  units: v.exactOptional(v.picklist(['world', 'actor'])), alternatives: v.exactOptional(v.pipe(v.array(strikeShape), v.maxLength(16))),
  motion: v.exactOptional(v.strictObject({ speed: v.exactOptional(strikeNonnegative), delay: v.exactOptional(strikeNonnegative),
    track: v.exactOptional(v.picklist(['none', 'lead', 'follow'])), overshoot: v.exactOptional(strikeFinite), skid: v.exactOptional(strikeNonnegative) })),
  eligibility: v.exactOptional(v.strictObject({ maxDy: v.exactOptional(strikeNonnegative), jumpDodges: v.exactOptional(v.boolean()) })),
});

/** Plain native strike catalogue; names are unique across the whole section. */
export const CreatureStrikesSchema: v.GenericSchema<CreatureStrikesInput, CreatureStrikes> = v.pipe(v.unknown(), v.check(isJsonData, 'plain JSON strike data'),
  v.array(CreatureStrikeSchema), v.maxLength(256),
  v.check(rows => new Set(rows.map(row => row.id)).size === rows.length, 'unique strike ids'));
/** Admitted native strike rows, retaining world/actor units and motion laws. */

/** Read an entire actors/strikes section before resolving decision handles. */
export function readCreatureStrikes(input: unknown): CreatureStrikes { return v.parse(CreatureStrikesSchema, input); }

/** An admitted programme and finite group binding; no callback or second owner. */
const groupGuest=v.strictObject({program:ReturnProgramSchema,binding:GuardedHerdGuestSchema});

/** Ordered native group setup. A delay projection can consume its own declared
 * entropy between groups; adoption names a real actor outside the initial herd. */
export const NativeGroupRowsSchema: v.GenericSchema<NativeGroupRowsInput, NativeGroupRows> = v.strictObject({
  id, herds: id, tokens: id, bounds: v.tuple([coord, coord, coord, coord]), owned: v.pipe(v.array(id), v.maxLength(64)),
  contacts: v.strictObject({ pack: CreatureStrikeSchema, herd: CreatureStrikeSchema }),
  steps: v.pipe(v.array(v.variant('kind', [
    v.strictObject({ kind: v.literal('group'), row: GroupBrainSchema, adopt: v.nullable(id), guest:v.exactOptional(groupGuest) }),
    v.strictObject({ kind: v.literal('delay'), program: ReturnProgramSchema, signal: v.pipe(v.string(), v.minLength(1), v.maxLength(128)), channel: id }),
  ])), v.maxLength(17)),
});

/** Native population knockback tuning, shared by page and renderer-free bodies. */
const knockdownEntries={speed:v.pipe(finite,v.minValue(0)),min:v.pipe(finite,v.minValue(0)),max:v.pipe(finite,v.minValue(0)),seconds:v.pipe(finite,v.minValue(0))};
interface PageGroupRows { pack: v.InferOutput<typeof GroupBrainSchema>; herd: v.InferOutput<typeof GroupBrainSchema>; contacts: { pack: CreatureStrikeRows; herd: CreatureStrikeRows; }; world: v.InferOutput<typeof NativeRidingSchema.entries.world>; wind: { x: number; z: number; strength: number; }; prey: string; damage: v.InferOutput<typeof ReturnProgramSchema>; packGuest?: { program: v.InferOutput<typeof ReturnProgramSchema>; binding: v.InferOutput<typeof GroupGuestBindingSchema>; }; guest?: { program: v.InferOutput<typeof ReturnProgramSchema>; binding: v.InferOutput<typeof GuardedHerdGuestSchema>; }; effects?: PopulationEffectsRows; }
/** A species' body measurements (a `rows` species row's `dims`), in metres: body bone height, body capsule half-length
 * and radius, head hit-sphere radius, front leg rest length, foot rest (x, z) per leg, and body half-width. Shards name it
 * from here, not engine's `entities/species/registry` (SHARD-COMPAT SI3). */
interface AnimalDims { bodyY: number; bodyHalfLen: number; bodyRadius: number; headRadius: number; legLen: number; feet: ([number, number])[]; halfWidth: number; }
export const PopulationKnockdownSchema: v.GenericSchema<PopulationKnockdownRowsInput, PopulationKnockdownRows> = v.pipe(v.strictObject(knockdownEntries),v.check(row=>row.min<=row.max));
/** Native population notices and knockdown effects; no authored event handlers. */
export const PopulationEffectsSchema: v.GenericSchema<PopulationEffectsRowsInput, PopulationEffectsRows> = v.strictObject({
  notices:v.pipe(v.array(v.strictObject({signal:id,text:v.pipe(v.string(),v.minLength(1),v.maxLength(256)),every:v.pipe(finite,v.minValue(0))})),v.maxLength(32),v.check(rows=>new Set(rows.map(row=>row.signal)).size===rows.length)),
  knockdown:v.pipe(v.strictObject({...knockdownEntries,text:v.pipe(v.string(),v.minLength(1),v.maxLength(256)),every:v.pipe(finite,v.minValue(0))}),v.check(row=>row.min<=row.max)),
});
/** Client population groups use the same admitted brains and contact rows. */
export const PageGroupRowsSchema: v.GenericSchema<PageGroupRowsInput, PageGroupRows> = v.strictObject({
  pack: GroupBrainSchema,herd: GroupBrainSchema,contacts: v.strictObject({ pack: CreatureStrikeSchema,herd: CreatureStrikeSchema }),
  world: NativeRidingSchema.entries.world,wind: v.strictObject({ x: finite,z: finite,strength: finite }),
  prey: id,damage: ReturnProgramSchema,packGuest:v.exactOptional(v.strictObject({program:ReturnProgramSchema,binding:GroupGuestBindingSchema})),guest:v.exactOptional(groupGuest),effects:v.exactOptional(PopulationEffectsSchema),
});

/** Admitted creature data independent of validator implementation metadata. */
export type ShardCreatureHomeInput = ShardCreatureHome;
export interface ShardCreatureHome { x: number; y: number; z: number; r: number; }
export type CreatureMemoryActionsRowsInput = CreatureMemoryActionsRows;
export interface CreatureMemoryActionsRows { stateKey: string; states: (string)[]; actions: ({ state: number; phase: number; strike: string; once: { key: string; value: number; test: 'falsy' | 'not-value'; }; when?: { key: string; test: 'truthy' | 'falsy'; }; damage?: 'charge'; radiusScale?: { minimum: number; factor: number; }; sound?: string; })[]; }
export interface CreatureBodyRecipeRowsInput { actions?: CreatureMemoryActionsRowsInput; offset?: { field: string; from: number; to: number; }; kind: 'animal'; motion: 'ground' | 'flight'; attack: 'keeper' | 'unlimited'; stunned: 'none' | 'look-hold'; contact: ({ kind: 'environment'; halfArc: number; }) | ({ kind: 'actor'; halfArc: number; move: string; }); }
export interface CreatureBodyRecipeRows { actions?: CreatureMemoryActionsRows; offset?: { field: string; from: number; to: number; }; kind: 'animal'; motion: 'ground' | 'flight'; attack: 'keeper' | 'unlimited'; stunned: 'none' | 'look-hold'; contact: ({ kind: 'environment'; halfArc: number; }) | ({ kind: 'actor'; halfArc: number; move: string; }); }
// oxlint-disable-next-line typescript/consistent-type-definitions, import/group-exports -- Valibot's readonly defaults need the alias's implicit dictionary compatibility; the creature rows export their types beside them.
export type ShardCreaturesInput = { perchBodies?: CreaturePerchBodyInput[]; brains: (({ id: string; kind: 'pursue'; awareRadius: number; leashRadius: number; speed: number; returnSpeed: number; stopDistance: number; turnRate: number; thinkDivisor: number; attackCooldownTicks: number; wanderRadius: number; wanderEveryTicks: number; }) | (v.InferInput<typeof SkirmisherSchema>) | (v.InferInput<typeof GuardianSchema>) | (v.InferInput<typeof PerchHunterSchema>) | (v.InferInput<typeof ScriptBrainSchema>) | (v.InferInput<typeof RamGrazerSchema>) | (v.InferInput<typeof ChallengeGrazerSchema>) | (v.InferInput<typeof OrbitDiverSchema>) | (v.InferInput<typeof PatrolDiverSchema>) | (v.InferInput<typeof BurstFlyerSchema>) | (v.InferInput<typeof GrazerSchema>) | (v.InferInput<typeof DiverSchema>) | (v.InferInput<typeof GuardianPatternsSchema>) | (v.InferInput<typeof StalkerSchema>))[]; groups?: (v.InferInput<typeof GroupBrainSchema>)[] | undefined; patrols?: CreaturePatrol[]; population?: Population; camps?: Camp[]; limbPoses?: LimbPoseRowInput[]; schedule?: BodySchedule; herd?: PageHerd; spawns: CreatureSpawnRow<ShardCreatureHomeInput>[]; };
// oxlint-disable-next-line import/group-exports -- the creature rows export their types beside them, as this file does
export interface ShardCreatures { perchBodies?: CreaturePerchBody[]; brains: (({ id: string; kind: 'pursue'; awareRadius: number; leashRadius: number; speed: number; returnSpeed: number; stopDistance: number; turnRate: number; thinkDivisor: number; attackCooldownTicks: number; wanderRadius: number; wanderEveryTicks: number; }) | (v.InferOutput<typeof SkirmisherSchema>) | (v.InferOutput<typeof GuardianSchema>) | (v.InferOutput<typeof PerchHunterSchema>) | (v.InferOutput<typeof ScriptBrainSchema>) | (v.InferOutput<typeof RamGrazerSchema>) | (v.InferOutput<typeof ChallengeGrazerSchema>) | (v.InferOutput<typeof OrbitDiverSchema>) | (v.InferOutput<typeof PatrolDiverSchema>) | (v.InferOutput<typeof BurstFlyerSchema>) | (v.InferOutput<typeof GrazerSchema>) | (v.InferOutput<typeof DiverSchema>) | (v.InferOutput<typeof GuardianPatternsSchema>) | (v.InferOutput<typeof StalkerSchema>))[]; groups: (v.InferOutput<typeof GroupBrainSchema>)[]; patrols?: CreaturePatrol[]; population?: Population; camps?: Camp[]; limbPoses?: LimbPoseRow[]; schedule?: BodySchedule; herd?: PageHerd; spawns: CreatureSpawnRow<ShardCreatureHome>[]; }
export type CreatureStrikeRowsInput = CreatureStrikeRows;
export interface CreatureStrikeRows extends StrikeParts { debris?: StrikeDebrisPolicy; id: string; shape: ({ kind: 'arc'; radius: number; halfAngle: number; yawOffset?: number; }) | ({ kind: 'lane'; length: number; width: number; }) | ({ kind: 'ring'; inner: number; outer: number; }) | ({ kind: 'wedge'; length: number; halfAngle: number; }) | ({ kind: 'point'; radius: number; exclusive?: boolean; }) | ({ kind: 'sphere'; radius: number; }); windup: number; active: number; recover: number; cooldown: number; range: (number) | null; damage: number; tags: (`${string}.${string}`)[]; weight: ({ kind: 'constant'; value: number; }) | ({ kind: 'horizontal-distance'; above: number; far: number; near: number; }); units?: 'world' | 'actor'; alternatives?: (({ kind: 'arc'; radius: number; halfAngle: number; yawOffset?: number; }) | ({ kind: 'lane'; length: number; width: number; }) | ({ kind: 'ring'; inner: number; outer: number; }) | ({ kind: 'wedge'; length: number; halfAngle: number; }) | ({ kind: 'point'; radius: number; exclusive?: boolean; }) | ({ kind: 'sphere'; radius: number; }))[]; motion?: { speed?: number; delay?: number; track?: 'none' | 'lead' | 'follow'; overshoot?: number; skid?: number; }; eligibility?: { maxDy?: number; jumpDodges?: boolean; }; }
export type CreatureStrikesInput = unknown;
export type CreatureStrikes = (CreatureStrikeRows)[];
export interface NativeGroupRowsInput { id: string; herds: string; tokens: string; bounds: [number, number, number, number]; owned: (string)[]; contacts: { pack: CreatureStrikeRowsInput; herd: CreatureStrikeRowsInput; }; steps: (({ kind: 'group'; row: v.InferInput<typeof GroupBrainSchema>; adopt: (string) | null; guest?: { program: v.InferInput<typeof ReturnProgramSchema>; binding: v.InferInput<typeof GuardedHerdGuestSchema>; }; }) | ({ kind: 'delay'; program: v.InferInput<typeof ReturnProgramSchema>; signal: string; channel: string; }))[]; }
export interface NativeGroupRows { id: string; herds: string; tokens: string; bounds: [number, number, number, number]; owned: (string)[]; contacts: { pack: CreatureStrikeRows; herd: CreatureStrikeRows; }; steps: (({ kind: 'group'; row: v.InferOutput<typeof GroupBrainSchema>; adopt: (string) | null; guest?: { program: v.InferOutput<typeof ReturnProgramSchema>; binding: v.InferOutput<typeof GuardedHerdGuestSchema>; }; }) | ({ kind: 'delay'; program: v.InferOutput<typeof ReturnProgramSchema>; signal: string; channel: string; }))[]; }
export type PopulationKnockdownRowsInput = PopulationKnockdownRows;
export interface PopulationKnockdownRows { speed: number; min: number; max: number; seconds: number; }
export type PopulationEffectsRowsInput = PopulationEffectsRows;
export interface PopulationEffectsRows { notices: ({ signal: string; text: string; every: number; })[]; knockdown: { text: string; every: number; } & { speed: number; min: number; max: number; seconds: number; }; }
export interface PageGroupRowsInput { pack: v.InferInput<typeof GroupBrainSchema>; herd: v.InferInput<typeof GroupBrainSchema>; contacts: { pack: CreatureStrikeRowsInput; herd: CreatureStrikeRowsInput; }; world: v.InferInput<typeof NativeRidingSchema.entries.world>; wind: { x: number; z: number; strength: number; }; prey: string; damage: v.InferInput<typeof ReturnProgramSchema>; packGuest?: { program: v.InferInput<typeof ReturnProgramSchema>; binding: v.InferInput<typeof GroupGuestBindingSchema>; }; guest?: { program: v.InferInput<typeof ReturnProgramSchema>; binding: v.InferInput<typeof GuardedHerdGuestSchema>; }; effects?: PopulationEffectsRowsInput; }
export type { AnimalDims, PageGroupRows };
