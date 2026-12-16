import * as v from 'valibot';
import { isJsonData } from './json.ts';
import { DirectorChoiceSchema } from './director-file.ts';

/** The plan's logical name: a server-class file (J91), so it never reaches a client. */
export const NATIVE_ASSEMBLY_FILE = 'server/native-assembly.json';
/** The plan's defining schema, as `platformFileFamilies` and `serverBlob` name it. */
export const NATIVE_ASSEMBLY_SCHEMA = '@wildshard/format/nativeAssembly#NativeAssemblySchema';
/** The defining schema of a server JSON file a plan reads: rows the owning host admits. */
export const NATIVE_ASSEMBLY_DATA_SCHEMA = '@wildshard/format/nativeAssembly#NativeAssemblyDataSchema';

/** Where a plan input lives: a named product file (server class or not), a platform section, or inline. `path` walks into it. */
export type NativeAssemblyRead = { file: string; path?: string[] } | { section: string; path?: string[] } | { value: unknown };
/** One host's rows: what it reads and its data-only settings, in the install order the plan lists. */
export type NativeAssemblyFeature =
  | { host: 'decisions' | 'commands' | 'loadout' | 'population.elites-ready' | 'riding.elites-ready' | 'water.field' }
  | { host: 'collision'; skipOnRestore?: boolean } | { host: 'collision.pieces'; rows: NativeAssemblyRead }
  | { host: 'day.keyed-sky' } | { host: 'day.toon'; start: number; cycle: number; phases: Record<string, string> } | { host: 'day.declared'; clock: NativeAssemblyRead }
  | { host: 'water.sea'; id: string } | { host: 'combat.motion'; speed: number }
  | { host: 'item.ranged'; kind: 'bolt' | 'cycle' | 'bow'; weapon: string } | { host: 'item.swept'; policy: NativeAssemblyRead }
  | { host: 'ammunition'; step: string; refill: string } | { host: 'boss.ground'; encounter: NativeAssemblyRead; binding: unknown }
  | { host: 'quest.composition'; rows: NativeAssemblyRead; spots: NativeAssemblyRead; counters: NativeAssemblyRead; document?: NativeAssemblyRead; table?: NativeAssemblyRead;
    /** HOST-AUDIT HA19 (0.117): the runtime document's parts, each its quest table row (`stepRules`, `deaths`, `readings`, `leads`) */
    steps?: NativeAssemblyRead; deaths?: NativeAssemblyRead; readings?: NativeAssemblyRead; lead?: NativeAssemblyRead;
    contracts?: NativeAssemblyRead; props?: NativeAssemblyRead; readSpots?: boolean; placed?: boolean; nativeFeats?: boolean; barter?: boolean; director?: boolean | string; restoring?: boolean }
  | { host: 'quest.chapter'; id: string; rows: NativeAssemblyRead; reward: unknown; population?: string }
  | { host: 'quest.kill-steps'; rows: NativeAssemblyRead; counters: NativeAssemblyRead }
  | { host: 'weather.program'; program: NativeAssemblyRead } | { host: 'weather.native'; program: NativeAssemblyRead; shelters: NativeAssemblyRead; rows: NativeAssemblyRead }
  | { host: 'population.environment' | 'population.roster' | 'riding.groups'; rows: NativeAssemblyRead }
  | { host: 'population.elites'; file?: string }
  | { host: 'population.spawn-script'; id: string }
  | { host: 'riding.roster' } | { host: 'riding.trample'; id: string; radius: number; strength: number; speedLimit: number }
  | { host: 'riding.environment'; wind: { x: number; z: number; strength: number }; flatten: number }
  | { host: 'riding.elites'; rows: NativeAssemblyRead; strikes: NativeAssemblyRead; conditions: NativeEliteConditions; projected: number }
  | { host: 'riding.hunt'; config: NativeAssemblyRead }
  | { host: 'riding.taming'; rows: NativeAssemblyRead; poses: NativeAssemblyRead; pose: NativeAssemblyRead }
  | { host: 'grapple'; mode: string; profile: NativeAssemblyRead; hooks: NativeAssemblyRead; guard: string; rise?: boolean }
  | { host: 'portal.ride'; step: string; rows: NativeAssemblyRead }
  | { host: 'boss.arena'; id: string; file: string; body: { kind: string; variant: string }; reward: string; entrance: [number, number, number, number] }
  | { host: 'held.arms'; step: string; slots: string; speed: number; weather: NativeAssemblyRead; input: { attack: string; swap: string; aim: string; pitch: string } }
  | { host: 'encounter.patrol'; step: string; rows: string; actors?: string; looks: string; herds: string; external: NativeAssemblyRead }
  | { host: 'boss.open-arena'; id: string; fight: string; geometry: string; view: string; groups: string; input: { use: string; skip: string }; target: string; grants: { item: string; count: number }[] };
