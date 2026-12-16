// oxlint-disable typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, typescript/consistent-type-definitions, eslint/max-lines -- valibot check callbacks take its mutable output rows and nothing here writes them; the table's rows, schemas and rules read as one
/**
 * HOST-AUDIT HA19 (G11): the quest table. `quests/quests` is the one home of steps, givers and rewards; these are the
 * rows it gains so no zone needs a quest kind, a host or a named file of its own:
 *
 * - **world conditions** (`world` on every condition): the one world-phase read (`night`, or day `phase`s), weather
 *   bands, water depth, indoor, height (as a spawn reads them, HA15), plus the world water's level (`tide`), whether
 *   the player is `mounted`, their `level` band, the `world/pages` `layers` they stand on and whether an encounter is
 *   `fighting` them. A condition no longer reads flags only. A guide's `when` reads only `night` of the world (its
 *   player's page reads no other world part).
 * - **a step's goal**: `need` events of a `kind` (kill, collect, talk, reach, interact, or a named event a WASM row
 *   signals) matching `match`, maybe only in tagged places, counted from when the step begins; it raises `sets`.
 * - **a step's fail**: a condition, a time limit, or both; the flags a failure sets, and whether the step is tried
 *   again (`retry`) or the quest is given up.
 * - **sense triggers**: raise a flag when a foe has `noticed`, `seen` or `lost` the player (HA20's senses events).
 * - **happenings**: scheduled world events. Where (a disc or tag volumes), how often, how long, an optional nearness
 *   and condition to start, one at a time per `queue`, a scope (never during a fight, only on some layers), a beacon
 *   seen from far with a countdown and won and lost lines, what wins and loses it, and the lasting world flags each
 *   outcome sets or clears.
 * - **boards**: `pick` quests or happenings offered each period of the platform's `daily` or `weekly` reset key.
 * - **chapters**: ordered quests a chapter view shows, one after another (S22).
 * - **collections**: finds (flags) and what a count of them pays, if anything (a book of finds a panel draws).
 * - **events**: the quest events a WASM row signals (its `signal` command, in the `signals` catalogue after the
 *   movers' ends) and an `event` goal counts.
 * - **guides**: a quest's actor that leads each player along a path while a step of the quest is theirs (Wave 2): a
 *   declared species, woken near its first point, waiting for the player, trotting on, gone a moment and standing at
 *   the next point, raising flags as it first appears and as it reaches the end.
 * - **place guides**: the page's pointer toward the nearest place its player has not found yet (HA19): while they stand
 *   still or wander finding nothing new, the page lends a view program a request toward it (a flock flies there).
 * - **spots**: where a quest composition's things stand (HA19, 0.116): each a `world/tags` point by id, in a role the
 *   composition reads (an interactable row of a kind, a person, the board, a signal, the cable's ends), so no zone
 *   ships a spots file of its own.
 * - **spawns**: a quest's spawn script as each page hears it (HA19, 0.117): the script and channel the server runs, its
 *   limits, the sound each numbered cue plays (a cue with none is a page moment for the zone's view module), and what
 *   a flag the script raises shows once (a toast, a sting). The spawning itself is the script's; no zone ships a
 *   runtime file for it.
 * - **contracts**: the quest's contract board, one for now (HA19, 0.117): its offers, draws, ranks, rewards and milestones, and the
 *   program that deals them, in the board's own words (`contracts.ts`), so no zone ships a contracts file.
 * - **stepRules**, **deaths**, **readings**, **leads**, **interactions**: the runtime document's executable parts (HA19,
 *   0.117), one row each, in the engine's own words (`quest-runtime-parts.ts`): what a talk or a follow does, what a
 *   death does, who reads which reading, a chapter's lead (its walk and its look), and the interactables placed. An
 *   interactable's kind and look are the interactables kit's words, never the table's, so no zone ships a runtime file.
 * - **servers**: the server owners' own rows (HA19, 0.118), one row (`quest-runtime-parts.ts`): a reading's pace, the
 *   board's finish, the trader's counter and the lead's follow, so no zone ships them in a composition rows file.
 * - **stalls**, **serviceActions**, **directors**, **stories**, **pageInteractions**, **pages**: a quest page's named
 *   files (HA19, 0.117), one row each in the file's own words (`quest-page-parts.ts`): a stall's catalogue, the page's
 *   service actions, a chapter's director, the story, the page interaction programs and the page composition itself.
 *   A page row names them by id (`table`, a page's `row`, a plan row's `table`), so no zone ships a quest page file.
 * - **interactionSources**, **discoveries**, **hintSets**: the rest of a page's named files (HA19, 0.118), the same way:
 *   its interaction source (interactables and prompt spots), its discovery list and its first hints.
 * - **chapterViews**, **chapterStories**, **carriedProps**: a chapter view's three files (HA19, 0.118), the same way: the
 *   view (speakers, places, program), its chapters' presentation and its carried prop. The view row's `entry` names the
 *   owners its plan row named, so a zone with a chapter view ships no `quest.chapter-view` row and no chapter file.
 *
 * What a quest does (a photo, a scan, a sabotage, a fallback) is the zone's WASM on a quest-bound decision row, which
 * raises the flags these rows read. Plain data and checks.
 */
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  integer,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  regex,
  strictObject,
  string,
  tuple,
  variant,
} from 'valibot'

import { ContractCatalogueSchema } from './contracts.ts'
import { PlaceIdSchema } from './place-tags.ts'
import { SPAWN_CONDITION_PARTS, conditionCoherent } from './population.ts'
import {
  QuestTableDirectorSchema,
  QuestTableDiscoverySchema,
  QuestTableHintsSchema,
  QuestTableInteractionSourceSchema,
  QuestTablePageSchema,
  QuestTablePageInteractionsSchema,
  QuestTableServicesSchema,
  QuestTableStallSchema,
  QuestTableStorySchema,
  QuestTableCarriedSchema,
  QuestTableChapterStorySchema,
  QuestTableChapterViewSchema,
} from './quest-page-parts.ts'
import {
  QuestTableDeathsSchema,
  QuestTableInteractionsSchema,
  QuestTableServerSchema,
  QuestTableLeadSchema,
  QuestTableReadingsSchema,
  QuestTableStepRulesSchema,
} from './quest-runtime-parts.ts'

import type { ContractCatalogue } from './contracts.ts'
import type { SpawnConditionParts } from './population.ts'
import type {
  QuestTableDirector,
  QuestTableDiscovery,
  QuestTableHints,
  QuestTableInteractionSource,
  QuestTablePage,
  QuestTablePageInteractions,
  QuestTableServices,
  QuestTableStall,
  QuestTableStory,
  QuestTableCarried,
  QuestTableChapterStory,
  QuestTableChapterView,
} from './quest-page-parts.ts'
import type {
  QuestTableDeaths,
  QuestTableInteractions,
  QuestTableServer,
  QuestTableLead,
  QuestTableReadings,
  QuestTableStepRules,
} from './quest-runtime-parts.ts'
import type { ExactOptionalSchema, GenericSchema } from 'valibot'

const SENSES = ['noticed', 'seen', 'lost'] as const
const BOARD_KEYS = ['daily', 'weekly'] as const
/** What a goal counts: a foe killed (by species), an item collected, a giver talked to, a place reached (by tag), a
 *  target interacted with, or a named event a WASM row signals. */
const GOAL_KINDS = [
  'kill',
  'collect',
  'talk',
  'reach',
  'interact',
  'event',
] as const
const MAX_NEED = 9999

