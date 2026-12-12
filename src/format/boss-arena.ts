// oxlint-disable typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, typescript/consistent-type-definitions, eslint/max-lines -- valibot check callbacks take its mutable output rows and nothing here writes them; the fight's rows, schemas and rules read as one
/**
 * HOST-AUDIT HA18 (G10): boss, arena, tells. Every fight is a `combat/encounters` row (J420 (1)); these are the fields
 * it gains so no boss needs a host, a page kind or a file of its own:
 *
 * - **arena kinds** (`arena.kind`): a `volume` (the sphere at `at`, or a declared `world/tags` volume), an `interior`
 *   (a `world/pages` interior or cave page), a `mover` (the arena rides a native `world/movers` row; `at` is in its
 *   frame) or a `route` (the arena's centre travels declared `world/tags` points). `reset` is the leash: `left` resets the fight
 *   when every contender has left the arena, `drawn` when the boss is drawn out past `leash` metres (its radius when
 *   none). HOST-AUDIT Wave 3 deleted the old `bounds` it replaced (`room` was `left`, `open` was `drawn`).
 * - **resume** after a wipe: `full` (the boss returns whole), `phase` (back to the threshold of the phase it reached)
 *   or `keep` (its wounds and phase held for `keep` seconds, then whole).
 * - **persist**: what the world's save keeps of the fight between restarts, its `wounds` (with its phase) and its
 *   `place`. It is the encounter's, shared by every player, never one player's save.
 * - **grace**: seconds after the fight starts in which the boss takes no damage (an intro).
 * - **windup**: this fight's least wind-up for its strikes, at or above the population's (HD40): a floor per tier.
 * - **hazards**: a disc, a ring or a tag volume in the arena that strikes with a declared strike every so often; a
 *   phase switches hazards on and they last to the fight's end (or `lasts` seconds). Contact stays native. A
 *   `drive: 'brain'` hazard (0.113) is a disc or ring the encounter's in-step brain moves and grows each step
 *   (encounter-brain.ts), with a ring's band, a jump clearance, a push, and once, every or chance contact.
 * - **phases** name the strikes the boss uses from then on (`moves`) and the hazards they start.
 * - **modifiers**: rules a fight can carry (more health, more damage, faster), `pick` of them chosen per `key`: the
 *   platform's `daily` or `weekly` reset key, or each `run`. A modifier never shortens a wind-up.
 * - **scripted**: the fight waits dormant until its own decision row (bound to the encounter, naming its actor)
 *   begins it, never on a player entering the arena or striking. A timed fight (a raid at night, a storm's rider)
 *   keeps its clock in that row's WASM. The engine's begin verb is HA18's E step.
 * - **flags**: the world flags the fight reads and writes. `wake`: the fight waits dormant (a spawned boss out of the
 *   world) until the flag holds, then arms on that step, so the usual start (a player in the arena, or its row's begin)
 *   follows; `won`: raised as the fight is won, cleared once its body stands again. They replace a chapter wake row's
 *   wake cue and death flag.
 *
 * What the fight does with the world (a ward while the tide is in, a cloak out of the light, a forced storm) is the
 * zone's WASM on the encounter's decision row, which reads `worldLight`, `waterLevel`, `weatherShare` and `night`
 * (`script-abi-ids.ts`). Poise, openings, dodge windows and finishers are the strike and species `rules` HA14 reserved
 * (HD34). Plain data and checks.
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
  strictObject,
  string,
  tuple,
} from 'valibot'

import { brainProgramErrors, brainStrikeErrors } from './encounter-brain.ts'

import type { Brain, BrainProgram } from './encounter-brain.ts'
import type { ExactOptionalSchema, GenericSchema } from 'valibot'

const ARENA_KINDS = ['volume', 'interior', 'mover', 'route'] as const
const ARENA_RESETS = ['left', 'drawn'] as const
const RESUME_MODES = ['full', 'phase', 'keep'] as const
const PERSISTED = ['wounds', 'place'] as const
const HAZARD_SHAPES = ['disc', 'ring', 'volume'] as const
const MODIFIER_KEYS = ['daily', 'weekly', 'run'] as const
/** The page kinds an interior arena may stand in. */
const INTERIOR_PAGES: ReadonlySet<string> = new Set(['interior', 'cave'])