/** HOST-AUDIT HA17 (0.119): the plan's elite roster, the `riding.elites` row's reads and settings. */
// oxlint-disable-next-line import/exports-last, import/group-exports -- the 0.119 elites read sits beside the plan's other reads, as this file's exports do
export interface NativeAssemblyElites { rows: NativeAssemblyRead; strikes: NativeAssemblyRead; conditions: NativeEliteConditions; projected: number }
/** How an elite row's condition word maps to its programme's inputs. */
export interface NativeEliteConditions { rules: Record<string, { rule: number; phase: boolean; storm: boolean }>; phases: Record<string, number>; storm: { calm: number; storm: number } }
/** The native bake: its rows, reader settings and binary blocks, and what joins the read. */
export interface NativeAssemblyBake {
  rows: NativeAssemblyRead; reader: { label: string; resolution: number; size: number } & Record<string, unknown>; ground: string; colliders: string[];
  /** `bake`: the reader's own bake. `solids`: its ground and solids, with `keep` carried over from the rows. */
  read: 'bake' | 'solids'; keep?: string[];
  /** Fields joined to the bake, all of them or only `pick`. */
  owners?: NativeAssemblyRead; pick?: string[];
  /** The arena room whose seal starts with its retained activity. */
  seal?: NativeAssemblyRead;
}
/**
 * `kind: 'native-assembly'`, the general native runtime plan (P1-E3.1b, J90), beside `sim/runtime-plan`'s `held-melee`.
 * A server loads the shardfile unchanged (G453): a shard with a native world lists its platform hosts here as data, in
 * install order, and each host reads its rows from the product. It holds no module URL, callback or shard branch.
 * It ships as the server-class file `NATIVE_ASSEMBLY_FILE`, not a section, because a client reads every section.
 */
export interface NativeAssemblyPlan {
  kind: 'native-assembly';
  /** `stand`: the lowest height the player spawns at, for a world whose floors stand above its terrain. */
  level: { speed: number; authorCap?: boolean; ground: { size: number; height: number }; stand?: number };
  /** `flat`: no terrain at all. Every solid is a collision row, and height queries answer the level's ground. */
  terrain: { kind: 'baked'; file: string; rows: unknown } | { kind: 'shard-tile'; resolution: number; size: number } | { kind: 'bake-ground' } | { kind: 'flat' };
  /** `shard`: the shard's declared navigation asset; otherwise the named file. */
  navigation: 'shard' | { file: string };
  /** The population bake, which a world with no population has none of. */
  bake?: NativeAssemblyBake;
  collision?: { resolution: number; provenance?: unknown };
  /** `walk`: the walks a host proves. `proven`: what the build's own entry proof counted, for a world that proves its entries there. */
  entries: { walk?: unknown; fresh?: { omit: string[] }; proven?: { lanes: number; steps: number; portalTransfers: number } };
  /** A native riding world's admitted boot rows. */
  boot?: NativeAssemblyRead;
  /** A native riding world's field and its named masks. */
  field?: { rows: NativeAssemblyRead; pond: string };
  /**
   * HOST-AUDIT HA17 (0.118): the environment brain over the world's field (the plan's, or the meadow a roster stands), an
   * `actors/return-scripts` program row that answers `grassWind` (channels `grassWindX`, `grassWindZ`,
   * `grassWindStrength`: the wind the world starts in) and `grassHeight` (fields `grassBase`, `grassAmount`: the standing
   * grass and its trampled share; channel `grassHeight`: the height the senses see). It stands in the
   * `riding.environment` host's place.
   */
  environment?: NativeAssemblyRead;
  /**
   * HOST-AUDIT HA17 (0.118): the group runner, a read of the world's native group rows (creatures
   * `NativeGroupRowsSchema`: its packs and herds, each run by its guest in the zone's module group step, the raid delay,
   * the bounds and contacts). It stands in the `riding.groups` host's place, after the environment.
   */
  groups?: NativeAssemblyRead;
  /**
   * HOST-AUDIT HA17 (0.118): the hunt, in the `riding.hunt` host's place (after the elites): `config`, the read of the
   * population's config the host held, and `trample`, the program row whose module answers its bodies' trample (signal
   * `huntTrample`: the row's `huntMinSpeed`, `huntRange`, `huntFullSpeed` as observations, up to 8 bodies as candidates;
   * channels `huntTrample<slot>Radius`, `Strength`, `X`, `Z` for a body that presses).
   */
  hunt?: { config: NativeAssemblyRead; trample: NativeAssemblyRead };
  /**
   * HOST-AUDIT HA17 (0.119): the elite roster, in the `riding.elites` host's place (after the groups, before the hunt): the
   * reads and settings the row held (`rows`, the roster; `strikes`; `conditions`, each rule's programme inputs;
   * `projected`, the projection row's index). The roster's readiness stands with it, where `riding.elites-ready` stood
   * (after the fights and taming).
   */
  elites?: NativeAssemblyElites;
  features: NativeAssemblyFeature[];
}

