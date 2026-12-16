import * as v from 'valibot';
import { FigureGroupSchema } from './figures.ts';
import { isJsonData } from './json.ts';
import { QuestWorldSchema } from './questWorld.ts';
import { QuestFiguresSchema } from './questFigures.ts';
import { QuestContinuationSchema } from './questContinuation.ts';
import { QuestPageTalksSchema, NpcDialogueRowSchema } from './npcs.ts';
import { ReturnProgramSchema } from './namedJsonContracts.ts';
import { ReturnProgramWireDocumentSchema, type ReturnProgramDocumentInput } from './returnProgramDocument.ts';
import { ContractBoardPageSchema } from './contracts.ts';
import { QuestPageCollectionsSchema, QuestPageDoorSchema, QuestPageMapSchema, QuestPageMoverSchema } from './questPageFacets.ts';

const completeReturn: v.GenericSchema<unknown, v.InferOutput<typeof ReturnProgramSchema> & ReturnProgramDocumentInput> = v.intersect([ReturnProgramSchema, ReturnProgramWireDocumentSchema]);

const n = v.pipe(v.number(), v.finite()), id = v.pipe(v.string(), v.minLength(1), v.maxLength(256)), ids = v.pipe(v.array(id), v.maxLength(64));
const frame = v.strictObject({ x: n, z: n, rot: n });
const place = v.strictObject({ poi: id, x: n, z: n,
  y: v.exactOptional(n), dy: v.exactOptional(n), yaw: v.exactOptional(n), anchor: v.exactOptional(id) });
// HOST-AUDIT HA19 (lane ha19-3): the runtime file's name spelled here (questRuntime.ts's `QuestRuntimeFileSchema`), so the
// quest table can hold a page row without a cycle through the runtime document
const runtimeFile: v.LiteralSchema<'quests/runtime.json', undefined> = v.literal('quests/runtime.json');
/** HOST-AUDIT HA19 (0.117): a read from the quest table in place of a named file. */
const tableRead = v.exactOptional(v.literal(true));
/** Entered quest composition names resources and ordered effects, never functions.
 * Every facet past the shared entry, kit, talks, trader, cable and places is optional. */
const optionalId = v.exactOptional(id);
/** HOST-AUDIT HA19 (0.117): the quest table rows a page reads in place of its files, each by row id. HA19 (lane dw-quests,
 *  0.118): and the interaction source, the discovery list, the hints and the trader's page program (`interactionSources`,
 *  `discoveries`, `hintSets`, `pageInteractions`), each in place of its file. */
const pageTable = v.exactOptional(v.strictObject({ stall: optionalId, services: optionalId, director: optionalId, story: optionalId,
  assembly: optionalId, discovery: optionalId, hints: optionalId, trader: optionalId }));
/** HA19 (0.117): a page interaction names its file or its quest table row, never both. */
const pageInteraction = v.pipe(v.strictObject({ file: v.exactOptional(id), row: v.exactOptional(id), prompts: v.optional(ids, []), requires: v.optional(ids, []) }),
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- valibot's output type, only read
  v.check((page): boolean => (page.file === undefined) !== (page.row === undefined), 'a page names its file or its table row'));
