// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, typescript/consistent-type-definitions, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; the population's parts read as one; part entries are type aliases (valibot entries need an index signature); a valibot schema nests its pipes
/**
 * HOST-AUDIT HA15 (G8): creatures and spawns. `actors/creatures` already holds the J367 creature rows (brains, groups,
 * spawn rows standing one body each). G8 adds what nine clean rooms built round them, as generic rows any zone writes:
 *
 * - **camps** (`camps`): a spawn area standing a seeded number of one species' bodies: a disc, a ring or a declared
 *   `world/tags` volume, optionally riding a mover; its variants, a rare roll, a level band, a group brain, when it
 *   lives, how it comes back and how far it chases. A one-zone roster or wildlife file (packs, herds, flocks, fauna
 *   rings) is camps.
 * - **conditions** (`when`, on camps and spawn rows): past a quest stage, the one world-phase read (`night`, or a list
 *   of day `phase`s; `world/days`), weather channel bands (the built-in five or a declared climate channel;
 *   `world/weather`), water depth at the body's point (G4's depth query; `world/water`), indoors (G1's roof cover),
 *   a height band, and quest flags set or clear.
 * - **the population** (`population`): its seed (each camp's layout is drawn from it and the camp id unless the camp
 *   names its own), the most bodies alive at once (`slots`), the default leash and the two rules every room built:
 *   - the **attack budget**: at most so many foes attack one target at once, fewer at low levels (`bands`, read
 *     against the player's level), over the attack kinds it counts (a boss's adds and casters too), a token held from
 *     the wind-up to the last beat; the rest circle on a ring and a pack rouses at most so many at once.
 *   - a **minimum wind-up** (HD40): no creature strike winds up faster than this on the server, whoever watches. It
 *     replaces wind-ups timed off one viewer's screen.
 * - **leash** (on the population, camps and spawn rows): how far a body chases from home, a stretch after it is hit,
 *   a give-up after no progress, and what it does when the leash breaks: walk home and mend, stand on guard (taking
 *   less damage), or reset.
 * - **moves**: the movement modes a camp's bodies use. Burrow (moving under rock or sand: no separation, no hits while
 *   under) and breach (rising out of ground or water to strike) are creature modes of G15's family; the motion is
 *   native, never shard WASM.
 *
 * The engine stands camps where it stands spawn rows, and keeps its one-zone population files as a fallback until a
 * shard declares camps. Metres, seconds, radians. Plain data and checks, no three.js.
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
  nullable,
  number,
  picklist,
  pipe,
  regex,
  strictObject,
  strictTuple,
  string,
  union,
  variant,
} from 'valibot'

import { CAMP_PART_ENTRIES, SHELTER_PART_ENTRIES } from './camp-parts.ts'
import { PlaceTagListSchema } from './place-tags.ts'

import type {
  CampKeepAway,
  CampPoint,
  CampScale,
  ShelterModels,
} from './camp-parts.ts'
import type { CreatureRank } from './creature-ranks.ts'
import type { ExactOptionalSchema, GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_CAMPS = 1024
const MAX_CAMP_COUNT = 256
const MAX_VARIANTS = 32
const MAX_RARE = 8
const MAX_LEVEL = 100
const MAX_ATTACKERS = 16
const MAX_BANDS = 16
const MAX_ROUSE = 64
const MAX_RING = 50
const MAX_LEASH = 500
const MAX_STRETCH = 4
const MAX_STRETCH_ADD = 100
const MAX_SECONDS = 3600
const MAX_SHORT_SECONDS = 60
const MAX_WINDUP = 3
const MAX_SLOTS = 10_000
const MAX_STAGE = 255
const MAX_CONDITIONS = 8
const MAX_FLAGS = 16
const MAX_DEPTH = 500
const MAX_HEIGHT = 2000
const MAX_AWAY = 250
/** A return's longest fade, as a spawn row's `respawnWhen.fade` (creatures.ts). */
const MAX_RESPAWN_FADE = 60
const MAX_SEED = 4_294_967_295
const MAX_CHANNEL = 100_000
/** Coordinates in the cell's frame (the 500 m cube), or a mover's when the camp rides one. */
const MAX_COORD = 250
const ID = /^[a-z][a-z0-9.:-]*$/u
/** A species id may carry capitals (OF11a). */
const SPECIES_ID = /^[a-z][a-zA-Z0-9.:-]*$/u
/** The day phases the one world-phase read names (`world/days`, HA6). */
const DAY_PHASES = ['dawn', 'day', 'golden', 'dusk', 'night'] as const
/** The attack kinds a budget may count: a strike in reach, a shot or throw, a cast, a boss's adds, a boss itself. */
const ATTACK_KINDS = ['melee', 'ranged', 'cast', 'adds', 'boss'] as const
/** The movement modes a creature may use (G15's family, the creature half). */
const CREATURE_MOVES = ['walk', 'fly', 'swim', 'burrow', 'breach'] as const
/** HOST-AUDIT Wave 2: the streams a camp's bodies may draw from (`Camp.stream`). */
const CAMP_STREAMS = ['shared', 'own'] as const