const number = v.pipe(v.number(), v.finite());
const key = v.pipe(v.string(), v.minLength(1), v.maxLength(240));
const path = v.pipe(v.array(key), v.maxLength(16));
const read: v.GenericSchema<unknown, NativeAssemblyRead> = v.union([v.strictObject({ file: key, path: v.exactOptional(path) }), v.strictObject({ section: key, path: v.exactOptional(path) }), v.strictObject({ value: v.unknown() })]);
const flag = v.exactOptional(v.boolean());
const directorChoice = v.exactOptional(DirectorChoiceSchema);
const conditions = v.strictObject({ rules: v.record(key, v.strictObject({ rule: number, phase: v.boolean(), storm: v.boolean() })), phases: v.record(key, number), storm: v.strictObject({ calm: number, storm: number }) });
const MAX_GRANTS = 16;
const heldInput = v.strictObject({ attack: key, swap: key, aim: key, pitch: key });
const arenaInput = v.strictObject({ use: key, skip: key });
const grant = v.strictObject({ item: key, count: number });
const grants = v.pipe(v.array(grant), v.maxLength(MAX_GRANTS));
/** The quest family's four hosts (FORMAT-PRUNE FP16, ONE-FORMAT OF17b3); `quest-server.ts` admits the same rows for the
 *  `server/quest` section (`quest-server-section.test.ts` holds the two together), and outlives this plan (FP21). */
const QUEST_HOST_ROWS = [
  v.strictObject({ host: v.literal('quest.composition'), rows: read, spots: read, counters: read, document: v.exactOptional(read), table: v.exactOptional(read), steps: v.exactOptional(read), deaths: v.exactOptional(read), readings: v.exactOptional(read), lead: v.exactOptional(read), contracts: v.exactOptional(read), props: v.exactOptional(read),
    readSpots: flag, nativeFeats: flag, barter: flag, restoring: flag,
    // HOST-AUDIT HA19 (0.116): `spots` reads the quest table's `spots`, each at its `world/tags` point
    placed: flag,
    // HOST-AUDIT HA22: `true` reads `directors/main.json`; a file name reads that director
    director: directorChoice }),
  // ONE-FORMAT OF22c3: a chapter's wake names a declared boss fight; `population` named the retired mixed population and
  // stays optional only for writers that still send it
  v.strictObject({ host: v.literal('quest.chapter'), id: key, rows: read, reward: v.unknown(), population: v.exactOptional(key) }),
  v.strictObject({ host: v.literal('quest.kill-steps'), rows: read, counters: read }),
] as const;
const feature = v.variant('host', [
  v.strictObject({ host: v.picklist(['decisions', 'commands', 'loadout', 'population.elites-ready', 'riding.elites-ready', 'water.field']) }),
  v.strictObject({ host: v.literal('collision'), skipOnRestore: flag }), v.strictObject({ host: v.literal('collision.pieces'), rows: read }),
  v.strictObject({ host: v.literal('day.keyed-sky') }), v.strictObject({ host: v.literal('day.toon'), start: number, cycle: number, phases: v.record(key, key) }), v.strictObject({ host: v.literal('day.declared'), clock: read }),
  v.strictObject({ host: v.literal('water.sea'), id: key }), v.strictObject({ host: v.literal('combat.motion'), speed: number }),
  v.strictObject({ host: v.literal('item.ranged'), kind: v.picklist(['bolt', 'cycle', 'bow']), weapon: key }), v.strictObject({ host: v.literal('item.swept'), policy: read }),
  v.strictObject({ host: v.literal('ammunition'), step: key, refill: key }), v.strictObject({ host: v.literal('boss.ground'), encounter: read, binding: v.unknown() }),
  ...QUEST_HOST_ROWS,
  v.strictObject({ host: v.literal('weather.program'), program: read }), v.strictObject({ host: v.literal('weather.native'), program: read, shelters: read, rows: read }),
  v.strictObject({ host: v.picklist(['population.environment', 'population.roster', 'riding.groups']), rows: read }),
  // HA15 (0.119, lane pine-elites-5): with the shard's elites row the elites name no file (their file's delete)
  v.strictObject({ host: v.literal('population.elites'), file: v.exactOptional(key) }),
  v.strictObject({ host: v.literal('population.spawn-script'), id: key }),
  v.strictObject({ host: v.literal('riding.roster') }), v.strictObject({ host: v.literal('riding.trample'), id: key, radius: number, strength: number, speedLimit: number }),
  v.strictObject({ host: v.literal('riding.environment'), wind: v.strictObject({ x: number, z: number, strength: number }), flatten: number }),
  v.strictObject({ host: v.literal('riding.elites'), rows: read, strikes: read, conditions, projected: number }),
  v.strictObject({ host: v.literal('riding.hunt'), config: read }),
  v.strictObject({ host: v.literal('riding.taming'), rows: read, poses: read, pose: read }),
  v.strictObject({ host: v.literal('grapple'), mode: key, profile: read, hooks: read, guard: key, rise: v.exactOptional(flag) }),
  v.strictObject({ host: v.literal('portal.ride'), step: key, rows: read }),
  v.strictObject({ host: v.literal('boss.arena'), id: key, file: key, body: v.strictObject({ kind: key, variant: key }), reward: key,
    entrance: v.tuple([number, number, number, number]) }),
  v.strictObject({ host: v.literal('held.arms'), step: key, slots: key, speed: number, weather: read, input: heldInput }),
  v.strictObject({ host: v.literal('encounter.patrol'), step: key, rows: key, actors: v.exactOptional(key), looks: key, herds: key, external: read }),
  v.strictObject({ host: v.literal('boss.open-arena'), id: key, fight: key, geometry: key, view: key, groups: key, input: arenaInput, target: key, grants }),
]);
const names = v.pipe(v.array(key), v.maxLength(16));
const levelGround = v.strictObject({ size: number, height: number });
const bakeSchema = v.strictObject({ rows: read, reader: v.looseObject({ label: key, resolution: number, size: number }), ground: key, colliders: names, read: v.picklist(['bake', 'solids']),
  keep: v.exactOptional(names), owners: v.exactOptional(read), pick: v.exactOptional(names), seal: v.exactOptional(read) });