export const QuestPageSchema: v.GenericSchema<unknown, QuestPageRows> = v.pipe(v.unknown(), v.check(isJsonData, 'Quest page composition requires JSON rows'), v.strictObject({
  id, debug: id,
  /** Optional entry resources share this admitted document without new file names. */
  entryResources: v.exactOptional(v.strictObject({ world: QuestWorldSchema, figures: QuestFiguresSchema, continuation: QuestContinuationSchema })),
  /** a registered page world (its POI anchors and guide flock), and the frames its placements resolve in */
  world: v.exactOptional(id), frames: v.exactOptional(v.pipe(v.record(id, frame), v.maxEntries(4096))),
  placement: v.exactOptional(v.strictObject({ platforms: v.exactOptional(v.boolean()), registryReach: v.exactOptional(v.pipe(n, v.minValue(Number.MIN_VALUE))) })),
  // HOST-AUDIT HA19 (0.117): `table` names the quest table rows a page reads in place of its files (`quest-page-parts.ts`):
  // the stall, the service actions, the chapter director and the story, each by row id; a page names each one way
  table: pageTable,
  files: v.strictObject({ services: optionalId, stall: optionalId, discovery: v.exactOptional(id), assembly: v.exactOptional(id), encounter: v.exactOptional(id),
    hints: v.exactOptional(id), returns: v.exactOptional(id), contracts: v.exactOptional(id), director: v.exactOptional(id), trader: v.exactOptional(id) }),
  /** The interaction table: assembly constants, or a complete named runtime document. */
  // HOST-AUDIT HA19 (0.117): `table` places the quest table's `interactions` row in place of the runtime file's table
  kit: v.exactOptional(v.strictObject({ file: v.exactOptional(runtimeFile), table: tableRead, platforms: v.exactOptional(v.boolean()),
    registryReach: v.exactOptional(v.pipe(n, v.minValue(Number.MIN_VALUE))) })),
  events: v.unknown(), services: v.array(id),
  deaths: v.unknown(), deathOrder: n, deathMoves: v.array(v.strictObject({ effect: id, target: id })), deathKill: v.exactOptional(n),
  talks: QuestPageTalksSchema, held: v.exactOptional(id), quietPlaces: v.optional(ids, []), peopleLod: v.optional(v.boolean(), false),
  chapter: v.strictObject({ publishFlags: v.exactOptional(v.boolean()), placements: v.optional(v.boolean(), false), completion: v.optional(v.boolean(), false),
    remaining: v.exactOptional(id), program: v.exactOptional(v.unknown()) }),
  speaker: v.exactOptional(v.strictObject({ figure: id, feet: place, fire: place })),
  /** a placed trader's figure and counter; without it the stall's own rows place the trader */
  trader: v.exactOptional(v.strictObject({ figure: id, counter: id, offer: id, label: id, radius: n })),
  /** the stall's shop panel, held with the board as one modal pair */
  shop: v.optional(v.boolean(), false),
  // HOST-AUDIT HA19 (0.117): `table` reads the board's catalogue from the quest table's `contracts`, not `files.contracts`
  board: v.exactOptional(v.strictObject({ ...v.omit(ContractBoardPageSchema, ['contracts', 'panel']).entries, panel: id, table: tableRead })),
  /** lent page owners: `floor` the entered forest page, `sound` the ranged page's shot bank, and placed scene objects */
  forest: v.exactOptional(id), ranged: v.exactOptional(id),
  placed: v.optional(v.pipe(v.array(v.strictObject({ owner: id, scene: id })), v.maxLength(16)), []),
  door: v.exactOptional(QuestPageDoorSchema),
  mover: v.exactOptional(QuestPageMoverSchema), collections: v.exactOptional(QuestPageCollectionsSchema), map: v.exactOptional(QuestPageMapSchema),
  /** admitted page interaction files: `prompts` it creates and registers, over the page's borrowed owners; a page whose
   * `requires` owner is absent (an unbuilt door) is not bound */
  // HOST-AUDIT HA19 (0.117): a page's `row` names the quest table's `pageInteractions` row in place of its `file`
  pages: v.optional(v.pipe(v.array(pageInteraction), v.maxLength(16)), []),
  /** named prompt points, lent to the pages as owner `points`: the floor under (x, z) plus `height` */
  points: v.optional(v.pipe(v.array(v.strictObject({ id, x: n, z: n, height: n })), v.maxLength(128)), []),
  /** the entry cable rows; `a`/`b`/`anchor` name scene points, `publish` the anchor they set */
  cable: v.strictObject({ view: v.unknown(), drawDistance: v.exactOptional(n),
    ends: v.exactOptional(v.strictObject({ a: id, b: id, anchor: id, publish: id })) }),
  /** discovered places: authored rows, else the discovery file's places */
  places: v.exactOptional(v.pipe(v.array(v.strictObject({ id, label: id, x: n, z: n, r: n, quiet: v.boolean() })), v.maxLength(256))),
  /** debug jumps (window `browser`): reset the flags to a beat's, stand at (x, z) facing `look`, optionally lift and set the hour */
  jumps: v.optional(v.pipe(v.record(id, v.strictObject({ x: n, z: n, flags: v.pipe(v.array(id), v.maxLength(256)), look: v.object({ x: n, z: n }),
    height: v.exactOptional(v.strictObject({ x: n, z: n, up: n })), phase: v.exactOptional(n) })), v.maxEntries(32)), {}),
  browser: v.exactOptional(id),
  boss: v.exactOptional(v.strictObject({ pool: place, reward: id })),
  sway: v.exactOptional(v.strictObject({ piece: id, height: n, ease: n, threshold: n, rate: n, speed: n, rollHz: n, roll: n, dipHz: n, dip: n })),
  guideHeight: v.exactOptional(n), placeInterval: n,
  systems: v.strictObject({ kit: id, kitAfter: v.optional(ids, []), talks: id, cable: id, places: id, before: ids,
    speakerPose: v.exactOptional(id), traderPose: v.exactOptional(id), trader: v.exactOptional(id), guide: v.exactOptional(id), sway: v.exactOptional(id) }),
}),
// HA19 (0.117): the stall and services by file or table row, once each; the director at most once
// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- valibot's output type, only read
v.check((rows): boolean => (rows.files.stall === undefined) !== (rows.table?.stall === undefined)
  && (rows.files.services === undefined) !== (rows.table?.services === undefined) && !(rows.files.director !== undefined && rows.table?.director !== undefined)
  && !(rows.files.assembly !== undefined && rows.table?.assembly !== undefined) && !(rows.files.discovery !== undefined && rows.table?.discovery !== undefined)
  && !(rows.files.hints !== undefined && rows.table?.hints !== undefined) && !(rows.files.trader !== undefined && rows.table?.trader !== undefined),
'a page names its stall and services once, by file or table row, and each other part at most once'));
export interface QuestPageRows { id: string; debug: string; entryResources?: { world: v.InferOutput<typeof QuestWorldSchema>; figures: v.InferOutput<typeof QuestFiguresSchema>; continuation: v.InferOutput<typeof QuestContinuationSchema>; }; world?: string; frames?: Record<string, { x: number; z: number; rot: number; }>; placement?: { platforms?: boolean; registryReach?: number; }; table?: { stall?: string; services?: string; director?: string; story?: string; assembly?: string; discovery?: string; hints?: string; trader?: string; }; files: { services?: string; stall?: string; discovery?: string; assembly?: string; encounter?: string; hints?: string; returns?: string; contracts?: string; director?: string; trader?: string; }; kit?: { file?: string; table?: true; platforms?: boolean; registryReach?: number; }; events: unknown; services: (string)[]; deaths: unknown; deathOrder: number; deathMoves: ({ effect: string; target: string; })[]; deathKill?: number; talks: v.InferOutput<typeof QuestPageTalksSchema>; held?: string; quietPlaces: (string)[]; peopleLod: boolean; chapter: { publishFlags?: boolean; placements: boolean; completion: boolean; remaining?: string; program?: unknown; }; speaker?: { figure: string; feet: { poi: string; x: number; z: number; y?: number; dy?: number; yaw?: number; anchor?: string; }; fire: { poi: string; x: number; z: number; y?: number; dy?: number; yaw?: number; anchor?: string; }; }; trader?: { figure: string; counter: string; offer: string; label: string; radius: number; }; shop: boolean; board?: { panel: string; table?: true; } & Omit<v.InferOutput<typeof ContractBoardPageSchema>, 'contracts' | 'panel'>; forest?: string; ranged?: string; placed: ({ owner: string; scene: string; })[]; door?: v.InferOutput<typeof QuestPageDoorSchema>; mover?: v.InferOutput<typeof QuestPageMoverSchema>; collections?: v.InferOutput<typeof QuestPageCollectionsSchema>; map?: v.InferOutput<typeof QuestPageMapSchema>; pages: ({ file?: string; row?: string; prompts: (string)[]; requires: (string)[]; })[]; points: ({ id: string; x: number; z: number; height: number; })[]; cable: { view: unknown; drawDistance?: number; ends?: { a: string; b: string; anchor: string; publish: string; }; }; places?: ({ id: string; label: string; x: number; z: number; r: number; quiet: boolean; })[]; jumps: Record<string, { x: number; z: number; flags: (string)[]; look: { x: number; z: number; }; height?: { x: number; z: number; up: number; }; phase?: number; }>; browser?: string; boss?: { pool: { poi: string; x: number; z: number; y?: number; dy?: number; yaw?: number; anchor?: string; }; reward: string; }; sway?: { piece: string; height: number; ease: number; threshold: number; rate: number; speed: number; rollHz: number; roll: number; dipHz: number; dip: number; }; guideHeight?: number; placeInterval: number; systems: { kit: string; kitAfter: (string)[]; talks: string; cable: string; places: string; before: (string)[]; speakerPose?: string; traderPose?: string; trader?: string; guide?: string; sway?: string; }; }
/** The admitted schema both shards' composition files are published under. */
export const QuestPageCompositionSchema: v.GenericSchema<unknown, QuestPageRows> = QuestPageSchema;