type Band = { min?: number; max?: number }
/** HA19: what a condition reads of the world. */
type QuestWorld = Omit<SpawnConditionParts, 'flags'> & {
  tide?: Band
  mounted?: boolean
  level?: Band
  layers?: string[]
  fighting?: boolean
}
/** A condition as `quests/quests` writes it: flags all, any and none, and the world. */
type QuestCondition = {
  all?: string[]
  any?: string[]
  none?: string[]
  world?: QuestWorld
}
type StepFail = {
  when?: QuestCondition
  after?: number
  sets?: string[]
  retry: boolean
}
/** HA19: a step's counted goal (COVERAGE 11a): `need` matching events since the step began, raising `sets`. */
type StepGoal = {
  kind: (typeof GOAL_KINDS)[number]
  match: string
  need: number
  where?: string[]
  sets: string
}
type SenseTrigger = {
  id: string
  kind: 'sense'
  sense: (typeof SENSES)[number]
  flag: string
  species?: string
  when?: QuestCondition
  toast?: string
}
/** HA9: a flag raised when a weather row (or one of its climate cells) turns to `state` (its `weather:state` event). A
 *  cell turns to its own state as it appears or a hold forces one, and to the global state as a gated cell goes. */
type WeatherTrigger = {
  id: string
  kind: 'weather'
  weather: string
  state: string
  cell?: string
  flag: string
  when?: QuestCondition
  toast?: string
}
/** HA9: a flag raised on the players a climate strike lands on (its `weather:strike` event). */
type StrikeTrigger = {
  id: string
  kind: 'weather.strike'
  weather: string
  strike: string
  flag: string
  when?: QuestCondition
  toast?: string
}
/** HA9: what a weather trigger may name: each plain row's states, climate cells and climate strikes. */
type WeatherNames = {
  states: ReadonlySet<string>
  /** Codex HA9 r2: each cell with the states it can turn to (its own, a hold's on it, and the global ones as a gated
   *  cell goes). */
  cells: ReadonlyMap<string, ReadonlySet<string>>
  strikes: ReadonlySet<string>
}
type Outcome = { sets?: string[]; clears?: string[] }
type Happening = {
  id: string
  title: string
  at?: [number, number, number]
  radius?: number
  tags?: string[]
  every: number
  jitter?: number
  near?: number
  when?: QuestCondition
  lasts: number
  queue?: string
  scope?: { fights?: boolean; layers?: string[] }
  beacon?: { seen: number; countdown?: boolean; won?: string; lost?: string }
  active?: string
  won: QuestCondition
  lost?: QuestCondition
  outcome?: { won?: Outcome; lost?: Outcome }
}
type Board = {
  id: string
  title: string
  key: (typeof BOARD_KEYS)[number]
  pick: number
  offers: string[]
}
type Chapter = { id: string; title: string; quests: string[]; after?: string }
type CollectionReward = { count: number; sets?: string[]; coins?: number }
type Collection = {
  id: string
  title: string
  finds: string[]
  rewards: CollectionReward[]
}
/** HA19 (Wave 2): what a guide's moment raises for the player it walks for: flags, and a line shown to them. */
type GuideMoment = { sets?: string[]; toast?: string }
/** HA19 (Wave 2): a quest's actor that leads each player along `path` while the quest's `step` is theirs and `when`
 *  holds. It wakes at the first point as the player comes within `first` m, waits there facing them until they are
 *  within `near` m of it (or `past` m nearer the last point than it is), trots `trot` seconds toward the next point,
 *  is gone `gone` seconds, and stands at that point; past the last it is done. It vanishes when the step or `when`
 *  ends, and starts over from the first point. Presentation on each player's page: no combat, aim or map target. */
type Guide = {
  id: string
  quest: string
  step: string
  when?: QuestCondition
  species: string
  variant?: string
  path: [number, number][]
  first: number
  near: number
  past: number
  trot: number
  gone: number
  motion: {
    trotSpeed: number
    trotTurn: number
    faceTurn: number
    stopTurn: number
  }
  sound?: string
  appear?: GuideMoment
  done?: GuideMoment
}
/** HA19: a place guide. While its player moves slower than `idleSpeed` m/s for `idle` seconds, or wanders `wander`
 *  seconds finding no new place, it asks toward the nearest place on the page they have not found yet; `cooldown`
 *  seconds pass between two asks, and `retry` seconds after one nothing could answer. Only while the player stands at
 *  or below `below` m, when it says. Each ask is lent to the page's view programs as `quest.placeGuides.<id>`
 *  (`requests`, and the asked place's `x` and `z`). Presentation on each player's page: it sets no flag. */
type PlaceGuide = {
  id: string
  wander: number
  idle: number
  idleSpeed: number
  cooldown: number
  retry: number
  below?: number
}
/** HA19 (0.116): a spot's role in a quest composition. A `row` is an interactable of its `kind`, a `person` a speaker
 *  of its `kind`; `board`, `pickup`, `talk`, `sword` and the cable's four stand once each; a `signal`'s id names it. */
type QuestSpotRole = (typeof SPOT_ROLES)[number]
/** HA19 (0.116): one quest spot. It stands at the `world/tags` point `place` (its x, y, z, yaw, and radius when it is a
 *  prompt); a row or a person may name a second point for its `prompt` (a person's with a radius). `label` is a
 *  prompt's words. Placement only: it sets no flag, and the decision contract never reads it. */
type QuestSpot = {
  id: string
  role: QuestSpotRole
  kind?: string
  place: string
  prompt?: string
  label?: string
}
/** HA19 (0.117): what a spawn script's raised flag shows once on each page (the flag itself is the server's). */
type QuestSpawnEffect =
  | { kind: 'flag'; flag: string }
  | { kind: 'toast'; text: string }
  | { kind: 'sting'; name: (typeof STINGS)[number] }
/** HA19 (0.117): a quest's spawn script as each page hears it. `script` and `channel` name the spawn script and the
 *  channel its cues ride; `limit` caps its bodies per tier; each `cues` row is the sound a numbered cue plays where it
 *  fires, or with no sound a page moment there (kind 1, `quest.spawns.<owner>`) a view module draws; each `complete`
 *  row is what the flag shows once as it rises. The old puff look (colour, count, burst) has no home and is dropped. */
type QuestSpawn = {
  id: string
  quest: string
  script: string
  channel: number
  limit: { phone: number; desktop: number }
  complete: { flag: string; effects: QuestSpawnEffect[] }[]
  cues: { id: number; sound?: string }[]
}
/** HA19: the lists the table gains. */
type QuestTable = {
  events?: string[]
  happenings?: Happening[]
  boards?: Board[]
  chapters?: Chapter[]
  collections?: Collection[]
  guides?: Guide[]
  placeGuides?: PlaceGuide[]
  spots?: QuestSpot[]
  spawns?: QuestSpawn[]
  contracts?: ContractCatalogue[]
  stepRules?: QuestTableStepRules[]
  deaths?: QuestTableDeaths[]
  readings?: QuestTableReadings[]
  leads?: QuestTableLead[]
  interactions?: QuestTableInteractions[]
  servers?: QuestTableServer[]
  stalls?: QuestTableStall[]
  serviceActions?: QuestTableServices[]
  directors?: QuestTableDirector[]
  stories?: QuestTableStory[]
  pageInteractions?: QuestTablePageInteractions[]
  pages?: QuestTablePage[]
  interactionSources?: QuestTableInteractionSource[]
  discoveries?: QuestTableDiscovery[]
  hintSets?: QuestTableHints[]
  chapterViews?: QuestTableChapterView[]
  chapterStories?: QuestTableChapterStory[]
  carriedProps?: QuestTableCarried[]
}