const collisionSchema = v.strictObject({ resolution: number, provenance: v.exactOptional(v.unknown()) });
const provenEntries = v.strictObject({ lanes: number, steps: number, portalTransfers: number });
const entriesSchema = v.strictObject({ walk: v.exactOptional(v.unknown()), fresh: v.exactOptional(v.strictObject({ omit: names })), proven: v.exactOptional(provenEntries) });
/** Admit the plan as plain bounded JSON. Each host still admits its own rows when it installs them. */
/** HOST-AUDIT HA17 (0.118): the plan's hunt, its config and its trample brain. */
const huntRead = v.strictObject({ config: read, trample: read });
/** HOST-AUDIT HA17 (0.119): the plan's elite roster, the `riding.elites` row's fields. */
const elitesRead = v.strictObject({ rows: read, strikes: read, conditions, projected: number });
export const NativeAssemblySchema: v.GenericSchema<unknown, NativeAssemblyPlan> = v.pipe(v.unknown(), v.check(isJsonData, 'Native assembly must be plain bounded JSON'), v.strictObject({
  kind: v.literal('native-assembly'),
  level: v.strictObject({ speed: number, authorCap: flag, ground: levelGround, stand: v.exactOptional(number) }),
  terrain: v.variant('kind', [v.strictObject({ kind: v.literal('baked'), file: key, rows: v.unknown() }), v.strictObject({ kind: v.literal('shard-tile'), resolution: number, size: number }), v.strictObject({ kind: v.literal('bake-ground') }), v.strictObject({ kind: v.literal('flat') })]),
  navigation: v.union([v.literal('shard'), v.strictObject({ file: key })]),
  bake: v.exactOptional(bakeSchema),
  collision: v.exactOptional(collisionSchema),
  entries: entriesSchema,
  boot: v.exactOptional(read), field: v.exactOptional(v.strictObject({ rows: read, pond: key })),
  environment: v.exactOptional(read),
  groups: v.exactOptional(read),
  hunt: v.exactOptional(huntRead),
  elites: v.exactOptional(elitesRead),
  // FORMAT-PRUNE FP16: a plan may name no host; each family stands from its `server/*` section
  features: v.pipe(v.array(feature), v.maxLength(64)),
}));
/** A server JSON file's rows: plain bounded data, admitted by the host that reads them. */
export const NativeAssemblyDataSchema: v.GenericSchema<unknown, unknown> = v.pipe(v.unknown(), v.check(isJsonData, 'Native assembly data must be plain bounded JSON'));
/** No module URL, callback, fallback or independent simulation owner is admitted. */
export function parseNativeAssembly(input: unknown): NativeAssemblyPlan { return v.parse(NativeAssemblySchema, input); }