type ArenaKind = (typeof ARENA_KINDS)[number]
type Point = [number, number, number]
type ArenaRoute = { points: string[]; speed: number; loop?: boolean }
/** HA18: what an arena gains beside its `at`, `radius` and `bounds`. */
type ArenaPlace = {
  kind?: ArenaKind
  tags?: string[]
  page?: string
  mover?: string
  route?: ArenaRoute
  reset?: (typeof ARENA_RESETS)[number]
  leash?: number
}
type Resume = { mode: (typeof RESUME_MODES)[number]; keep?: number }
/** HA18 (0.113): a driven hazard's push away from its centre on contact. */
type HazardPush = { speed: number; seconds: number }
type Hazard = {
  id: string
  shape: (typeof HAZARD_SHAPES)[number]
  at?: Point
  radius?: number
  inner?: number
  tags?: string[]
  strike: string
  every?: number
  lasts?: number
  drive?: 'brain'
  band?: number
  jump?: number
  push?: HazardPush
  once?: true
  chance?: number
  damage?: number
}
type Modifier = {
  id: string
  label: string
  hp?: number
  damage?: number
  speed?: number
  windup?: number
}
type Modifiers = {
  rows: Modifier[]
  pick: number
  key: (typeof MODIFIER_KEYS)[number]
}
/** HA18: an encounter's own world flags: the one that wakes it and the one its win raises. */
type EncounterFlags = { wake?: string; won?: string }
/** HA18: what an encounter row gains. */
type EncounterFight = {
  scripted?: true
  flags?: EncounterFlags
  resume?: Resume
  persist?: (typeof PERSISTED)[number][]
  grace?: number
  windup?: number
  hazards?: Hazard[]
  modifiers?: Modifiers
}
/** HA18: what a phase gains. */
type PhaseFight = { moves?: string[]; hazards?: string[] }

type Optional<Value> = ExactOptionalSchema<GenericSchema<Value>, undefined>
type ArenaPlaceEntries = {
  readonly [Key in keyof ArenaPlace]-?: Optional<NonNullable<ArenaPlace[Key]>>
}
type EncounterFightEntries = {
  readonly [Key in keyof EncounterFight]-?: Optional<
    NonNullable<EncounterFight[Key]>
  >
}
type PhaseFightEntries = {
  readonly [Key in keyof PhaseFight]-?: Optional<NonNullable<PhaseFight[Key]>>
}

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_LABEL = 128
const MAX_LIST = 32
const MAX_TAGS = 16
const MAX_POINTS = 64
const MIN_POINTS = 2
const CELL_HALF = 250
const MAX_RANGE = 500
const MAX_SPEED = 40
const MIN_SPEED = 0.1
const MAX_KEEP = 3600
const MAX_GRACE = 60
const MAX_WINDUP = 10
const MAX_EVERY = 600
const MAX_HAZARDS = 16
const MAX_MODIFIERS = 32
const MIN_SCALE = 0.1
const MAX_SCALE = 10
const MAX_JUMP = 20
const MIN_CHANCE = 0.01
const MAX_CHANCE = 120
const MAX_DAMAGE = 100_000

const between = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), finite(), minValue(least), maxValue(most))
const ref = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const label = pipe(string(), minLength(ONE), maxLength(MAX_LABEL))
const coord = between(-CELL_HALF, CELL_HALF)
const point: GenericSchema<Point> = tuple([coord, coord, coord])
const seconds = (most: number): GenericSchema<number> => between(NONE, most)
const scale = between(MIN_SCALE, MAX_SCALE)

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

// Codex HA18 r1: a route names declared `world/tags` points, so the path has one home
const RouteSchema: GenericSchema<ArenaRoute> = strictObject({
  points: pipe(array(ref), minLength(MIN_POINTS), maxLength(MAX_POINTS)),
  speed: between(MIN_SPEED, MAX_SPEED),
  loop: exactOptional(boolean()),
})