type Optional<Value> = ExactOptionalSchema<GenericSchema<Value>, undefined>
type QuestTableEntries = {
  readonly [Key in keyof QuestTable]-?: Optional<NonNullable<QuestTable[Key]>>
}

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_TEXT = 512
const MAX_TAGS = 16
const MAX_FLAGS = 128
const MAX_ROWS = 64
const MAX_OFFERS = 64
const MAX_PICK = 16
const MAX_FINDS = 256
const MAX_REWARDS = 32
const MAX_COINS = 100_000
const MAX_LEVEL = 1000
const MAX_TIDE = 2000
const CELL_HALF = 250
const MAX_RANGE = 500
const MAX_BEACON = 30_000
const MAX_SECONDS = 86_400
const MAX_EVERY = 604_800
const MIN_EVERY = 60
const MAX_PATH = 256
const MAX_PAUSE = 600
const MAX_SPEED = 80
const MAX_TURN = 50
const MAX_SPOTS = 512
const MAX_CUE = 64
const MAX_EFFECTS = 32
const MAX_TOAST = 4096
const MAX_LIMIT = 256
/** HA19 (0.117): the page interaction programs a page binds (the page composition's own `pages` cap). */
const MAX_PAGES = 16
/** The stings a spawn's flag may sound (the quest page's own). */
const STINGS = ['pickup', 'death', 'chunk', 'dawn'] as const
/** HA19 (0.116): the roles a quest composition reads its spots in. */
const SPOT_ROLES = [
  'row',
  'person',
  'board',
  'pickup',
  'signal',
  'talk',
  'sword',
  'cable.prompt',
  'cable.top',
  'cable.bottom',
  'cable.landing',
] as const
/** The roles that stand at most once. */
const MANY_ROLES: ReadonlySet<QuestSpotRole> = new Set<QuestSpotRole>([
  'row',
  'person',
  'signal',
])
/** The roles whose `place` is a prompt, so its point has a radius. */
const PROMPT_ROLES: ReadonlySet<QuestSpotRole> = new Set<QuestSpotRole>([
  'board',
  'pickup',
  'signal',
  'talk',
  'sword',
  'cable.prompt',
])

const between = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), finite(), minValue(least), maxValue(most))
const whole = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), integer(), minValue(least), maxValue(most))
const ref = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const text = pipe(string(), minLength(ONE), maxLength(MAX_TEXT))
const coord = between(-CELL_HALF, CELL_HALF)

/** A list of ids, each once. */
const idList = (most: number): GenericSchema<string[]> =>
  pipe(
    array(ref),
    minLength(ONE),
    maxLength(most),
    check(
      (ids: string[]): boolean => new Set(ids).size === ids.length,
      'each id once',
    ),
  )

/** Codex r1: a quest event id is a decision reference (`decisionScripts.ts`), so a row's `signals` alias can name it. */
const EVENT_ID = /^[A-Za-z][A-Za-z0-9.:-]*$/u
const eventList: GenericSchema<string[]> = pipe(
  array(pipe(string(), regex(EVENT_ID), maxLength(MAX_ID))),
  minLength(ONE),
  maxLength(MAX_ROWS),
  check(
    (ids: string[]): boolean => new Set(ids).size === ids.length,
    'each id once',
  ),
)

/** A band between `least` and `most`, naming min or max, min at or below max. */
const bandOf = (
  least: number,
  most: number,
  step: GenericSchema<number>,
): GenericSchema<Band> =>
  pipe(
    strictObject({ min: exactOptional(step), max: exactOptional(step) }),
    check(
      (band: Band): boolean => band.min !== undefined || band.max !== undefined,
      'a band names min or max',
    ),
    check(
      (band: Band): boolean => (band.min ?? least) <= (band.max ?? most),
      'a band with min at or below max',
    ),
  )

/** Rows with unique ids. */
const rowsOf = <Row extends { id: string }>(
  row: GenericSchema<Row>,
  most: number,
): GenericSchema<Row[]> =>
  pipe(
    array(row),
    minLength(ONE),
    maxLength(most),
    check(
      (rows: Row[]): boolean =>
        new Set(rows.map((entry: Row): string => entry.id)).size ===
        rows.length,
      'each id once',
    ),
  )

const QuestWorldSchema: GenericSchema<QuestWorld> = pipe(
  strictObject({
    night: SPAWN_CONDITION_PARTS.night,
    phase: SPAWN_CONDITION_PARTS.phase,
    weather: SPAWN_CONDITION_PARTS.weather,
    water: SPAWN_CONDITION_PARTS.water,
    indoor: SPAWN_CONDITION_PARTS.indoor,
    height: SPAWN_CONDITION_PARTS.height,
    tide: exactOptional(
      bandOf(-MAX_TIDE, MAX_TIDE, between(-MAX_TIDE, MAX_TIDE)),
    ),
    mounted: exactOptional(boolean()),
    level: exactOptional(bandOf(ONE, MAX_LEVEL, whole(ONE, MAX_LEVEL))),
    layers: exactOptional(idList(MAX_TAGS)),
    fighting: exactOptional(boolean()),
  }),
  check(
    (world: QuestWorld): boolean => conditionCoherent(world),
    'a world condition reads night or phases, not both',
  ),
  check(
    (world: QuestWorld): boolean => Object.keys(world).length > NONE,
    'a world condition reads something',
  ),
)

/** HA19: the `world` part, spread into every `quests/quests` condition. */
const QUEST_CONDITION_ENTRIES: { readonly world: Optional<QuestWorld> } = {
  world: exactOptional(QuestWorldSchema),
}

/** Whether a condition reads anything: a flag or the world. */
function conditionReads(condition: Readonly<QuestCondition>): boolean {
  return (
    (condition.all?.length ?? NONE) +
      (condition.any?.length ?? NONE) +
      (condition.none?.length ?? NONE) >
      NONE || condition.world !== undefined
  )
}

/** A condition that reads something, from `quests.ts`'s condition schema. */
const readingOf = (
  condition: GenericSchema<QuestCondition>,
): GenericSchema<QuestCondition> =>
  pipe(
    condition,
    check(conditionReads, 'a condition reads a flag or the world'),
  )

/** HA19: a step's counted goal. */
const StepGoalSchema: GenericSchema<StepGoal> = strictObject({
  kind: picklist(GOAL_KINDS),
  match: ref,
  need: whole(ONE, MAX_NEED),
  where: exactOptional(idList(MAX_TAGS)),
  sets: ref,
})

/** HA19: a step's fail, built on `quests.ts`'s condition schema. */
function stepFailOf(
  condition: GenericSchema<QuestCondition>,
): GenericSchema<StepFail> {
  return pipe(
    strictObject({
      when: exactOptional(readingOf(condition)),
      after: exactOptional(between(ONE, MAX_SECONDS)),
      sets: exactOptional(idList(MAX_FLAGS)),
      retry: boolean(),
    }),
    check(
      (fail: StepFail): boolean =>
        fail.when !== undefined || fail.after !== undefined,
      'a fail has a condition or a time limit',
    ),
  )
}

const OutcomeSchema: GenericSchema<Outcome> = pipe(
  strictObject({
    sets: exactOptional(idList(MAX_FLAGS)),
    clears: exactOptional(idList(MAX_FLAGS)),
  }),
  check(
    (row: Outcome): boolean =>
      !(row.sets ?? []).some((flag: string): boolean =>
        (row.clears ?? []).includes(flag),
      ),
    'a flag is never both set and cleared',
  ),
)