type DayPhase = (typeof DAY_PHASES)[number]
type AttackKind = (typeof ATTACK_KINDS)[number]
type CreatureMove = (typeof CREATURE_MOVES)[number]
type Band = { min?: number; max?: number }

/** A weather channel band: the built-in five or a declared climate channel, between `min` and `max` (0 to 1). */
type WeatherBand = { channel: string } & Band
/** What a spawn row or camp's `when` reads past a quest stage and a wave (HA15). */
type SpawnConditionParts = {
  night?: boolean
  phase?: DayPhase[]
  weather?: WeatherBand[]
  water?: Band
  indoor?: boolean
  height?: Band
  flags?: { set?: string[]; clear?: string[] }
}
type CampCondition = SpawnConditionParts & {
  quest?: { id: string; stage: number }
}
type Leash = {
  radius: number
  mode: 'return' | 'guard' | 'reset'
  stretch?: { scale: number; add: number; seconds: number }
  stall?: number
  guard?: { damageTaken: number }
  mend?: number
}
type AttackBudget = {
  attackers: number
  bands?: { below: number; attackers: number }[]
  counts?: AttackKind[]
  kinds?: { kind: AttackKind; attackers: number }[]
  ring?: { inner: number; outer: number }
  rouse?: number
}
type Population = {
  seed?: number
  slots?: number
  budget?: AttackBudget
  windup: { min: number }
  leash?: Leash
}
type CampArea =
  | { kind: 'disc'; at: [number, number]; radius: number }
  | { kind: 'ring'; at: [number, number]; inner: number; outer: number }
  | { kind: 'volume'; volume: string }
type CampRespawn = {
  after: number
  scope: 'body' | 'camp'
  spread?: number
  away?: number
  unseen?: true
  /** HOST-AUDIT HA15: seconds the fallen body fades once the return's conditions hold, before the new one stands (a
   *  spawn row's `respawnWhen.fade`, 0 to 60). */
  fade?: number
}
type Camp = {
  id: string
  species: string
  variants?: string[]
  rare?: { variant: string; chance: number }[]
  count: { min: number; max: number }
  area: CampArea
  elevation?: number
  mover?: string
  level?: [number, number]
  group?: 'pack' | 'herd' | 'flock'
  shelter?: {
    weather: WeatherBand[]
    tags: string[]
    reach: number
    back?: number
    models?: ShelterModels
    spread?: number
  }
  brain: string | null
  strike: string | null
  when?: CampCondition
  respawn?: CampRespawn
  leash?: Leash
  seed?: number
  moves?: CreatureMove[]
  tags?: string[]
  rank?: CreatureRank
  scale?: CampScale
  points?: CampPoint[]
  keepAway?: CampKeepAway
  /** HOST-AUDIT Wave 2: the spawn row this camp's bodies are created right after. Absent, they come before every
   *  row (the order since 0.100). A port keeps its old creation order: Driftwood's camps stood after its Captain,
   *  Pine's before its rows. */
  standsAfter?: string
  /** HOST-AUDIT Wave 2: the random stream the camp's bodies' brains draw from. Absent or `shared`, the world's one ai
   *  stream, as before. `own`, a stream of the camp's own, seeded from the world's seed and the camp's id, so its brains'
   *  draws never advance the shared ai stream. */
  stream?: 'shared' | 'own'
}

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}