/** HA18: the arena fields, spread into the encounter's `arena`. */
const ARENA_PLACE_ENTRIES: ArenaPlaceEntries = {
  kind: exactOptional(picklist(ARENA_KINDS)),
  tags: exactOptional(idList(MAX_TAGS)),
  page: exactOptional(ref),
  mover: exactOptional(ref),
  route: exactOptional(RouteSchema),
  reset: exactOptional(picklist(ARENA_RESETS)),
  leash: exactOptional(between(ONE, MAX_RANGE)),
}

const ResumeSchema: GenericSchema<Resume> = pipe(
  strictObject({
    mode: picklist(RESUME_MODES),
    keep: exactOptional(between(ONE, MAX_KEEP)),
  }),
  check(
    (row: Resume): boolean =>
      (row.mode === 'keep') === (row.keep !== undefined),
    'a keep resume says how long, and only it',
  ),
)

const PersistSchema: GenericSchema<(typeof PERSISTED)[number][]> = pipe(
  array(picklist(PERSISTED)),
  minLength(ONE),
  maxLength(PERSISTED.length),
  check(
    (kept: (typeof PERSISTED)[number][]): boolean =>
      new Set(kept).size === kept.length,
    'each kept part once',
  ),
)

/** The fields only a driven hazard takes. */
const DRIVEN_ONLY = [
  'band',
  'jump',
  'push',
  'once',
  'chance',
  'damage',
] as const

/**
 * HA18 (0.113): a driven hazard is a disc or a ring the brain places each step, so it has no `at`, `radius`, `inner`,
 * `tags` or `lasts`; it names the `damage` its contact deals; a ring has its contact `band`; it touches by exactly one rule: `every` (a cooldown), `once` (once
 * per arming) or `chance` (per second).
 */
function drivenHazardHolds(row: Hazard): boolean {
  const rules = [row.every, row.once, row.chance].filter(
    (rule: number | true | undefined): boolean => rule !== undefined,
  )
  return (
    row.shape !== 'volume' &&
    row.at === undefined &&
    row.radius === undefined &&
    row.inner === undefined &&
    row.tags === undefined &&
    row.lasts === undefined &&
    (row.band !== undefined) === (row.shape === 'ring') &&
    row.damage !== undefined &&
    rules.length === ONE
  )
}

/** The fields each hazard shape takes: a disc its radius, a ring its radius and inner edge, a volume its tags. */
function hazardShapeHolds(row: Hazard): boolean {
  if (row.drive === 'brain') {
    return drivenHazardHolds(row)
  }
  if (
    row.every === undefined ||
    DRIVEN_ONLY.some(
      (field: (typeof DRIVEN_ONLY)[number]): boolean =>
        row[field] !== undefined,
    )
  ) {
    return false
  }
  if (row.shape === 'volume') {
    return (
      row.tags !== undefined &&
      row.at === undefined &&
      row.radius === undefined &&
      row.inner === undefined
    )
  }
  const ring = row.shape === 'ring'
  return (
    row.tags === undefined &&
    row.radius !== undefined &&
    (row.inner !== undefined) === ring &&
    (row.inner ?? NONE) < row.radius
  )
}

const HazardSchema: GenericSchema<Hazard> = pipe(
  strictObject({
    id: ref,
    shape: picklist(HAZARD_SHAPES),
    at: exactOptional(point),
    radius: exactOptional(between(MIN_SCALE, MAX_RANGE)),
    inner: exactOptional(between(NONE, MAX_RANGE)),
    tags: exactOptional(idList(MAX_TAGS)),
    strike: ref,
    // HA18 (0.113): optional for a driven hazard, which may touch `once` or by `chance` instead
    every: exactOptional(between(MIN_SCALE, MAX_EVERY)),
    lasts: exactOptional(between(MIN_SCALE, MAX_KEEP)),
    drive: exactOptional(literal('brain')),
    band: exactOptional(between(MIN_SCALE, MAX_RANGE)),
    jump: exactOptional(between(NONE, MAX_JUMP)),
    push: exactOptional(
      strictObject({
        speed: between(NONE, MAX_SPEED),
        seconds: between(NONE, MAX_SCALE),
      }),
    ),
    once: exactOptional(literal(true)),
    chance: exactOptional(between(MIN_CHANCE, MAX_CHANCE)),
    damage: exactOptional(between(NONE, MAX_DAMAGE)),
  }),
  check(
    hazardShapeHolds,
    'a hazard has its shape’s fields and no others (a ring’s inner edge inside its radius; a driven hazard is a disc or a ring the brain places, touching by one rule: every, once or chance)',
  ),
)