/** Whether a happening says where by a disc or by tags, not both. */
function placeHolds(row: Happening): boolean {
  const disc = row.at !== undefined && row.radius !== undefined
  const loose = (row.at === undefined) !== (row.radius === undefined)
  return !loose && disc !== (row.tags !== undefined)
}

const ScopeSchema: GenericSchema<NonNullable<Happening['scope']>> =
  strictObject({
    fights: exactOptional(boolean()),
    layers: exactOptional(idList(MAX_TAGS)),
  })
const BeaconSchema: GenericSchema<NonNullable<Happening['beacon']>> =
  strictObject({
    seen: between(ONE, MAX_BEACON),
    countdown: exactOptional(boolean()),
    won: exactOptional(text),
    lost: exactOptional(text),
  })

function happeningOf(
  condition: GenericSchema<QuestCondition>,
): GenericSchema<Happening> {
  const reading = readingOf(condition)
  return pipe(
    strictObject({
      id: ref,
      title: text,
      at: exactOptional(tuple([coord, coord, coord])),
      radius: exactOptional(between(ONE, MAX_RANGE)),
      tags: exactOptional(idList(MAX_TAGS)),
      every: between(MIN_EVERY, MAX_EVERY),
      jitter: exactOptional(between(NONE, MAX_EVERY)),
      near: exactOptional(between(ONE, MAX_RANGE)),
      when: exactOptional(reading),
      lasts: between(ONE, MAX_SECONDS),
      queue: exactOptional(ref),
      scope: exactOptional(ScopeSchema),
      beacon: exactOptional(BeaconSchema),
      // Codex HA19 r2: the scheduler raises `active` on entry and clears it on every exit, so a bound row sees it run
      active: exactOptional(ref),
      won: reading,
      lost: exactOptional(reading),
      outcome: exactOptional(
        strictObject({
          won: exactOptional(OutcomeSchema),
          lost: exactOptional(OutcomeSchema),
        }),
      ),
    }),
    check(
      placeHolds,
      'a happening stands on a disc (at and radius) or on tags',
    ),
    check(
      (row: Happening): boolean => (row.jitter ?? NONE) < row.every,
      'a happening’s jitter below its period',
    ),
    check(
      (row: Happening): boolean => row.lasts <= row.every,
      'a happening lasts no longer than its period',
    ),
  )
}

const BoardSchema: GenericSchema<Board> = pipe(
  strictObject({
    id: ref,
    title: text,
    key: picklist(BOARD_KEYS),
    pick: whole(ONE, MAX_PICK),
    offers: idList(MAX_OFFERS),
  }),
  check(
    (row: Board): boolean => row.pick <= row.offers.length,
    'a board picks no more than it offers',
  ),
)

const ChapterSchema: GenericSchema<Chapter> = strictObject({
  id: ref,
  title: text,
  quests: idList(MAX_ROWS),
  after: exactOptional(ref),
})

const CollectionSchema: GenericSchema<Collection> = pipe(
  strictObject({
    id: ref,
    title: text,
    finds: idList(MAX_FINDS),
    rewards: pipe(
      array(
        strictObject({
          count: whole(ONE, MAX_FINDS),
          sets: exactOptional(idList(MAX_FLAGS)),
          coins: exactOptional(whole(ONE, MAX_COINS)),
        }),
      ),
      // A collection may pay nothing: a book of finds a panel draws (HA19, HA28)
      maxLength(MAX_REWARDS),
    ),
  }),
  check(
    (row: Collection): boolean =>
      row.rewards.every(
        (reward: CollectionReward, index: number): boolean =>
          reward.count <= row.finds.length &&
          (index === NONE ||
            (row.rewards[index - ONE]?.count ?? NONE) < reward.count),
      ),
    'rewards at rising counts, none past the finds',
  ),
  check(
    (row: Collection): boolean =>
      row.rewards.every(
        (reward: CollectionReward): boolean =>
          reward.sets !== undefined || reward.coins !== undefined,
      ),
    'a reward pays something',
  ),
)

const GuideMomentSchema: GenericSchema<GuideMoment> = pipe(
  strictObject({
    sets: exactOptional(idList(MAX_FLAGS)),
    toast: exactOptional(text),
  }),
  check(
    (row: GuideMoment): boolean =>
      row.sets !== undefined || row.toast !== undefined,
    'a guide moment raises a flag or shows a line',
  ),
)

/** HA19 (Wave 2): what a guide's `when` reads of the world: a guide is drawn on its player's page, which reads the night
 *  (its sky's night past half) and no other world part. */
const GUIDE_WORLD: ReadonlySet<string> = new Set(['night'])
function guideWorldReadable(row: Readonly<Guide>): boolean {
  return Object.keys(row.when?.world ?? {}).every((key: string): boolean =>
    GUIDE_WORLD.has(key),
  )
}

/** HA19 (Wave 2): a guide; its `when` uses `quests.ts`'s condition. */
const guideOf = (
  condition: GenericSchema<QuestCondition>,
): GenericSchema<Guide> =>
  pipe(
    strictObject({
      id: ref,
      quest: ref,
      step: ref,
      when: exactOptional(readingOf(condition)),
      species: ref,
      variant: exactOptional(ref),
      path: pipe(
        array(tuple([coord, coord])),
        minLength(ONE),
        maxLength(MAX_PATH),
      ),
      first: between(NONE, MAX_RANGE),
      near: between(NONE, MAX_RANGE),
      past: between(NONE, MAX_RANGE),
      trot: between(NONE, MAX_PAUSE),
      gone: between(NONE, MAX_PAUSE),
      motion: strictObject({
        trotSpeed: between(NONE, MAX_SPEED),
        trotTurn: between(NONE, MAX_TURN),
        faceTurn: between(NONE, MAX_TURN),
        stopTurn: between(NONE, MAX_TURN),
      }),
      sound: exactOptional(ref),
      appear: exactOptional(GuideMomentSchema),
      done: exactOptional(GuideMomentSchema),
    }),
    check(guideWorldReadable, 'a guide reads only the night of the world'),
  )

/** HA19: a place guide (`PlaceGuide`). */
const PlaceGuideSchema: GenericSchema<PlaceGuide> = strictObject({
  id: ref,
  wander: between(NONE, MAX_SECONDS),
  idle: between(NONE, MAX_SECONDS),
  idleSpeed: between(NONE, MAX_SPEED),
  cooldown: between(NONE, MAX_SECONDS),
  retry: between(NONE, MAX_SECONDS),
  below: exactOptional(between(-MAX_TIDE, MAX_BEACON)),
})

/** HA19 (0.116): a quest spot (`QuestSpot`); its point ids are `world/tags`'s grammar. */
const QuestSpotSchema: GenericSchema<QuestSpot> = strictObject({
  id: ref,
  role: picklist(SPOT_ROLES),
  kind: exactOptional(ref),
  place: PlaceIdSchema,
  prompt: exactOptional(PlaceIdSchema),
  label: exactOptional(text),
})

/** HA19 (0.117): a spawn's flag effects (`QuestSpawnEffect`). */
const SpawnEffectSchema: GenericSchema<QuestSpawnEffect> = variant('kind', [
  strictObject({ kind: literal('flag'), flag: ref }),
  strictObject({
    kind: literal('toast'),
    text: pipe(string(), maxLength(MAX_TOAST)),
  }),
  strictObject({ kind: literal('sting'), name: picklist(STINGS) }),
])