function whole(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), integer(), minValue(least), maxValue(most))
}

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}

/** A band with its ends in order. */
function bandOf(least: number, most: number): GenericSchema<Band, Band> {
  return pipe(
    strictObject({
      min: exactOptional(bounded(least, most)),
      max: exactOptional(bounded(least, most)),
    }),
    check(
      (band: Band): boolean => (band.min ?? least) <= (band.max ?? most),
      'a band with min at or below max',
    ),
    check(
      (band: Band): boolean => band.min !== undefined || band.max !== undefined,
      'a band names min or max',
    ),
  )
}

const idSchema = pipe(string(), regex(ID), maxLength(MAX_ID))
/** Codex HA15 r2: an id another section declares (a tags volume, a variant, a strike, a brain, a mover), any short
 *  name its own catalogue admits; the rules check it exists. */
const refSchema = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const refList = (most: number): GenericSchema<string[], string[]> =>
  pipe(
    array(refSchema),
    minLength(ONE),
    maxLength(most),
    check((values: string[]): boolean => unique(values), 'each id once'),
  )
const speciesIdSchema = pipe(string(), regex(SPECIES_ID), maxLength(MAX_ID))
const coord = bounded(-MAX_COORD, MAX_COORD)
const seconds = bounded(NONE, MAX_SECONDS)
const shortSeconds = bounded(NONE, MAX_SHORT_SECONDS)
const fraction = bounded(NONE, ONE)
const level = whole(ONE, MAX_LEVEL)
const seed = whole(NONE, MAX_SEED)

const WeatherBandSchema: GenericSchema<WeatherBand, WeatherBand> = pipe(
  strictObject({
    channel: idSchema,
    // Codex HA15 r1: a declared channel's own units (its range); the rules hold each band inside its channel's range
    min: exactOptional(bounded(-MAX_CHANNEL, MAX_CHANNEL)),
    max: exactOptional(bounded(-MAX_CHANNEL, MAX_CHANNEL)),
  }),
  check(
    (band: WeatherBand): boolean =>
      band.min === undefined || band.max === undefined || band.min <= band.max,
    'a weather band with min at or below max',
  ),
  check(
    (band: WeatherBand): boolean =>
      band.min !== undefined || band.max !== undefined,
    'a weather band names min or max',
  ),
)

const PhasesSchema: GenericSchema<DayPhase[], DayPhase[]> = pipe(
  array(picklist(DAY_PHASES)),
  minLength(ONE),
  maxLength(DAY_PHASES.length),
  check((phases: DayPhase[]): boolean => unique(phases), 'each phase once'),
)

const WeatherBandsSchema: GenericSchema<WeatherBand[], WeatherBand[]> = pipe(
  array(WeatherBandSchema),
  minLength(ONE),
  maxLength(MAX_CONDITIONS),
  check(
    (bands: WeatherBand[]): boolean =>
      unique(bands.map((band: WeatherBand): string => band.channel)),
    'each weather channel once',
  ),
)

/** Quest flags a condition needs set or clear. */
type Flags = { set?: string[]; clear?: string[] }
const FlagsSchema: GenericSchema<Flags, Flags> = pipe(
  strictObject({
    set: exactOptional(refList(MAX_FLAGS)),
    clear: exactOptional(refList(MAX_FLAGS)),
  }),
  check(
    (flags: Flags): boolean =>
      !(flags.set ?? []).some((flag: string): boolean =>
        (flags.clear ?? []).includes(flag),
      ),
    'a flag is never both set and clear',
  ),
)