const HazardsSchema: GenericSchema<Hazard[]> = pipe(
  array(HazardSchema),
  minLength(ONE),
  maxLength(MAX_HAZARDS),
  check(
    (rows: Hazard[]): boolean =>
      new Set(rows.map((row: Hazard): string => row.id)).size === rows.length,
    'each hazard id once',
  ),
)

const ModifierSchema: GenericSchema<Modifier> = pipe(
  strictObject({
    id: ref,
    label,
    hp: exactOptional(scale),
    damage: exactOptional(scale),
    speed: exactOptional(scale),
    // HD40: a modifier may lengthen wind-ups, never shorten them
    windup: exactOptional(between(ONE, MAX_SCALE)),
  }),
  check(
    (row: Modifier): boolean =>
      row.hp !== undefined ||
      row.damage !== undefined ||
      row.speed !== undefined ||
      row.windup !== undefined,
    'a modifier changes something',
  ),
)

const ModifiersSchema: GenericSchema<Modifiers> = pipe(
  strictObject({
    rows: pipe(array(ModifierSchema), minLength(ONE), maxLength(MAX_MODIFIERS)),
    pick: pipe(number(), integer(), minValue(ONE), maxValue(MAX_MODIFIERS)),
    key: picklist(MODIFIER_KEYS),
  }),
  check(
    (row: Modifiers): boolean =>
      new Set(row.rows.map((entry: Modifier): string => entry.id)).size ===
      row.rows.length,
    'each modifier id once',
  ),
  check(
    (row: Modifiers): boolean => row.pick <= row.rows.length,
    'pick no more modifiers than there are',
  ),
)

/** HA18: a fight's own flags, at least one, never the same flag for both. */
const FlagsSchema: GenericSchema<EncounterFlags> = pipe(
  strictObject({ wake: exactOptional(ref), won: exactOptional(ref) }),
  check(
    (row: Readonly<EncounterFlags>): boolean =>
      (row.wake !== undefined || row.won !== undefined) && row.wake !== row.won,
    'an encounter names a wake flag, a won flag or both, and not one flag for both',
  ),
)

/** HA18: the fight fields, spread into an encounter row. */
const ENCOUNTER_FIGHT_ENTRIES: EncounterFightEntries = {
  scripted: exactOptional(literal(true)),
  flags: exactOptional(FlagsSchema),
  resume: exactOptional(ResumeSchema),
  persist: exactOptional(PersistSchema),
  grace: exactOptional(seconds(MAX_GRACE)),
  windup: exactOptional(between(MIN_SCALE, MAX_WINDUP)),
  hazards: exactOptional(HazardsSchema),
  modifiers: exactOptional(ModifiersSchema),
}

/** HA18: the phase fields, spread into a phase. */
const PHASE_FIGHT_ENTRIES: PhaseFightEntries = {
  moves: exactOptional(idList(MAX_LIST)),
  hazards: exactOptional(idList(MAX_HAZARDS)),
}

/** The arena's own field for each kind, which no other kind may carry. */
const KIND_FIELD: Readonly<
  Record<Exclude<ArenaKind, 'volume'>, 'page' | 'mover' | 'route'>
> = {
  interior: 'page',
  mover: 'mover',
  route: 'route',
}