/** HA19 (0.117): a quest spawn (`QuestSpawn`); each cue id and each complete flag once. */
const QuestSpawnSchema: GenericSchema<QuestSpawn> = strictObject({
  id: ref,
  quest: ref,
  script: ref,
  channel: whole(ONE, MAX_CUE),
  limit: strictObject({
    phone: whole(NONE, MAX_LIMIT),
    desktop: whole(NONE, MAX_LIMIT),
  }),
  complete: pipe(
    array(
      strictObject({
        flag: ref,
        effects: pipe(array(SpawnEffectSchema), maxLength(MAX_EFFECTS)),
      }),
    ),
    maxLength(MAX_CUE),
    check(
      (rows: QuestSpawn['complete']): boolean =>
        new Set(
          rows.map((row: QuestSpawn['complete'][number]): string => row.flag),
        ).size === rows.length,
      'a quest spawn completes each flag once',
    ),
  ),
  cues: pipe(
    array(
      strictObject({ id: whole(ONE, MAX_NEED), sound: exactOptional(ref) }),
    ),
    maxLength(MAX_CUE),
    check(
      (rows: QuestSpawn['cues']): boolean =>
        new Set(rows.map((row: QuestSpawn['cues'][number]): number => row.id))
          .size === rows.length,
      'a quest spawn names each cue once',
    ),
  ),
})

/** HA19: the table's lists, spread into `quests/quests`; a happening's conditions use `quests.ts`'s condition. */
/** HA19 (0.117): a part's rows. Its row schema reads unknown input; the table names its rows as both. */
const partRows = <Row extends { id: string }>(
  row: GenericSchema<unknown, Row>,
  most: number,
): GenericSchema<Row[]> =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a parsed row is its own input; the part reads unknown
  rowsOf(row as GenericSchema<Row>, most)
function questTableEntries(
  condition: GenericSchema<QuestCondition>,
): QuestTableEntries {
  return {
    events: exactOptional(eventList),
    happenings: exactOptional(rowsOf(happeningOf(condition), MAX_ROWS)),
    boards: exactOptional(rowsOf(BoardSchema, MAX_ROWS)),
    chapters: exactOptional(rowsOf(ChapterSchema, MAX_ROWS)),
    collections: exactOptional(rowsOf(CollectionSchema, MAX_ROWS)),
    guides: exactOptional(rowsOf(guideOf(condition), MAX_ROWS)),
    placeGuides: exactOptional(rowsOf(PlaceGuideSchema, MAX_ROWS)),
    spots: exactOptional(
      pipe(array(QuestSpotSchema), minLength(ONE), maxLength(MAX_SPOTS)),
    ),
    spawns: exactOptional(rowsOf(QuestSpawnSchema, MAX_ROWS)),
    contracts: exactOptional(
      rowsOf(ContractCatalogueSchema as GenericSchema<ContractCatalogue>, ONE),
    ),
    stepRules: exactOptional(partRows(QuestTableStepRulesSchema, ONE)),
    deaths: exactOptional(partRows(QuestTableDeathsSchema, ONE)),
    readings: exactOptional(partRows(QuestTableReadingsSchema, ONE)),
    leads: exactOptional(partRows(QuestTableLeadSchema, ONE)),
    interactions: exactOptional(partRows(QuestTableInteractionsSchema, ONE)),
    servers: exactOptional(partRows(QuestTableServerSchema, ONE)),
    stalls: exactOptional(partRows(QuestTableStallSchema, ONE)),
    serviceActions: exactOptional(partRows(QuestTableServicesSchema, ONE)),
    directors: exactOptional(partRows(QuestTableDirectorSchema, ONE)),
    stories: exactOptional(partRows(QuestTableStorySchema, ONE)),
    pageInteractions: exactOptional(
      partRows(QuestTablePageInteractionsSchema, MAX_PAGES),
    ),
    pages: exactOptional(partRows(QuestTablePageSchema, ONE)),
    interactionSources: exactOptional(
      partRows(QuestTableInteractionSourceSchema, ONE),
    ),
    discoveries: exactOptional(partRows(QuestTableDiscoverySchema, ONE)),
    hintSets: exactOptional(partRows(QuestTableHintsSchema, ONE)),
    chapterViews: exactOptional(partRows(QuestTableChapterViewSchema, ONE)),
    chapterStories: exactOptional(partRows(QuestTableChapterStorySchema, ONE)),
    carriedProps: exactOptional(partRows(QuestTableCarriedSchema, ONE)),
  }
}

/** What the section rules read of a step. */
type TableStep = Readonly<{
  done?: Readonly<QuestCondition>
  fail?: StepFail
  goal?: StepGoal
}>

/** What the section rules read of the rest of `quests/quests`. */
type QuestTableData = Readonly<QuestTable> &
  Readonly<{
    flags: readonly string[]
    quests: readonly Readonly<{
      id: string
      steps: readonly (TableStep & Readonly<{ id: string }>)[]
    }>[]
    triggers: readonly Readonly<{ kind: string; flag: string }>[]
  }>

/** The flags a condition reads. */
function conditionFlags(
  condition: Readonly<QuestCondition> | undefined,
): string[] {
  return [
    ...(condition?.all ?? []),
    ...(condition?.any ?? []),
    ...(condition?.none ?? []),
  ]
}

/** Codex HA19 r2: a step with a goal reads the goal's flag in its `done`, so the count is what finishes it. */
function goalDone(step: TableStep): boolean {
  const { done, goal } = step
  if (goal === undefined) {
    return true
  }
  // Codex HA19 r3: the goal flag is required (in `all`, or the sole `any`), never in `none`
  const required =
    (done?.all ?? []).includes(goal.sets) ||
    (done?.any?.length === ONE && done.any[NONE] === goal.sets)
  return required && !(done?.none ?? []).includes(goal.sets)
}

/** The flags a step's fail and goal read and raise. */
function stepFlags(step: TableStep): string[] {
  const goal = step.goal === undefined ? [] : [step.goal.sets]
  return [
    ...(step.fail?.sets ?? []),
    ...conditionFlags(step.fail?.when),
    ...goal,
  ]
}

/** The flags an outcome sets and clears. */
function outcomeFlags(row: Readonly<Outcome> | undefined): string[] {
  return [...(row?.sets ?? []), ...(row?.clears ?? [])]
}

/** The flags a guide's moments raise. */
function guideSets(guides: readonly Readonly<Guide>[] | undefined): string[] {
  const moments = (guides ?? []).flatMap(
    (row: Readonly<Guide>): (GuideMoment | undefined)[] => [
      row.appear,
      row.done,
    ],
  )
  return moments.flatMap(
    (row: Readonly<GuideMoment> | undefined): string[] => row?.sets ?? [],
  )
}

/** The flags a happening, a collection, a guide and a step's fail name. */
function tableFlags(data: QuestTableData): string[] {
  const happenings = data.happenings ?? []
  const collections = data.collections ?? []
  return [
    ...guideSets(data.guides),
    ...(data.guides ?? []).flatMap((row: Readonly<Guide>): string[] =>
      conditionFlags(row.when),
    ),
    ...happenings
      .flatMap((row: Readonly<Happening>): (Outcome | undefined)[] => [
        row.outcome?.won,
        row.outcome?.lost,
      ])
      .flatMap((row: Readonly<Outcome> | undefined): string[] =>
        outcomeFlags(row),
      ),
    ...happenings.flatMap((row: Readonly<Happening>): string[] =>
      row.active === undefined ? [] : [row.active],
    ),
    ...collections.flatMap((row: Readonly<Collection>): string[] => row.finds),
    ...collections
      .flatMap((row: Readonly<Collection>): CollectionReward[] => row.rewards)
      .flatMap(
        (reward: Readonly<CollectionReward>): string[] => reward.sets ?? [],
      ),
    ...data.quests
      .flatMap(
        (quest: QuestTableData['quests'][number]): readonly TableStep[] =>
          quest.steps,
      )
      .flatMap((step: TableStep): string[] => stepFlags(step)),
    // Codex HA19 r1: a happening's conditions read declared flags too
    ...happenings
      .flatMap((row: Readonly<Happening>): (QuestCondition | undefined)[] => [
        row.when,
        row.won,
        row.lost,
      ])
      .flatMap((condition: Readonly<QuestCondition> | undefined): string[] =>
        conditionFlags(condition),
      ),
  ]
}