type Optional<Value> = ExactOptionalSchema<GenericSchema<Value>, undefined>
/** HA15: the condition parts a spawn row's and a camp's `when` share; `actors/creatures` spreads them into its own. */
type SpawnConditionEntries = {
  readonly night: Optional<boolean>
  readonly phase: Optional<DayPhase[]>
  readonly weather: Optional<WeatherBand[]>
  readonly water: Optional<Band>
  readonly indoor: Optional<boolean>
  readonly height: Optional<Band>
  readonly flags: Optional<Flags>
}
const SPAWN_CONDITION_PARTS: SpawnConditionEntries = {
  night: exactOptional(boolean()),
  phase: exactOptional(PhasesSchema),
  weather: exactOptional(WeatherBandsSchema),
  water: exactOptional(bandOf(NONE, MAX_DEPTH)),
  indoor: exactOptional(boolean()),
  height: exactOptional(bandOf(-MAX_HEIGHT, MAX_HEIGHT)),
  flags: exactOptional(FlagsSchema),
}

/** Whether a condition's `night` and `phase` can both hold: a night-only row names the night phase among its phases
 *  only when the clock calls it night, which the format cannot see, so both together are refused. */
function conditionCoherent(when: Readonly<SpawnConditionParts>): boolean {
  return when.night === undefined || when.phase === undefined
}

const CampConditionSchema: GenericSchema<CampCondition, CampCondition> = pipe(
  strictObject({
    quest: exactOptional(
      strictObject({ id: refSchema, stage: whole(NONE, MAX_STAGE) }),
    ),
    ...SPAWN_CONDITION_PARTS,
  }),
  check(conditionCoherent, 'a condition names night or phases, not both'),
)

const LeashSchema: GenericSchema<Leash, Leash> = pipe(
  strictObject({
    radius: bounded(ONE, MAX_LEASH),
    mode: picklist(['return', 'guard', 'reset']),
    stretch: exactOptional(
      strictObject({
        scale: bounded(ONE, MAX_STRETCH),
        add: bounded(NONE, MAX_STRETCH_ADD),
        seconds: shortSeconds,
      }),
    ),
    stall: exactOptional(
      pipe(
        shortSeconds,
        check((value: number): boolean => value > NONE, 'a positive stall'),
      ),
    ),
    guard: exactOptional(strictObject({ damageTaken: fraction })),
    mend: exactOptional(fraction),
  }),
  check(
    (leash: Leash): boolean =>
      (leash.guard !== undefined) === (leash.mode === 'guard'),
    'a guard leash, and only a guard leash, names its guard',
  ),
)

const AttackBudgetSchema: GenericSchema<AttackBudget, AttackBudget> = pipe(
  strictObject({
    attackers: whole(ONE, MAX_ATTACKERS),
    bands: exactOptional(
      pipe(
        array(
          strictObject({
            // Exclusive: up to one past the highest level
            below: whole(ONE + ONE, MAX_LEVEL + ONE),
            attackers: whole(ONE, MAX_ATTACKERS),
          }),
        ),
        minLength(ONE),
        maxLength(MAX_BANDS),
        check(
          (bands: { below: number; attackers: number }[]): boolean =>
            bands.every(
              (band: { below: number }, place: number): boolean =>
                place === NONE ||
                (bands[place - ONE]?.below ?? NONE) < band.below,
            ),
          'budget bands rise by level',
        ),
      ),
    ),
    counts: exactOptional(
      pipe(
        array(picklist(ATTACK_KINDS)),
        minLength(ONE),
        maxLength(ATTACK_KINDS.length),
        check(
          (values: AttackKind[]): boolean => unique(values),
          'each attack kind once',
        ),
      ),
    ),
    // Codex HA15 r1: a cap per kind inside the shared one (two melee and one caster); a slot is always held from the
    // wind-up to the last beat (HA0b), so there is no choice of when
    kinds: exactOptional(
      pipe(
        array(
          strictObject({
            kind: picklist(ATTACK_KINDS),
            attackers: whole(ONE, MAX_ATTACKERS),
          }),
        ),
        minLength(ONE),
        maxLength(ATTACK_KINDS.length),
        check(
          (rows: { kind: AttackKind; attackers: number }[]): boolean =>
            unique(
              rows.map(
                (row: { kind: AttackKind; attackers: number }): string =>
                  row.kind,
              ),
            ),
          'each attack kind capped once',
        ),
      ),
    ),
    ring: exactOptional(
      pipe(
        strictObject({
          inner: bounded(NONE, MAX_RING),
          outer: bounded(NONE, MAX_RING),
        }),
        check(
          (ring: { inner: number; outer: number }): boolean =>
            ring.inner < ring.outer,
          'a ring with inner below outer',
        ),
      ),
    ),
    rouse: exactOptional(whole(ONE, MAX_ROUSE)),
  }),
  check(
    (budget: AttackBudget): boolean =>
      (budget.bands ?? []).every(
        (band: { attackers: number }): boolean =>
          band.attackers <= budget.attackers,
      ),
    'a band allows no more attackers than the budget',
  ),
  check(
    (budget: AttackBudget): boolean =>
      (budget.kinds ?? []).every(
        (row: { kind: AttackKind; attackers: number }): boolean =>
          row.attackers <= budget.attackers &&
          (budget.counts === undefined || budget.counts.includes(row.kind)),
      ),
    'a kind cap is a counted kind, at most the shared budget',
  ),
)