/** Whether an arena carries exactly its kind's field, tags only as a volume and a leash only when it is drawn. */
function arenaPlaceHolds(arena: ArenaPlace & { radius: number }): boolean {
  const kind = arena.kind ?? 'volume'
  const own = kind === 'volume' ? undefined : KIND_FIELD[kind]
  const fieldsHold = (['page', 'mover', 'route'] as const).every(
    (field: 'page' | 'mover' | 'route'): boolean =>
      (arena[field] !== undefined) === (field === own),
  )
  const tagsHold = arena.tags === undefined || kind === 'volume'
  const leashHolds =
    arena.leash === undefined ||
    (arena.reset === 'drawn' && arena.leash >= arena.radius)
  return fieldsHold && tagsHold && leashHolds
}

/** Whether an encounter's arena holds together (`arenaPlaceHolds`). */
function encounterArenaHolds(
  row: Readonly<{
    arena: ArenaPlace & { radius: number }
  }>,
): boolean {
  return arenaPlaceHolds(row.arena)
}

/**
 * Whether each phase starts only the encounter's own hazards; HA18 (0.113): never a driven one (its brain places it),
 * and a driven hazard only on an encounter with a brain.
 */
function encounterFightHolds(
  row: Readonly<EncounterFight> &
    Readonly<{ phases: readonly Readonly<PhaseFight>[]; brain?: object }>,
): boolean {
  const all = row.hazards ?? []
  const clocked = new Set(
    all
      .filter((hazard: Readonly<Hazard>): boolean => hazard.drive === undefined)
      .map((hazard: Readonly<Hazard>): string => hazard.id),
  )
  const drivenHold =
    row.brain !== undefined ||
    all.every((hazard: Readonly<Hazard>): boolean => hazard.drive === undefined)
  return (
    drivenHold &&
    row.phases.every((phase: Readonly<PhaseFight>): boolean =>
      (phase.hazards ?? []).every((id: string): boolean => clocked.has(id)),
    )
  )
}

/** What the cross-section rules read of the rest of the file. */
interface EncounterFightContext {
  /** `combat/strikes` and `actors/strikes` ids. */
  readonly strikes: ReadonlySet<string>
  /** Native `world/movers` ids. */
  readonly movers: ReadonlySet<string>
  /** `world/tags` point ids, or undefined when this check holds no sections. */
  readonly points: ReadonlySet<string> | undefined
  /** The tags declared `world/tags` volumes carry, or undefined when this check holds no sections. */
  readonly volumeTags: ReadonlySet<string> | undefined
  /** `world/pages` page ids to their kind, or undefined when this check holds no sections. */
  readonly pages: ReadonlyMap<string, string> | undefined
  /** Declared `world/tags` tags, or undefined when this check holds no sections. */
  readonly tags: ReadonlySet<string> | undefined
  /** The population's least wind-up (HD40), when it declares one. */
  readonly windup: number | undefined
  /** The actor ids the `sim/scripts` decision rows bound to each encounter name, or undefined when the section is
   *  not in hand. */
  readonly bound: ReadonlyMap<string, ReadonlySet<string>> | undefined
  /** HA18 (0.113): `actors/return-scripts` rows by id, the programs a brain names; absent when not in hand. */
  readonly programs?: ReadonlyMap<string, BrainProgram> | undefined
}

type FightRow = Readonly<{
  id: string
  entity: string
  arena: Readonly<ArenaPlace>
  phases: readonly Readonly<PhaseFight>[]
}> &
  Readonly<EncounterFight> &
  Readonly<{ brain?: Readonly<Brain> }>

/** The undeclared names among `names`, as errors; none when the set is unknown (no sections). */
function undeclared(
  where: string,
  names: readonly string[],
  declared: ReadonlySet<string> | undefined,
): string[] {
  if (declared === undefined) {
    return []
  }
  return names
    .filter((name: string): boolean => !declared.has(name))
    .map((name: string): string => `${where} ${name}`)
}

/** A fight's least wind-up stands at or above the population's (HD40). */
function windupErrors(row: FightRow, context: EncounterFightContext): string[] {
  return row.windup !== undefined &&
    context.windup !== undefined &&
    row.windup < context.windup
    ? [
        `encounter ${row.id} windup at or above the population's least wind-up (HD40)`,
      ]
    : []
}