/** Whether following `after` from any chapter ever comes back to it. */
function chaptersLoop(chapters: readonly Readonly<Chapter>[]): boolean {
  const after = new Map(
    chapters.map((row: Readonly<Chapter>): [string, string | undefined] => [
      row.id,
      row.after,
    ]),
  )
  return chapters.some((row: Readonly<Chapter>): boolean => {
    const seen = new Set<string>([row.id])
    let next = row.after
    while (next !== undefined) {
      if (seen.has(next)) {
        return true
      }
      seen.add(next)
      next = after.get(next)
    }
    return false
  })
}

/** The messages of the checks that fail. */
function failing(checks: readonly (readonly [boolean, string])[]): string[] {
  return checks
    .filter(([holds]: readonly [boolean, string]): boolean => !holds)
    .map(([, message]: readonly [boolean, string]): string => message)
}

/** HA19 (0.116): spots name each id once; a row and a person name a kind, and only they a prompt; the other roles but
 *  a signal stand once. */
function spotChecks(
  spots: readonly Readonly<QuestSpot>[],
): (readonly [boolean, string])[] {
  const many = (spot: Readonly<QuestSpot>): boolean => MANY_ROLES.has(spot.role)
  const named = (spot: Readonly<QuestSpot>): boolean =>
    spot.role === 'row' || spot.role === 'person'
  const once = spots
    .filter((spot: Readonly<QuestSpot>): boolean => !many(spot))
    .map((spot: Readonly<QuestSpot>): string => spot.role)
  return [
    [
      new Set(spots.map((spot: Readonly<QuestSpot>): string => spot.id))
        .size === spots.length,
      'quest spot ids are unique',
    ],
    [
      spots.every(
        (spot: Readonly<QuestSpot>): boolean =>
          !named(spot) || spot.kind !== undefined,
      ),
      'a quest spot row or person names its kind',
    ],
    [
      spots.every(
        (spot: Readonly<QuestSpot>): boolean =>
          named(spot) || spot.prompt === undefined,
      ),
      'only a quest spot row or person has a prompt',
    ],
    [
      new Set(once).size === once.length,
      'a quest spot role other than a row, person or signal stands once',
    ],
  ]
}

/** HA19 (0.116): every spot stands at a declared point, and a prompt's point has a radius. */
function spotPlaceErrors(
  spots: readonly Readonly<QuestSpot>[],
  points: ReadonlyMap<string, number | undefined> | undefined,
): string[] {
  if (points === undefined) {
    return []
  }
  const named = spots.flatMap((spot: Readonly<QuestSpot>): string[] =>
    spot.prompt === undefined ? [spot.place] : [spot.place, spot.prompt],
  )
  const prompts = spots.flatMap((spot: Readonly<QuestSpot>): string[] => {
    if (spot.role === 'person') {
      return spot.prompt === undefined ? [] : [spot.prompt]
    }
    return PROMPT_ROLES.has(spot.role) ? [spot.place] : []
  })
  return failing([
    [
      named.every((id: string): boolean => points.has(id)),
      'a quest spot stands at a declared world/tags point',
    ],
    [
      prompts.every(
        (id: string): boolean =>
          !points.has(id) || points.get(id) !== undefined,
      ),
      'a quest spot’s prompt point has a radius',
    ],
  ])
}

/** Chapters hold declared quests, each in one chapter, after declared chapters, in an order without a loop. */
function chapterChecks(
  chapters: readonly Readonly<Chapter>[],
  quests: ReadonlySet<string>,
): (readonly [boolean, string])[] {
  const chapterIds = new Set(
    chapters.map((row: Readonly<Chapter>): string => row.id),
  )
  const inChapters = chapters.flatMap(
    (row: Readonly<Chapter>): string[] => row.quests,
  )
  return [
    [
      inChapters.every((id: string): boolean => quests.has(id)),
      'a chapter holds declared quests',
    ],
    [
      new Set(inChapters).size === inChapters.length,
      'a quest in one chapter at most',
    ],
    [
      chapters.every(
        (row: Readonly<Chapter>): boolean =>
          row.after === undefined || chapterIds.has(row.after),
      ),
      'a chapter comes after a declared chapter',
    ],
    [!chaptersLoop(chapters), 'chapters in an order without a loop'],
  ]
}

/** The flags the table's other rows write: triggers, fails, outcomes, collection rewards and guides. */
function writtenFlags(data: QuestTableData): string[] {
  return [
    ...guideSets(data.guides),
    ...data.triggers.map((row: Readonly<{ flag: string }>): string => row.flag),
    ...data.quests
      .flatMap(
        (quest: QuestTableData['quests'][number]): readonly TableStep[] =>
          quest.steps,
      )
      .flatMap((step: TableStep): string[] => step.fail?.sets ?? []),
    ...(data.happenings ?? [])
      .flatMap((row: Readonly<Happening>): (Outcome | undefined)[] => [
        row.outcome?.won,
        row.outcome?.lost,
      ])
      .flatMap((row: Readonly<Outcome> | undefined): string[] =>
        outcomeFlags(row),
      ),
    ...(data.collections ?? [])
      .flatMap((row: Readonly<Collection>): CollectionReward[] => row.rewards)
      .flatMap(
        (reward: Readonly<CollectionReward>): string[] => reward.sets ?? [],
      ),
  ]
}

/** Codex HA19 r3: the flags the platform owns (a goal's count, a happening's `active`) are distinct, and no other row
 *  of the table writes them, so nothing raises a goal early or clears a running happening. */
function ownedFlagsHold(data: QuestTableData): boolean {
  const owned = [
    ...data.quests
      .flatMap(
        (quest: QuestTableData['quests'][number]): readonly TableStep[] =>
          quest.steps,
      )
      .flatMap((step: TableStep): string[] =>
        step.goal === undefined ? [] : [step.goal.sets],
      ),
    ...(data.happenings ?? []).flatMap((row: Readonly<Happening>): string[] =>
      row.active === undefined ? [] : [row.active],
    ),
  ]
  const ownedSet = new Set(owned)
  return (
    ownedSet.size === owned.length &&
    writtenFlags(data).every((flag: string): boolean => !ownedSet.has(flag))
  )
}

/** A guide names a declared quest and one of its steps. */
function guideStep(data: QuestTableData, row: Readonly<Guide>): boolean {
  return data.quests.some(
    (quest: QuestTableData['quests'][number]): boolean =>
      quest.id === row.quest &&
      quest.steps.some(
        (step: QuestTableData['quests'][number]['steps'][number]): boolean =>
          step.id === row.step,
      ),
  )
}