/** HA15: the population's own settings. */
const PopulationSchema: GenericSchema<Population, Population> = strictObject({
  seed: exactOptional(seed),
  slots: exactOptional(whole(ONE, MAX_SLOTS)),
  budget: exactOptional(AttackBudgetSchema),
  // HD40: required, so a declared population always states its floor
  windup: strictObject({
    min: pipe(
      bounded(NONE, MAX_WINDUP),
      check((value: number): boolean => value > NONE, 'a positive wind-up'),
    ),
  }),
  leash: exactOptional(LeashSchema),
})

const at = strictTuple([coord, coord])
const radius = pipe(
  bounded(NONE, MAX_COORD),
  check((value: number): boolean => value > NONE, 'a positive radius'),
)
const CampAreaSchema: GenericSchema<CampArea, CampArea> = pipe(
  variant('kind', [
    strictObject({ kind: literal('disc'), at, radius }),
    strictObject({
      kind: literal('ring'),
      at,
      inner: bounded(NONE, MAX_COORD),
      outer: radius,
    }),
    strictObject({ kind: literal('volume'), volume: refSchema }),
  ]),
  check(
    (area: CampArea): boolean =>
      area.kind !== 'ring' || area.inner < area.outer,
    'a ring with inner below outer',
  ),
  check(
    (area: CampArea): boolean =>
      area.kind === 'volume' ||
      area.at.every(
        (value: number): boolean =>
          Math.abs(value) + (area.kind === 'disc' ? area.radius : area.outer) <=
          MAX_COORD,
      ),
    'a disc or ring inside the cell',
  ),
)

const CampRespawnSchema: GenericSchema<CampRespawn, CampRespawn> = strictObject(
  {
    after: pipe(
      seconds,
      check((value: number): boolean => value >= ONE, 'at least a second'),
    ),
    scope: picklist(['body', 'camp']),
    spread: exactOptional(seconds),
    away: exactOptional(bounded(NONE, MAX_AWAY)),
    unseen: exactOptional(literal(true)),
    fade: exactOptional(bounded(NONE, MAX_RESPAWN_FADE)),
  },
)