/** Codex HA18 r1: a volume selector's tags match a declared volume, or it can never apply. */
function volumeErrors(
  where: string,
  tags: readonly string[] | undefined,
  volumeTags: ReadonlySet<string> | undefined,
): string[] {
  return tags === undefined ||
    volumeTags === undefined ||
    tags.some((tag: string): boolean => volumeTags.has(tag))
    ? []
    : [`${where}: no world/tags volume carries its tags`]
}

/** Where an encounter stands: its volume tags, its interior page and its route's points. */
function placeErrors(row: FightRow, context: EncounterFightContext): string[] {
  const where = `encounter ${row.id}`
  const { page, route } = row.arena
  const pageHolds =
    page === undefined ||
    context.pages === undefined ||
    INTERIOR_PAGES.has(context.pages.get(page) ?? '')
  return [
    ...(pageHolds
      ? []
      : [`${where} arena page ${page} is a declared interior or cave page`]),
    ...volumeErrors(`${where} arena`, row.arena.tags, context.volumeTags),
    ...(row.hazards ?? []).flatMap((hazard: Readonly<Hazard>): string[] =>
      volumeErrors(
        `${where} hazard ${hazard.id}`,
        hazard.tags,
        context.volumeTags,
      ),
    ),
    ...undeclared(`${where} route point`, route?.points ?? [], context.points),
  ]
}

/** One encounter's cross-section errors. */
function fightErrors(row: FightRow, context: EncounterFightContext): string[] {
  const where = `encounter ${row.id}`
  const errors = [
    ...undeclared(`${where} arena tag`, row.arena.tags ?? [], context.tags),
    ...undeclared(
      `${where} arena mover`,
      row.arena.mover === undefined ? [] : [row.arena.mover],
      context.movers,
    ),
    ...undeclared(
      `${where} hazard strike`,
      (row.hazards ?? []).map(
        (hazard: Readonly<Hazard>): string => hazard.strike,
      ),
      context.strikes,
    ),
    ...undeclared(
      `${where} hazard tag`,
      (row.hazards ?? []).flatMap(
        (hazard: Readonly<Hazard>): string[] => hazard.tags ?? [],
      ),
      context.tags,
    ),
    ...undeclared(
      `${where} phase move`,
      row.phases.flatMap(
        (phase: Readonly<PhaseFight>): string[] => phase.moves ?? [],
      ),
      context.strikes,
    ),
  ]
  // Codex r1: the bound row owns the encounter's body, as the engine's decision setup requires
  const unbound =
    row.scripted === true &&
    context.bound !== undefined &&
    context.bound.get(row.id)?.has(row.entity) !== true
  return [
    ...errors,
    ...placeErrors(row, context),
    ...windupErrors(row, context),
    ...brainStrikeErrors(where, row.brain, context.strikes),
    ...brainProgramErrors(where, row.brain, context.programs),
    ...(unbound
      ? [
          `${where} is scripted: a sim/scripts decision row binds it and names its actor`,
        ]
      : []),
  ]
}

/** HA18's cross-section rules over every encounter. */
function encounterFightRules(
  rows: readonly FightRow[],
  context: EncounterFightContext,
): string[] {
  return [
    ...new Set(
      rows.flatMap((row: FightRow): string[] => fightErrors(row, context)),
    ),
  ]
}

export {
  ARENA_KINDS,
  ARENA_PLACE_ENTRIES,
  ARENA_RESETS,
  ENCOUNTER_FIGHT_ENTRIES,
  HAZARD_SHAPES,
  MODIFIER_KEYS,
  PERSISTED,
  PHASE_FIGHT_ENTRIES,
  RESUME_MODES,
  arenaPlaceHolds,
  encounterArenaHolds,
  encounterFightHolds,
  encounterFightRules,
}
export type {
  ArenaPlace,
  EncounterFight,
  EncounterFlags,
  EncounterFightContext,
  Hazard,
  HazardPush,
  Modifier,
  Modifiers,
  PhaseFight,
  Resume,
}