/** HA19's rules inside `quests/quests`: declared flags, offers and chapter quests that exist, ids apart from quests. */
function questTableRules(data: QuestTableData): string[] {
  const flags = new Set(data.flags)
  const quests = new Set(
    data.quests.map((quest: Readonly<{ id: string }>): string => quest.id),
  )
  const happenings = new Set(
    (data.happenings ?? []).map((row: Readonly<Happening>): string => row.id),
  )
  const checks: readonly (readonly [boolean, string])[] = [
    [
      tableFlags(data).every((flag: string): boolean => flags.has(flag)),
      'quest table flags are declared',
    ],
    [
      [...happenings].every((id: string): boolean => !quests.has(id)),
      'a happening id apart from every quest id',
    ],
    [
      (data.boards ?? []).every((row: Readonly<Board>): boolean =>
        row.offers.every(
          (id: string): boolean => quests.has(id) || happenings.has(id),
        ),
      ),
      'a board offers declared quests and happenings',
    ],
    ...chapterChecks(data.chapters ?? [], quests),
    [
      data.quests.every((quest: QuestTableData['quests'][number]): boolean =>
        quest.steps.every((step: TableStep): boolean => goalDone(step)),
      ),
      'a step with a goal is done when its goal flag is raised',
    ],
    [
      ownedFlagsHold(data),
      'goal and active flags are each one row’s own, written by nothing else',
    ],
    [
      (data.guides ?? []).every((row: Readonly<Guide>): boolean =>
        guideStep(data, row),
      ),
      'a guide walks a step of a declared quest',
    ],
    ...spotChecks(data.spots ?? []),
  ]
  return failing(checks)
}

/** What the reference rules read of `quests/quests`: its dialogue, quest events, and each quest's giver and goals. */
type QuestReferenceData = Readonly<{
  dialogue: readonly Readonly<{ id: string }>[]
  events?: readonly string[]
  quests: readonly Readonly<{
    id: string
    giver?: string
    steps: readonly TableStep[]
  }>[]
}>

/** HA19 follow-up: a quest's giver and a talk goal name a declared dialogue, an event goal a declared quest event. */
function questReferenceRules(data: QuestReferenceData): string[] {
  const dialogues = new Set(
    data.dialogue.map((row: Readonly<{ id: string }>): string => row.id),
  )
  const events = new Set(data.events)
  return data.quests.flatMap(
    (quest: QuestReferenceData['quests'][number]): string[] => {
      const goals = quest.steps.flatMap((step: TableStep): StepGoal[] =>
        step.goal === undefined ? [] : [step.goal],
      )
      const unmatched = (
        kind: StepGoal['kind'],
        declared: ReadonlySet<string>,
      ): boolean =>
        goals.some(
          (goal: Readonly<StepGoal>): boolean =>
            goal.kind === kind && !declared.has(goal.match),
        )
      return failing([
        [
          quest.giver === undefined || dialogues.has(quest.giver),
          `quest ${quest.id} giver is a declared dialogue`,
        ],
        [
          !unmatched('talk', dialogues),
          `quest ${quest.id} talk goal names a declared dialogue`,
        ],
        [
          !unmatched('event', events),
          `quest ${quest.id} event goal names a declared quest event`,
        ],
      ])
    },
  )
}

/** Every world condition in `quests/quests`, wherever it stands. */
function worldConditions(value: unknown): QuestWorld[] {
  if (Array.isArray(value)) {
    return value.flatMap((item: unknown): QuestWorld[] => worldConditions(item))
  }
  if (typeof value !== 'object' || value === null) {
    return []
  }
  const own: unknown = Reflect.get(value, 'world')
  const nested = Object.entries(value)
    .filter(([key]: readonly [string, unknown]): boolean => key !== 'world')
    .flatMap(([, item]: readonly [string, unknown]): QuestWorld[] =>
      worldConditions(item),
    )
  return typeof own === 'object' && own !== null ? [own, ...nested] : nested
}

/** What the flag-only check reads of a chapter's step, whatever its condition type. */
type ChapterStep = { fail?: unknown; goal?: unknown }

/** Codex HA19 r2: the legacy chapter reader reads flags only, so a presentation chapter carries no world condition,
 *  step fail or step goal. */
function flagOnly(
  chapter: Readonly<{ steps: readonly Readonly<ChapterStep>[] }>,
): boolean {
  return (
    worldConditions(chapter).length === NONE &&
    chapter.steps.every(
      (row: Readonly<ChapterStep>): boolean =>
        row.fail === undefined && row.goal === undefined,
    )
  )
}

/** What the cross-section rules read of the rest of the file. */
interface QuestTableContext {
  /** Weather channels a condition may read, with their ranges. */
  readonly channels: ReadonlyMap<string, readonly [number, number]>
  /** Whether `world/days` declares a clock (night and phases read it). */
  readonly days: boolean
  /** Whether `world/water` declares a body (tide and depth read it). */
  readonly water: boolean
  /** `world/pages` layer ids, or undefined when this check holds no sections. */
  readonly layers: ReadonlySet<string> | undefined
  /** `player/levels`' top level, when the file declares one. */
  readonly top: number | undefined
  /** Declared `world/tags` tags, or undefined when this check holds no sections. */
  readonly tags: ReadonlySet<string> | undefined
  /** The tags declared `world/tags` volumes carry, or undefined when this check holds no sections. */
  readonly volumeTags: ReadonlySet<string> | undefined
  /** The tags placed points and volumes carry, or undefined when this check holds no sections. */
  readonly placedTags: ReadonlySet<string> | undefined
  /** HA19 (0.116): `world/tags` point ids with their radius, or undefined when this check holds no sections. */
  readonly points?: ReadonlyMap<string, number | undefined> | undefined
  /** `actors/species` ids. */
  readonly species: ReadonlySet<string>
  /** The ids a `collect` goal may count: item rows, catalogue families and kept items. */
  readonly items: ReadonlySet<string>
  /** `targets` interaction ids (an `interact` goal's). */
  readonly interactions: ReadonlySet<string>
  /** Mover ids: a quest event shares the decision `signals` catalogue with the movers' ends. */
  readonly movers: ReadonlySet<string>
  /** HA9: the `world/weather` rows with a climate by id, with the states, cells and strikes a trigger may name. */
  readonly weather: ReadonlyMap<string, WeatherNames>
  /** `ui/compendium` row ids (an achievement's `compendium`). */
  readonly compendiums: ReadonlySet<string>
}

/** Codex HA19 r1: a weather band sits inside its channel's own range. */
function bandInRange(
  band: Readonly<{ min?: number; max?: number }>,
  range: readonly [number, number] | undefined,
): boolean {
  if (range === undefined) {
    return false
  }
  const [low, high] = range
  return [band.min, band.max].every(
    (edge: number | undefined): boolean =>
      edge === undefined || (edge >= low && edge <= high),
  )
}

/** One world condition's cross-section errors. */
function worldErrors(
  world: Readonly<QuestWorld>,
  context: QuestTableContext,
): string[] {
  const { layers, top } = context
  const checks: readonly (readonly [boolean, string])[] = [
    [
      (world.night === undefined && world.phase === undefined) || context.days,
      'a quest condition reads night or phases of a declared day clock',
    ],
    [
      (world.tide === undefined && world.water === undefined) || context.water,
      'a quest condition reads tide or depth of declared water',
    ],
    [
      (world.weather ?? []).every(
        (
          band: Readonly<{ channel: string; min?: number; max?: number }>,
        ): boolean => bandInRange(band, context.channels.get(band.channel)),
      ),
      'a quest condition reads declared weather channels, each band inside its range',
    ],
    [
      layers === undefined ||
        (world.layers ?? []).every((id: string): boolean => layers.has(id)),
      'a quest condition names declared page layers',
    ],
    [
      top === undefined || (world.level?.min ?? ONE) <= top,
      'a quest condition’s level band starts at or below the top level',
    ],
  ]
  return checks
    .filter(([holds]: readonly [boolean, string]): boolean => !holds)
    .map(([, message]: readonly [boolean, string]): string => message)
}