const CampSchema: GenericSchema<Camp, Camp> = pipe(
  strictObject({
    id: idSchema,
    species: speciesIdSchema,
    variants: exactOptional(refList(MAX_VARIANTS)),
    rare: exactOptional(
      pipe(
        array(strictObject({ variant: refSchema, chance: fraction })),
        minLength(ONE),
        maxLength(MAX_RARE),
        check(
          (rows: { variant: string; chance: number }[]): boolean =>
            rows.reduce(
              (sum: number, row: { chance: number }): number =>
                sum + row.chance,
              NONE,
            ) <= ONE,
          'rare chances total at most 1',
        ),
      ),
    ),
    count: pipe(
      strictObject({
        min: whole(NONE, MAX_CAMP_COUNT),
        max: whole(ONE, MAX_CAMP_COUNT),
      }),
      check(
        (count: { min: number; max: number }): boolean =>
          count.min <= count.max,
        'a count with min at or below max',
      ),
    ),
    area: CampAreaSchema,
    elevation: exactOptional(coord),
    mover: exactOptional(refSchema),
    level: exactOptional(
      pipe(
        strictTuple([level, level]),
        check(
          (band: [number, number]): boolean => band[NONE] <= band[ONE],
          'a level band in order',
        ),
      ),
    ),
    // Codex HA15 r1: the camp's own bodies are the group (a declared group's roster names spawn rows, not camp bodies)
    group: exactOptional(picklist(['pack', 'herd', 'flock'])),
    // Codex HA15 r1: in this weather the camp goes to the nearest place with these tags, and home when it clears
    shelter: exactOptional(
      pipe(
        strictObject({
          weather: WeatherBandsSchema,
          // Codex HA15 r2: a shelter on library models alone writes `tags: []`
          tags: union([
            PlaceTagListSchema,
            pipe(array(string()), maxLength(NONE)),
          ]),
          // How far a body looks for a place, and how long the weather stays clear before it goes home
          reach: bounded(ONE, MAX_AWAY),
          back: exactOptional(shortSeconds),
          ...SHELTER_PART_ENTRIES,
        }),
        check(
          (shelter: NonNullable<Camp['shelter']>): boolean =>
            shelter.tags.length > NONE || shelter.models !== undefined,
          'a shelter names tags or library models',
        ),
      ),
    ),
    brain: nullable(refSchema),
    strike: nullable(refSchema),
    when: exactOptional(CampConditionSchema),
    respawn: exactOptional(CampRespawnSchema),
    leash: exactOptional(LeashSchema),
    seed: exactOptional(seed),
    moves: exactOptional(
      pipe(
        array(picklist(CREATURE_MOVES)),
        minLength(ONE),
        maxLength(CREATURE_MOVES.length),
        check(
          (values: CreatureMove[]): boolean => unique(values),
          'each move once',
        ),
      ),
    ),
    tags: exactOptional(PlaceTagListSchema),
    standsAfter: exactOptional(refSchema),
    stream: exactOptional(picklist(CAMP_STREAMS)),
    ...CAMP_PART_ENTRIES,
  }),
  check(
    (camp: Camp): boolean =>
      camp.area.kind !== 'volume' || camp.mover === undefined,
    'a volume area rides what its volume rides, never a mover of its own',
  ),
)

/** A camp stands after a spawn row of the file's own. */
function standsAfterErrors(
  content: Readonly<{
    camps?: readonly Camp[]
    spawns: readonly PopulationSpawn[]
  }>,
): string[] {
  const rows = new Set(
    content.spawns.map((spawn: PopulationSpawn): string => spawn.id),
  )
  return (content.camps ?? [])
    .filter(
      (camp: Camp): boolean =>
        camp.standsAfter !== undefined && !rows.has(camp.standsAfter),
    )
    .map(
      (camp: Camp): string =>
        `camp ${camp.id}: standsAfter names no spawn row (${String(camp.standsAfter)})`,
    )
}

const CampsSchema: GenericSchema<Camp[], Camp[]> = pipe(
  array(CampSchema),
  maxLength(MAX_CAMPS),
  check(
    (camps: Camp[]): boolean =>
      unique(camps.map((camp: Camp): string => camp.id)),
    'unique camp ids',
  ),
)