/** Optional chapter-only view facet: concrete mounted/arena owners are sampled
 * by a finite vocabulary; the admitted guest owns all story decisions. */
export const ChapterViewSchema: v.GenericSchema<unknown, ChapterViewRows> = v.pipe(v.unknown(), v.check(isJsonData, 'Chapter view requires JSON rows'), v.strictObject({
  figures: v.exactOptional(FigureGroupSchema),
  npcs: v.record(id, NpcDialogueRowSchema),
  places: v.pipe(v.array(v.strictObject({ id, label: id, x: n, z: n,
    r: v.pipe(n, v.minValue(0)), quiet: v.exactOptional(v.boolean()) })), v.maxLength(64)),
  program: completeReturn,
  view: v.strictObject({ story: id, carried: id,
    system: v.strictObject({ id, before: ids, after: ids }),
    timeField: id, signal: id, interval: v.pipe(n, v.minValue(Number.MIN_VALUE)),
    observations: v.pipe(v.record(id, v.picklist(['taming.bonded', 'taming.upgraded', 'arena.inside', 'arena.tied'])), v.maxEntries(16)),
    pulse: v.strictObject({ signal: id, interval: v.pipe(n, v.minValue(Number.MIN_VALUE)) }),
    death: v.strictObject({ kind: id, signal: id }),
    debug: v.strictObject({ id, prop: id, goals: id }),
  }),
}));
export interface ChapterViewRows { figures?: v.InferOutput<typeof FigureGroupSchema>; npcs: Record<string, v.InferOutput<typeof NpcDialogueRowSchema>>; places: ({ id: string; label: string; x: number; z: number; r: number; quiet?: boolean; })[]; program: v.InferOutput<typeof completeReturn>; view: { story: string; carried: string; system: { id: string; before: (string)[]; after: (string)[]; }; timeField: string; signal: string; interval: number; observations: Record<string, 'taming.bonded' | 'taming.upgraded' | 'arena.inside' | 'arena.tied'>; pulse: { signal: string; interval: number; }; death: { kind: string; signal: string; }; debug: { id: string; prop: string; goals: string; }; }; }