/** The id set a goal kind's `match` resolves in across sections, or undefined when it resolves elsewhere: a kill
 *  counts a declared species, a collect an item, an interact a target. A reach's tag is checked with the places; a
 *  talk's dialogue and an event's quest event resolve inside `quests/quests` (`quests.ts`). */
function matchSet(
  kind: StepGoal['kind'],
  context: QuestTableContext,
): ReadonlySet<string> | undefined {
  const sets: Partial<Record<StepGoal['kind'], ReadonlySet<string>>> = {
    kill: context.species,
    collect: context.items,
    interact: context.interactions,
  }
  return sets[kind]
}

/** Codex HA19 r2: a goal's places are declared tags; a kill counts a declared species, a collect an item, an interact
 *  a target and a reach a placed tag. */
function goalErrors(
  quests: readonly Readonly<{ steps: readonly TableStep[] }>[],
  context: QuestTableContext,
): string[] {
  const { placedTags } = context
  const goals = quests
    .flatMap(
      (
        quest: Readonly<{ steps: readonly TableStep[] }>,
      ): readonly TableStep[] => quest.steps,
    )
    .flatMap((step: TableStep): StepGoal[] =>
      step.goal === undefined ? [] : [step.goal],
    )
  const placed = goals.every(
    (goal: Readonly<StepGoal>): boolean =>
      placedTags === undefined ||
      [
        ...(goal.where ?? []),
        ...(goal.kind === 'reach' ? [goal.match] : []),
      ].every((tag: string): boolean => placedTags.has(tag)),
  )
  const matched = goals.every(
    (goal: Readonly<StepGoal>): boolean =>
      matchSet(goal.kind, context)?.has(goal.match) ?? true,
  )
  return [
    ...(placed ? [] : ['a step goal’s tags are on a placed point or volume']),
    ...(matched
      ? []
      : [
          'a step goal names a declared species, item or interaction target for its kind',
        ]),
  ]
}

/** A quest event shares the decision `signals` catalogue with the movers' ends, so its id is apart from every mover's. */
function eventErrors(
  events: readonly string[],
  movers: ReadonlySet<string>,
): string[] {
  return events.every((id: string): boolean => !movers.has(id))
    ? []
    : ['a quest event id apart from every mover id (one signals catalogue)']
}

/** HA9: a weather trigger names the climate row (the one that raises the weather events) and its own state, cell or
 *  strike. */
function weatherTriggerErrors(
  triggers: readonly Readonly<{ kind: string }>[],
  weather: ReadonlyMap<string, WeatherNames>,
): string[] {
  type Named = {
    kind: string
    weather?: string
    state?: string
    cell?: string
    strike?: string
  }
  const named = (row: Readonly<Named>): boolean => {
    const names = weather.get(row.weather ?? '')
    if (names === undefined) {
      return false
    }
    return row.kind === 'weather'
      ? names.states.has(row.state ?? '') &&
          (row.cell === undefined ||
            names.cells.get(row.cell)?.has(row.state ?? '') === true)
      : names.strikes.has(row.strike ?? '')
  }
  return (triggers as readonly Readonly<Named>[])
    .filter(
      (row: Readonly<Named>): boolean =>
        row.kind === 'weather' || row.kind === 'weather.strike',
    )
    .every((row: Readonly<Named>): boolean => named(row))
    ? []
    : [
        'a weather trigger names a weather row with a climate and its own state, cell or strike',
      ]
}

/** A sense trigger and a guide (HA19 Wave 2) name a declared species; an achievement counts a declared compendium. */
function referenceErrors(
  table: Readonly<{
    triggers?: readonly Readonly<{ kind: string; species?: string }>[]
    guides?: readonly Readonly<Guide>[]
    achievements?: readonly Readonly<{ compendium?: { id: string } }>[]
  }>,
  context: QuestTableContext,
): string[] {
  return failing([
    [
      (table.triggers ?? []).every(
        (row: Readonly<{ kind: string; species?: string }>): boolean =>
          row.species === undefined || context.species.has(row.species),
      ),
      'a sense trigger names a declared species',
    ],
    [
      (table.guides ?? []).every((row: Readonly<Guide>): boolean =>
        context.species.has(row.species),
      ),
      'a guide is a declared species',
    ],
    [
      (table.achievements ?? []).every(
        (row: Readonly<{ compendium?: { id: string } }>): boolean =>
          row.compendium === undefined ||
          context.compendiums.has(row.compendium.id),
      ),
      'an achievement counts a declared compendium',
    ],
  ])
}

/** HA19's cross-section rules: world conditions read what the file declares; happenings stand on declared tags and
 *  layers; a sense trigger names a declared species. */
function questTableShardRules(
  data: unknown,
  context: QuestTableContext,
): string[] {
  const { tags, layers, volumeTags } = context
  const table = (
    typeof data === 'object' && data !== null ? data : {}
  ) as QuestTable & {
    triggers?: readonly Readonly<{ kind: string; species?: string }>[]
    quests?: readonly Readonly<{ steps: readonly TableStep[] }>[]
    achievements?: readonly Readonly<{ compendium?: { id: string } }>[]
  }
  const happeningTags = (table.happenings ?? []).flatMap(
    (row: Readonly<Happening>): string[] => row.tags ?? [],
  )
  const happeningLayers = (table.happenings ?? []).flatMap(
    (row: Readonly<Happening>): string[] => row.scope?.layers ?? [],
  )
  const errors = [
    // A guide's night is its player's page's sky (its `when` reads no other world part), so it needs no day clock
    ...worldConditions({ ...table, guides: undefined }).flatMap(
      (world: QuestWorld): string[] => worldErrors(world, context),
    ),
    ...(tags === undefined ||
    happeningTags.every((tag: string): boolean => tags.has(tag))
      ? []
      : ['a happening stands on declared tags']),
    // Codex HA19 r2: a happening's tags mark a declared volume, not only a point
    ...(volumeTags === undefined ||
    (table.happenings ?? []).every(
      (row: Readonly<Happening>): boolean =>
        row.tags === undefined ||
        row.tags.some((tag: string): boolean => volumeTags.has(tag)),
    )
      ? []
      : ['a happening stands on tags a declared volume carries']),
    ...(layers === undefined ||
    happeningLayers.every((id: string): boolean => layers.has(id))
      ? []
      : ['a happening scope names declared page layers']),
    ...goalErrors(table.quests ?? [], context),
    ...eventErrors(table.events ?? [], context.movers),
    ...referenceErrors(table, context),
    ...spotPlaceErrors(table.spots ?? [], context.points),
    ...weatherTriggerErrors(table.triggers ?? [], context.weather),
  ]
  return [...new Set(errors)]
}

export {
  BOARD_KEYS,
  QUEST_CONDITION_ENTRIES,
  SENSES,
  conditionReads,
  flagOnly,
  questReferenceRules,
  questTableEntries,
  questTableRules,
  questTableShardRules,
  GOAL_KINDS,
  StepGoalSchema,
  stepFailOf,
  worldConditions,
}
export type {
  Board,
  Chapter,
  Collection,
  Guide,
  GuideMoment,
  Happening,
  QuestCondition,
  QuestSpawn,
  QuestSpot,
  QuestTable,
  QuestTableContext,
  QuestWorld,
  SenseTrigger,
  StepFail,
  StepGoal,
  StrikeTrigger,
  WeatherNames,
  WeatherTrigger,
}