/** What the population rules read of the rest of the file. */
interface PopulationContext {
  /** Each declared species' variant ids, and whether it flies. */
  readonly species: ReadonlyMap<
    string,
    { readonly variants: readonly string[]; readonly flies: boolean }
  >
  readonly strikes: ReadonlySet<string>
  readonly brains: ReadonlySet<string>
  /** HA15: the declared `groups` controller ids, which a camp's brain may name (its bodies join the controller). */
  readonly groups?: ReadonlySet<string>
  /** Declared `world/tags` tags, or undefined when this check holds no sections. */
  readonly tags: ReadonlySet<string> | undefined
  /** Each declared quest's step count: its stages run 0 (not started) to that count (done). */
  readonly quests: ReadonlyMap<string, number>
  readonly movers: ReadonlySet<string>
  /** The `world/tags` volume ids, or undefined when the file holds no `world/tags` (a worker without it). */
  readonly volumes: ReadonlySet<string> | undefined
  readonly flags: ReadonlySet<string>
  /** The weather channels a condition may read, each with its range: the built-in five (0 to 1) and each declared
   *  climate channel. */
  readonly channels: ReadonlyMap<string, readonly [number, number]>
  readonly days: boolean
  readonly water: boolean
  /** The spawn rows' ids, which no camp id may take. */
  readonly spawns: ReadonlySet<string>
}

/** The messages of the checks that fail: each a pair of whether it fails and what it says. */
function failing(checks: readonly (readonly [boolean, string])[]): string[] {
  return checks
    .filter((row: readonly [boolean, string]): boolean => row[NONE])
    .map((row: readonly [boolean, string]): string => row[ONE])
}

/** Each weather band names a declared channel and sits inside its range. */
function bandChecks(
  where: string,
  bands: readonly WeatherBand[] | undefined,
  context: PopulationContext,
): [boolean, string][] {
  return (bands ?? []).map((band: Readonly<WeatherBand>): [boolean, string] => {
    const range = context.channels.get(band.channel)
    if (range === undefined) {
      return [true, `${where}: weather channel ${band.channel} is not declared`]
    }
    const [least, most] = range
    return [
      [band.min, band.max].some(
        (end: number | undefined): boolean =>
          end !== undefined && (end < least || end > most),
      ),
      `${where}: weather band on ${band.channel} is outside its range`,
    ]
  })
}

/** What a condition names that the file does not hold. */
function conditionErrors(
  where: string,
  when: Readonly<CampCondition> | undefined,
  context: PopulationContext,
): string[] {
  if (when === undefined) {
    return []
  }
  const flags = [...(when.flags?.set ?? []), ...(when.flags?.clear ?? [])]
  return failing([
    [
      (when.night !== undefined || when.phase !== undefined) && !context.days,
      `${where}: a night or phase condition needs a world/days clock`,
    ],
    ...bandChecks(where, when.weather, context),
    [
      when.water !== undefined && !context.water,
      `${where}: a water depth condition needs a world/water body`,
    ],
    ...flags.map((flag: string): [boolean, string] => [
      !context.flags.has(flag),
      `${where}: flag ${flag} is not a declared quest flag`,
    ]),
  ])
}

/** A named reference that must be declared: it fails when given and not in `declared`. */
function reference(
  where: string,
  name: string | null | undefined,
  declared: Readonly<{ what: string; ids: ReadonlySet<string> }>,
): [boolean, string] {
  return [
    name !== null && name !== undefined && !declared.ids.has(name),
    `${where}: ${declared.what} ${String(name)} is not declared`,
  ]
}

/** What a camp's species and variants name that the file does not hold. */
function speciesErrors(
  where: string,
  camp: Readonly<Camp>,
  context: PopulationContext,
): string[] {
  const species = context.species.get(camp.species)
  if (species === undefined) {
    return [`${where}: species ${camp.species} is not declared`]
  }
  const variants = [
    ...(camp.variants ?? []),
    ...(camp.rare ?? []).map(
      (row: Readonly<{ variant: string }>): string => row.variant,
    ),
  ]
  return failing([
    ...variants.map((name: string): [boolean, string] => [
      !species.variants.includes(name),
      `${where}: ${camp.species} has no variant ${name}`,
    ]),
    [
      camp.moves?.includes('fly') === true && !species.flies,
      `${where}: a flying camp needs a species with flight`,
    ],
  ])
}

/** A camp's quest condition names a declared quest and a stage it has (Codex HA15 r1; spawn rows keep their own). */
function questChecks(
  where: string,
  quest: Readonly<{ id: string; stage: number }> | undefined,
  context: PopulationContext,
): [boolean, string][] {
  if (quest === undefined) {
    return []
  }
  const steps = context.quests.get(quest.id)
  return [
    [steps === undefined, `${where}: quest ${quest.id} is not declared`],
    [
      steps !== undefined && quest.stage > steps,
      `${where}: quest ${quest.id} has no stage ${String(quest.stage)}`,
    ],
  ]
}

/** What a camp names that the file does not hold. */
function campErrors(
  camp: Readonly<Camp>,
  context: PopulationContext,
): string[] {
  const where = `camp ${camp.id}`
  const volume = camp.area.kind === 'volume' ? camp.area.volume : undefined
  return [
    ...speciesErrors(where, camp, context),
    ...failing([
      reference(where, camp.brain, {
        what: 'brain',
        ids: new Set([...context.brains, ...(context.groups ?? [])]),
      }),
      reference(where, camp.strike, { what: 'strike', ids: context.strikes }),
      reference(where, camp.mover, { what: 'mover', ids: context.movers }),
      [
        volume !== undefined &&
          context.volumes !== undefined &&
          !context.volumes.has(volume),
        `${where}: volume ${String(volume)} is not a world/tags volume`,
      ],
      [
        context.spawns.has(camp.id),
        `${where}: a spawn row already has this id`,
      ],
      ...questChecks(where, camp.when?.quest, context),
      ...bandChecks(`${where} shelter`, camp.shelter?.weather, context),
      ...(camp.shelter?.tags ?? []).map((tag: string): [boolean, string] => [
        context.tags !== undefined && !context.tags.has(tag),
        `${where}: shelter tag ${tag} is not declared`,
      ]),
    ]),
    ...conditionErrors(where, camp.when, context),
  ]
}

/** A spawn row as the population rules read it. */
interface PopulationSpawn {
  readonly id: string
  readonly when?: Readonly<CampCondition> & { readonly time?: 'day' | 'night' }
}

/** HA15: what the camps and every spawn row's conditions name that the file does not hold, and a spawn row whose old
 *  `time` and new `night` disagree. */
function populationRules(
  content: Readonly<{
    camps?: readonly Camp[]
    spawns: readonly PopulationSpawn[]
  }>,
  context: PopulationContext,
): string[] {
  const spawnErrors = content.spawns.flatMap(
    (spawn: PopulationSpawn): string[] => {
      const where = `creature spawn ${spawn.id}`
      const { when } = spawn
      const clash =
        when?.time !== undefined &&
        when.night !== undefined &&
        when.night !== (when.time === 'night')
          ? [`${where}: time and night disagree`]
          : []
      const both =
        when?.time !== undefined && when.phase !== undefined
          ? [`${where}: a condition names time or phases, not both`]
          : []
      return [...clash, ...both, ...conditionErrors(where, when, context)]
    },
  )
  return [
    ...spawnErrors,
    ...(content.camps ?? []).flatMap((camp: Camp): string[] =>
      campErrors(camp, context),
    ),
    ...standsAfterErrors(content),
  ]
}

/** The most bodies the camps stand at once (each camp's `count.max`). */
function campCapacity(
  camps: readonly Pick<Camp, 'count'>[] | undefined,
): number {
  return (camps ?? []).reduce(
    (sum: number, camp: Pick<Camp, 'count'>): number => sum + camp.count.max,
    NONE,
  )
}

export {
  ATTACK_KINDS,
  AttackBudgetSchema,
  CREATURE_MOVES,
  type Camp,
  type CampArea,
  type CampCondition,
  CampSchema,
  CampsSchema,
  DAY_PHASES,
  type Leash,
  LeashSchema,
  type Population,
  type PopulationContext,
  PopulationSchema,
  SPAWN_CONDITION_PARTS,
  type SpawnConditionParts,
  campCapacity,
  conditionCoherent,
  populationRules,
}
