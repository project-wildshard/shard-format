// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/consistent-type-definitions, eslint/no-magic-numbers, unicorn/max-nested-calls, eslint/max-lines -- valibot check callbacks take its mutable output rows and nothing here writes them; the ABI tables are their numbers; schemas nest; the three pieces and their ABI read as one
/**
 * HOST-AUDIT HA18 (format 0.113): what a fight needs when its law steers every step. Three generic pieces on a
 * `combat/encounters` row, each additive (a row without them reads as before):
 *
 * - **brain**: an in-step encounter brain. The zone's WASM module, called by the encounter inside the fixed step for
 *   its own body: `think` on its cadence with the time since the last think, `act` every step, `hit` synchronously
 *   from the encounter's damage answer, and the fight's lifecycle (`reset`, `intro`, `begin`, `phase`, `victory`,
 *   `update`). Its verbs land in the same step, in the order it wrote them; its random draws are the host's shared
 *   creature stream (the one every other brain draws), lent for the call, so moving a fight's law into a brain leaves
 *   every later draw where it was. Its `memory` is the fight's numeric continuation: host columns, saved with the
 *   encounter and rewound with it. The transport is a return projection's v2 frame (the brain's `program` is an
 *   `actors/return-scripts` row): the entry is the signal, the inputs and memory are fields, the memory's new values
 *   and the verbs are channels, the stream is the borrowed RNG bank.
 * - **floor**: a deformable floor. A square heightfield over the arena that a brain piles, drains and clears, raised
 *   by fixed shapes lying on it (a box, a log), walked on (the engine's height patch) and published to the page. The
 *   walkable height it answers is the `floorBody` and `floorPlayer` fields and the projection's `groundHeight`.
 * - **driven hazards** (boss-arena.ts `drive: 'brain'`): a disc or ring the brain moves and grows each step (its
 *   `hazard` verb), whose contact stays native: a ring's band, a jump clearance over the floor, a push away from its
 *   centre, one contact per arming, a cooldown or a chance per second (from the same shared stream).
 *
 * What the fight decides (modes, clocks, attack choice, hazard timing, weak points) is the zone's WASM; contact,
 * movement, physics, the floor, saves and the encounter's phases, checkpoints and retries stay the engine's.
 */
import {
  array,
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
  pipe,
  regex,
  strictObject,
  string,
  tuple,
  union,
} from 'valibot'

import { EncounterEliteSchema } from './eliteFeature.ts'
import { returnProjectionV2Layout } from './returnProjectionV2.ts'

import type { EncounterElite } from './eliteFeature.ts'
import type { ReturnProjectionV2Batch } from './returnProjectionV2.ts'
import type { ExactOptionalSchema, GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_LABEL = 200
// HA18 (0.114, the Titan): a fight whose projected laws move into its brain keeps their state here (the Titan's 159)
const MAX_MEMORY = 192
const MAX_MOVERS = 16
const MAX_POSE = 16
const MAX_PROMPTS = 8
const MAX_VARIANTS = 8
const MAX_VERBS = 24
const MAX_ADDS = 16
const VERB_ARGS = 5
// HA18 (0.115): a call with room for a verb and `again` goes on (`again` calls the same entry in the same step)
const CALL_VERBS = 2
// A shared module's batch (returnProjectionV2's bounds)
const MIN_BATCH_REQUESTS = 2
const MAX_BATCH_REQUESTS = 64
const MAX_BATCH_ROWS = 8192
const MAX_OUTPUTS = 128
// A return projection row names at most this many fields and as many channels
const MAX_NAMES = 256
const MAX_MARKS = 32
const MAX_VIEWS = 64
const MAX_LINES = 32
const MAX_STRIKES = 16
const MAX_RAISED = 32
const MIN_CELLS = 2
const MAX_CELLS = 256
const MAX_HALF = 64
const MAX_HEIGHT = 32
const MAX_PUBLISH = 60
const CELL_HALF = 250
const BOUND = 1e6
const STEP = 1 / 60

type Raised =
  | {
      shape: 'box'
      at: [number, number]
      half: [number, number]
      height: number
    }
  | {
      shape: 'log'
      from: [number, number]
      to: [number, number]
      radius: number
      /** How far the log lies sunk into the floor (its top is `2 * radius - sink`); absent, 0. */
      sink?: number
    }
/** HA18 (0.113): a deformable floor: a square heightfield centred on `at`, `half` metres each way in `cells` cells. */
type Floor = {
  at: [number, number, number]
  half: number
  cells: number
  material: string
  publish: number
  raised?: Raised[]
}
/** HA18 (0.113): an in-step encounter brain's declaration. */
type Brain = {
  program: string
  think: number
  verbs: number
  memory: { field: string; initial: number }[]
  marks: string[]
  views: string[]
  lines: string[]
  strikes: string[]
  shares?: BrainShares
  body?: BrainBody | BrainNoBody
  track?: number
  slots?: number
  mount?: true
  ground?: true
  weather?: BrainWeather
  field?: BrainRows
  movers?: BrainRows & { count: number }
  prompt?: { labels: string[] }
  presence?: true
  decision?: true
  day?: true
  wind?: true
  elite?: true
  howler?: true
  script?: BrainScript
  arrows?: BrainArrows
  variants?: string[]
}
/**
 * HA18 (0.114): a posed body, for a fight whose body is no creature (the Titan's cloud): a `models/cloud-specimen.json`
 * row the encounter stands and poses (its `pose` channels by index, the `pose` verb), and the weak point the arrows find
 * on it, a sphere of `closed` or `open` radius (the `heart` verb) locked on from `lock` metres. Its health is the
 * brain's (the `hp` verb publishes it, `hit` answers every arrow).
 */
type BrainBody = {
  kind: 'posed'
  specimen: string
  pose: string[]
  hp: number
  closed: number
  open: number
  lock: number
}
/**
 * HA18 (0.115): a fight with no body of its own (Nalati's night patrol: its riders are all adds, stood by variant): no
 * creature is spawned and the body verbs have nothing to move but the adds `who` names.
 */
type BrainNoBody = { kind: 'none' }
/**
 * HA18 (0.115): arrows the brain's adds loose (Nalati's ghost riders): the rows file whose arrow, seat, damage and
 * contact the host reads. A `loose` verb asks the brain's `shot` entry for the arrow's aim; the host flies it and lands
 * its contact on the target.
 */
type BrainArrows = { rows: string }
/** HA18 (0.114): the weather a brain reads (`storm`) and writes: the strike event a `bolt` raises, the `sky` it forces. */
type BrainWeather = { strike: string; clearing: string }
/** HA18 (0.114): a piece's rows file and the `actors/return-scripts` row whose program steps it (a field, movers). */
type BrainRows = { rows: string; program: string }
/**
 * HA18 (0.113): the names a brain's module answers beyond the brain's own, when the brain shares a module with another
 * program (a product's modules are a per-level budget): its other fields, channels and signals, and its output room.
 */
type BrainShares = {
  fields: string[]
  channels: string[]
  signals: string[]
  outputCapacity: number
  // HA18 (0.115): the shared module's batch, when it answers several requests a call (its I/O layout carries it)
  batch?: ReturnProjectionV2Batch
}
/** What an encounter row gains. */
/**
 * HA18 (0.118): a brain in a spawn-script guest's place (Pine's elites): the guest's reads the frame had no names for
 * (`SCRIPT_FIELDS`), and with `bank: 'guest'` its draws are the guest's own stream (the binding's v2 RNG continuation,
 * algorithm 2, lent in the projection's rng bank) rather than the shared creature stream's Mulberry32.
 */
type BrainScript = { bank?: 'guest' }
type BrainFight = { brain?: Brain; floor?: Floor; elite?: EncounterElite }

type Optional<Value> = ExactOptionalSchema<GenericSchema<Value>, undefined>
type BrainFightEntries = {
  readonly [Key in keyof BrainFight]-?: Optional<NonNullable<BrainFight[Key]>>
}

const between = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), finite(), minValue(least), maxValue(most))
const count = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), integer(), minValue(least), maxValue(most))
// HA18 (0.115): a memory slot may start a seeded stream (mulberry32): any unsigned 32-bit state
const MAX_STATE = 4_294_967_295
const initial = between(-BOUND, MAX_STATE)
const coord = between(-CELL_HALF, CELL_HALF)
const flat: GenericSchema<[number, number]> = tuple([coord, coord])
const ref = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const name = pipe(string(), regex(/^[a-z][a-zA-Z0-9_.-]*$/u), maxLength(MAX_ID))
const label = pipe(string(), minLength(ONE), maxLength(MAX_LABEL))
const MIN_SIZE = 0.01
const positive = between(MIN_SIZE, MAX_HEIGHT)

/** A list, each entry once. */
function uniqueList<Item extends string>(
  item: GenericSchema<Item>,
  least: number,
  most: number,
): GenericSchema<Item[]> {
  return pipe(
    array(item),
    minLength(least),
    maxLength(most),
    check(
      (rows: Item[]): boolean => new Set(rows).size === rows.length,
      'each entry once',
    ),
  )
}

const RaisedSchema: GenericSchema<Raised> = union([
  strictObject({
    shape: literal('box'),
    at: flat,
    half: tuple([positive, positive]),
    height: between(NONE, MAX_HEIGHT),
  }),
  strictObject({
    shape: literal('log'),
    from: flat,
    to: flat,
    radius: positive,
    sink: exactOptional(between(NONE, MAX_HEIGHT)),
  }),
])

/** A log has length: its ends apart. */
function raisedHolds(row: Raised): boolean {
  return (
    row.shape === 'box' ||
    ((row.from[0] !== row.to[0] || row.from[1] !== row.to[1]) &&
      (row.sink ?? NONE) < row.radius)
  )
}

const FloorSchema: GenericSchema<Floor> = strictObject({
  at: tuple([coord, coord, coord]),
  half: between(ONE, MAX_HALF),
  cells: count(MIN_CELLS, MAX_CELLS),
  material: ref,
  // How often (Hz) a changed floor is published to the page and the walkable patch
  publish: between(ONE, MAX_PUBLISH),
  raised: exactOptional(
    pipe(
      array(
        pipe(
          RaisedSchema,
          check(
            raisedHolds,
            'a log’s two ends stand apart, sunk less than its radius',
          ),
        ),
      ),
      minLength(ONE),
      maxLength(MAX_RAISED),
    ),
  ),
})

/**
 * The brain's entries: the first input names which one the host is calling. `think` carries the seconds since the
 * last think; `hit` carries the hit point and must answer one `multiplier` verb (no answer is a refusal: no damage).
 */
const BRAIN_ENTRIES: Readonly<{
  reset: 1
  intro: 2
  begin: 3
  phase: 4
  victory: 5
  update: 6
  think: 7
  act: 8
  hit: 9
  guard: 10
  clamp: 11
  tie: 12
  seal: 13
  presence: 14
  shot: 15
  ask: 16
}> = Object.freeze({
  reset: 1,
  intro: 2,
  begin: 3,
  phase: 4,
  victory: 5,
  update: 6,
  think: 7,
  act: 8,
  hit: 9,
  // The encounter's invulnerability on (`arg` 1) or off (0): an intro, a beat
  guard: 10,
  // The encounter clamps the body's health to a checkpoint's share (`arg`)
  clamp: 11,
  // HA18 (0.114): the brain's prompt was pressed (a brain with a `prompt` only; `arg` the presser's seat, 1 mounted;
  // `flag` 1 while the encounter's reward stands untaken)
  tie: 12,
  // HA18 (0.114): the arena sealed (`arg` 1) or opened (0), after the host's own seal (a brain with a `prompt`: the
  // prompt and the seal are the encounter's threshold; HA18 0.115, or with `presence`: the seal is its law's)
  seal: 13,
  // HA18 (0.115): every fixed step, before the encounter's own (a brain with `presence` only): the brain arms or
  // disarms its encounter (`arm`) by where the target stands and the night (`boss`, `night`)
  presence: 14,
  // HA18 (0.115): an add's arrow is about to fly (a brain with `arrows` only; its `loose` verb asked): `arg` the add's
  // handle, `hitX`, `hitY`, `hitZ` its seat; the brain answers one `aim` verb (no answer: no arrow)
  shot: 15,
  // HA18 (0.115): the host asks a roster brain (one with `variants`) for adds another fight borrows (the Titan's storm
  // riders, a captain's line): `arg` 1 one add at `hitX`, `hitZ` facing `hitY`, of variant `flag` (+ 8: quiet, its
  // law's own mark); 2 a line of `flag` adds (0: the brain's own count), led by a leader when `hitY` is 1; 3 the add
  // of handle `flag` dissolved. The brain stands them by its own law (`add`, its memory), so its roster stays whole
  ask: 16,
})

/**
 * The fields each call carries, after the brain's memory fields (each named for its slot): the entry's `arg` (the
 * phase for `reset`, `begin` and `phase`; the intro clock; the fight's clock for `update`; the share for `clamp`; 1 or
 * 0 for `guard`), its `flag` (`short` for `intro`, `fighting` for `update`, the reward standing for `tie`), the step's `dt`, the `again` `stage`,
 * `present` (1 when the encounter has its body; the body fields are 0 without it), the body (world metres), its head, the target, the floor's walkable height under each (the arena's own off the floor),
 * a hit's point, then `mark.i` (the body's memory marks) and `add.h.alive`, `add.h.hidden` per add slot. The random
 * draws are the borrowed bank's: the encounter lends the host's shared creature stream (a Mulberry32 state) for the
 * call and takes back what the module advanced it to, so the draws land in program order. A ground height the frame
 * lacks is the projection's `groundHeight` query.
 */
const BRAIN_FIELDS: readonly string[] = Object.freeze([
  'arg',
  'flag',
  'dt',
  'stage',
  'present',
  'bodyX',
  'bodyY',
  'bodyZ',
  'bodyYaw',
  'hp',
  'maxHp',
  'alive',
  'hidden',
  'attackPhase',
  'scale',
  'headX',
  'headY',
  'headZ',
  'playerX',
  'playerY',
  'playerZ',
  'floorBody',
  'floorPlayer',
  'hitX',
  'hitY',
  'hitZ',
  'addsAlive',
])

/** The memory slots' names. */
function memoryNames(brain: Readonly<Brain>): string[] {
  return brain.memory.map(
    (slot: Readonly<{ field: string }>): string => slot.field,
  )
}

/**
 * HA18 (0.115): a brain with `presence` reads the encounter's state (one `boss` field with a prompt's) and the day
 * clock's night (0 day to 1 deep night), after every 0.114 piece's fields, so a brain without it keeps its frame. Its
 * tracked adds' heights follow (`add.h.y`): a ground fight says where a thrall stands as it leaves.
 */
function presenceFields(brain: Readonly<Brain>): string[] {
  if (brain.presence !== true) {
    return []
  }
  const heights = Array.from(
    { length: brain.track ?? NONE },
    (_unused: unknown, slot: number): string => `add.${String(slot)}.y`,
  )
  return [...(brain.prompt === undefined ? ['boss'] : []), 'night', ...heights]
}

/**
 * HA18 (0.115): the day clock's phase (its index in the day phases: dawn, day, golden, dusk, night) with `day`, and the
 * wind (its x and z, metres a second) with `wind`, after every earlier piece's fields, so a brain without them keeps its
 * frame. A night patrol rides in the phases its rows name; a wind elite's stoop drifts on the wind.
 */
function clockFields(brain: Readonly<Brain>): string[] {
  return [
    ...(brain.day === true ? ['dayPhase'] : []),
    ...(brain.wind === true ? ['windX', 'windZ'] : []),
    // HA18 (0.116): a howler's (Nalati's Kokbori): the target's look, its crouch, the grass where it stands, the
    // body's last hit's time (-1: never)
    ...(brain.howler === true
      ? ['lookX', 'lookZ', 'crouched', 'grass', 'struck']
      : []),
  ]
}

/**
 * HA18 (0.118): a `script` brain's guest reads, after every earlier piece's fields: the guest's strike clock, its body's
 * seed and last hit, the target's yaw, the calling body's handle (one law may answer several: the Imperial Bull's main
 * and rivals), the target's handle (0: none), the distance to it, and the program's `clock`, `call`, `callYaw`, `dusk`
 * and `night` fields (0 when the program has none).
 */
const SCRIPT_FIELDS: readonly string[] = Object.freeze([
  'script.strikeTime',
  'script.seed',
  'script.lastHit',
  'script.targetYaw',
  'script.self',
  'script.target',
  'script.distance',
  'script.clock',
  'script.call',
  'script.callYaw',
  'script.dusk',
  'script.night',
])

/** HA18 (0.114): the fields a brain's pieces add, after the add slots, so a brain without them keeps its frame. */
function pieceFields(brain: Readonly<Brain>): string[] {
  const tracked = Array.from(
    { length: brain.track ?? NONE },
    (_unused: unknown, slot: number): number => slot,
  )
  return [
    ...(brain.mount === true ? ['mounted'] : []),
    ...(brain.weather === undefined ? [] : ['storm', 'flash']),
    // The encounter's state (0 dormant, 1 armed, 2 intro, 3 fight, 4 beat, 5 victory): its threshold reads it
    ...(brain.prompt === undefined ? [] : ['boss']),
    ...tracked.flatMap((slot: number): string[] => [
      `add.${String(slot)}.x`,
      `add.${String(slot)}.z`,
    ]),
    ...presenceFields(brain),
    ...clockFields(brain),
    ...(brain.script === undefined ? [] : SCRIPT_FIELDS),
  ]
}

/** The add slots a brain's frame carries: its `slots`, else all 16. */
function addSlots(brain: Readonly<Brain>): number {
  return brain.slots ?? MAX_ADDS
}

/** A brain's whole field list: its memory, the call's fields, its marks and the add slots. */
function brainFields(brain: Readonly<Brain>): string[] {
  const adds: string[] = []
  for (let slot = NONE; slot < addSlots(brain); slot += ONE) {
    adds.push(`add.${String(slot)}.alive`, `add.${String(slot)}.hidden`)
  }
  return [
    ...memoryNames(brain),
    ...BRAIN_FIELDS,
    ...brain.marks.map(
      (_mark: string, index: number): string => `mark.${String(index)}`,
    ),
    ...adds,
    ...pieceFields(brain),
  ]
}

/** The entries a brain answers: `tie` only with a prompt (the encounter's threshold), `seal` with a prompt or
 *  `presence` (a ground fight's seal is its law's), `presence` only with `presence`, `shot` only with `arrows`, `ask`
 *  only with `variants` (a roster brain). */
function brainEntries(brain: Readonly<Brain>): string[] {
  const prompted = brain.prompt !== undefined
  const present = brain.presence === true
  const answers: Readonly<Record<string, boolean>> = {
    tie: prompted,
    seal: prompted || present,
    presence: present,
    shot: brain.arrows !== undefined,
    ask: brain.variants !== undefined,
  }
  return Object.keys(BRAIN_ENTRIES).filter(
    (entry: string): boolean => answers[entry] ?? true,
  )
}

/** A brain's whole channel list: a memory slot's new value by its name, then each verb's id and five arguments. */
function brainChannels(brain: Readonly<Brain>): string[] {
  const verbs: string[] = []
  for (let index = NONE; index < brain.verbs; index += ONE) {
    verbs.push(`verb.${String(index)}`)
    for (let arg = ONE; arg <= VERB_ARGS; arg += ONE) {
      verbs.push(`verb.${String(index)}.${String(arg)}`)
    }
  }
  return [...memoryNames(brain), ...verbs]
}

/** A frame list with a brain's names and a shared module's others, each once, the brain's first. */
function joined(
  own: readonly string[],
  others: readonly string[] = [],
): string[] {
  return [...new Set([...own, ...others])]
}
const binding = pipe(
  string(),
  regex(/^[A-Za-z_][A-Za-z0-9_.]*$/u),
  maxLength(MAX_ID),
)
const SharesSchema: GenericSchema<BrainShares> = strictObject({
  fields: uniqueList(binding, NONE, MAX_NAMES),
  channels: uniqueList(binding, NONE, MAX_NAMES),
  signals: uniqueList(binding, NONE, MAX_NAMES),
  outputCapacity: count(ONE, MAX_OUTPUTS),
  batch: exactOptional(
    strictObject({
      requests: count(MIN_BATCH_REQUESTS, MAX_BATCH_REQUESTS),
      rows: count(ONE, MAX_BATCH_ROWS),
    }),
  ),
})

const RowsSchema = { rows: ref, program: ref }
const BodySchema: GenericSchema<BrainBody | BrainNoBody> = union([
  strictObject({
    kind: literal('posed'),
    specimen: ref,
    pose: uniqueList(name, NONE, MAX_POSE),
    hp: between(ONE, BOUND),
    closed: between(MIN_SIZE, MAX_HALF),
    open: between(MIN_SIZE, MAX_HALF),
    lock: between(ONE, CELL_HALF),
  }),
  strictObject({ kind: literal('none') }),
])

const BrainSchema: GenericSchema<Brain> = pipe(
  strictObject({
    // The `actors/return-scripts` row whose module the encounter calls (a v2 project module; brainProgramErrors)
    program: ref,
    // Seconds between thinks: a whole number of fixed steps, from every step to once a second
    think: between(STEP, ONE),
    // The most verbs one call writes (each takes six channels: `verb.i` and `verb.i.1` to `verb.i.5`)
    verbs: count(ONE, MAX_VERBS),
    memory: pipe(
      array(strictObject({ field: name, initial })),
      minLength(ONE),
      maxLength(MAX_MEMORY),
    ),
    // The body's memory marks the brain writes (its animation reads them), by index
    marks: uniqueList(name, NONE, MAX_MARKS),
    // The views the brain calls on the page, by index
    views: uniqueList(name, NONE, MAX_VIEWS),
    // The feed lines it speaks, by index
    lines: pipe(array(label), maxLength(MAX_LINES)),
    // The strike rows its `contact` verb resolves from its body, by index
    strikes: uniqueList(ref, NONE, MAX_STRIKES),
    // The module's other names, when the brain shares its module with another program (brainFrame joins them)
    shares: exactOptional(SharesSchema),
    // HA18 (0.114): a body that is no creature, posed by the brain
    body: exactOptional(BodySchema),
    // HA18 (0.114): the first `track` add slots' x and z ride the frame (`add.h.x`, `add.h.z`): a count, not all 16, since
    // the frame is tight (the Titan's 165 memory slots leave room for his 3 riders' positions only)
    track: exactOptional(count(ONE, MAX_ADDS)),
    // HA18 (0.115): the add slots the frame carries (`add.h.alive`, `add.h.hidden`), all 16 unsaid: a brain that
    // shares a module (Pine's Antler King, three thralls at most) keeps its frame to the adds it calls
    slots: exactOptional(count(ONE, MAX_ADDS)),
    // HA18 (0.114): the target's seat (`mounted`) and the `dismount` and `steed` verbs
    mount: exactOptional(literal(true)),
    // HA18 (0.114): the brain asks the host the ground's height under a point (the Titan: under the spear's point and
    // a charging rider): its projection declares ground-height queries the owner host serves, no field or channel
    ground: exactOptional(literal(true)),
    weather: exactOptional(strictObject({ strike: ref, clearing: ref })),
    // HA18 (0.114): a spreading cell field the brain lights and steps (the Titan's grass fire)
    field: exactOptional(strictObject(RowsSchema)),
    // HA18 (0.114): movers on their own wander laws, gated and stepped by the brain (the Titan's whirlwinds)
    movers: exactOptional(
      strictObject({ ...RowsSchema, count: count(ONE, MAX_MOVERS) }),
    ),
    // HA18 (0.114): a prompt the brain sizes and labels (the `tie` entry answers its press)
    prompt: exactOptional(
      strictObject({
        labels: pipe(array(label), minLength(ONE), maxLength(MAX_PROMPTS)),
      }),
    ),
    // HA18 (0.115): the brain arms and disarms its encounter itself, every fixed step (its `presence` entry): an
    // open-ground fight that stands when the target comes near, at night (Pine's Antler King)
    presence: exactOptional(literal(true)),
    // HA18 (0.115): the body's own decision row is the fight's to drive (its `decide` verb): told it fights, its
    // phase, restarted; its continuation rides the encounter's
    decision: exactOptional(literal(true)),
    // HA18 (0.115): the day clock's phase (`dayPhase`): a night patrol rides in its rows' phases
    day: exactOptional(literal(true)),
    // HA18 (0.115): the wind (`windX`, `windZ`): a wind elite's stoop drifts on it
    wind: exactOptional(literal(true)),
    // HA18 (0.116): its body is the elite roster's (a lair's pouncer, Nalati's Aqbars), stood at its lair and adopted,
    // so its encounter names no declared actor; no field
    elite: exactOptional(literal(true)),
    // HA18 (0.116): a howler elite (Nalati's Kokbori) reads its target's look, crouch and grass, and its last hit
    howler: exactOptional(literal(true)),
    // HA18 (0.118): a brain in a spawn-script guest's place (Pine's elites) reads the guest's reads (`script.*`), and
    // with `bank: 'guest'` draws the guest's own stream
    script: exactOptional(
      strictObject({ bank: exactOptional(literal('guest')) }),
    ),
    // HA18 (0.115): arrows its adds loose (`loose`, the `shot` entry, `aim`), flown by the host from its rows
    arrows: exactOptional(strictObject({ rows: ref })),
    // HA18 (0.115): the spawn variants its `add` verb stands, by spot (a patrol's rider and its captain); unsaid, an
    // add's spot is the encounter's own
    variants: exactOptional(uniqueList(ref, ONE, MAX_VARIANTS)),
  }),
  check(
    (row: Brain): boolean =>
      new Set(row.memory.map((slot: { field: string }): string => slot.field))
        .size === row.memory.length,
    'each memory field once',
  ),
  check(
    (row: Brain): boolean =>
      row.track === undefined || row.track <= (row.slots ?? MAX_ADDS),
    "a brain tracks no more adds than its frame's slots",
  ),
  check(
    (row: Brain): boolean =>
      joined(brainFields(row), row.shares?.fields).length <= MAX_NAMES &&
      joined(brainChannels(row), row.shares?.channels).length <= MAX_NAMES,
    'a brain fits a projection frame: 256 fields and 256 channels',
  ),
  check(
    (row: Brain): boolean =>
      row.shares === undefined ||
      row.shares.outputCapacity >=
        Math.min(
          MAX_OUTPUTS,
          row.memory.length + CALL_VERBS * (ONE + VERB_ARGS),
        ),
    // HA18 (0.115): the least a call needs, so a module whose room is shared (a batch's) can hold a brain: its moved
    // memory, a verb and `again`, which carries the rest into the same step
    "a shared module's output room holds the brain's memory, a verb and `again`",
  ),
  check(
    (row: Brain): boolean =>
      Math.abs(row.think / STEP - Math.round(row.think / STEP)) < 1e-9,
    'a think cadence is a whole number of fixed steps',
  ),
)

/** HA18 (0.113): the brain and floor fields, spread into an encounter row. */
const BRAIN_FIGHT_ENTRIES: BrainFightEntries = {
  brain: exactOptional(BrainSchema),
  floor: exactOptional(FloorSchema),
  // HA18 (0.118): an elite fight's own rows (`eliteFeature.ts`), so its fight needs no `actors/elites` row
  elite: exactOptional(EncounterEliteSchema),
}

/**
 * The brain's verbs, applied in the order written, in the step of the call. Verb `i` is channel `verb.i` (its id) and its
 * arguments `verb.i.1` to `verb.i.5`; the first unwritten `verb.i` ends the list. `contact` resolves the indexed strike from the body and, on a hit, hurts the
 * target for its damage and shoves it; `hazard` places a driven hazard this step; `wound` strikes the body itself.
 */
const BRAIN_VERBS: Readonly<{
  steer: 1
  attack: 2
  cancel: 3
  mark: 4
  yaw: 5
  place: 6
  hp: 7
  look: 8
  view: 9
  line: 10
  add: 11
  retire: 12
  contact: 13
  hazard: 14
  hazardOff: 15
  dash: 16
  pile: 17
  clear: 18
  drain: 19
  seal: 20
  wound: 21
  multiplier: 22
  hidden: 23
  again: 24
  focus: 25
  shield: 26
  ready: 27
  body: 28
  position: 29
  more: 30
  addMark: 31
  dismount: 32
  steed: 33
  bolt: 34
  sky: 35
  ignite: 36
  fieldStep: 37
  fieldOut: 38
  fieldClear: 39
  mover: 40
  moversStep: 41
  prompt: 42
  hold: 43
  record: 44
  toast: 45
  pose: 46
  heart: 47
  strike: 48
  arm: 49
  who: 50
  touch: 51
  player: 52
  decide: 53
  loose: 54
  aim: 55
  seatView: 56
  lift: 57
  path: 58
  offset: 59
}> = Object.freeze({
  // [yaw, speed, turn, 1 to keep the body's own yaw (HA18 0.115: a skid)]
  steer: 1,
  // [seconds]
  attack: 2,
  // []
  cancel: 3,
  // [mark index, value]
  mark: 4,
  // [yaw, 1 to turn the body's heading too (HA18 0.115, the wind elite: a flyer's steer reads its heading)]
  yaw: 5,
  // [x, z, yaw]
  place: 6,
  // [hp]: set it (a lock holds it, a clamp sets it)
  hp: 7,
  // [weight, 1 to look at the target now]
  look: 8,
  // [view index, how many numbers (0 to 8), the first three]: a page view is called with exactly that many
  view: 9,
  // [line index]
  line: 10,
  // [add spot, x, z, yaw]: its handle is the count of adds stood before it (HA18 0.115: with `slots`, the lowest free
  // one); a fifth number 1 stands it quiet (a roster brain's borrowed rider: the host draws it as its rows' quiet one)
  add: 11,
  // [add handle, or -1 for the body; 1 to forget a hidden add without retiring it]
  retire: 12,
  // [strike index, damage, shove speed]
  contact: 13,
  // [hazard index, x, z, radius]
  hazard: 14,
  // [hazard index, 1 to re-arm a once hazard]
  hazardOff: 15,
  // [x speed, z speed, seconds]: the target's dash
  dash: 16,
  // [x, z, radius, rise, cap]: arena-local, on the floor
  pile: 17,
  // []
  clear: 18,
  // [dt, rate]
  drain: 19,
  // [0 | 1]
  seal: 20,
  // [damage]: at the body's head, from above
  wound: 21,
  // [k]: the hit entry's answer
  multiplier: 22,
  // [0 | 1]
  hidden: 23,
  // [stage]: apply what this call wrote, then call the same entry again with `stage` in its input, so a host
  // effect that draws the shared stream (a body standing) falls between the brain's own draws as the law had it
  again: 24,
  // [x, y, z]: where the intro's camera looks (else the body's head)
  focus: 25,
  // [0 | 1]: the fight's bar shimmers as shielded, until the next
  shield: 26,
  // [floor height]: the body is shown and footed there (a reset)
  ready: 27,
  // [x, z]: stand the body there if it is missing or fallen (a fallen one retires first), and bind it to the
  // brain; the host's own spawn, so a reset calls it, then `again`, before its draws
  body: 28,
  // [x, z]: the body's x and z written, nothing else (a bound)
  position: 29,
  // [up to five numbers]: the numbers past the third of the view written just before it
  more: 30,
  // HA18 (0.114), the Titan's pieces. [add handle, mark index, value]: an add's memory mark (its steering reads it)
  addMark: 31,
  // []: the target is thrown from the saddle (`mount`)
  dismount: 32,
  // [amount]: the target's mount's steadiness moves by it, never under 0 (`mount`)
  steed: 33,
  // [x, z]: a bolt from the sky there: the weather's strike event, its flash, the wildlife told (`weather`)
  bolt: 34,
  // []: the weather is forced to its clearing (`weather`)
  sky: 35,
  // [x, z]: the field's cell there is lit (`field`)
  ignite: 36,
  // [live, dt]: the field spreads on the step's seconds (live 1), senses the target on a decision dt (strike, mount)
  fieldStep: 37,
  // []: the field is put out, every burning cell burnt black
  fieldOut: 38,
  // []: the field is cleared, nothing burnt
  fieldClear: 39,
  // [mover, shown, ease]: a mover is shown (1) or not, at an ease (`movers`)
  mover: 40,
  // [live, dt]: the shown movers step (live 1) and think on a decision dt; one that touches the target strikes it
  moversStep: 41,
  // [radius, label]: the prompt's reach and its label by index (`prompt`)
  prompt: 42,
  // [x, z]: the target is moved to x, z through its motor (a boundary's hold)
  hold: 43,
  // []: the encounter's record is kept: its kill and its feat
  record: 44,
  // [line]: a line by index, toasted to the target
  toast: 45,
  // [channel, value]: a posed body's pose channel by index (`body`)
  pose: 46,
  // [open]: the posed body's weak point open (1), shut (0) or no target at all (-1: not fighting, hidden, won)
  heart: 47,
  // [strike index, x, y, z, damage]: the strike row by index (`strikes`) lands on the target from that point, if its
  // shape and cover let it; a `more` after it carries [line index (the target's toast), 1 to throw the target from
  // the saddle when it lands (`mount`)]
  strike: 48,
  // [on, disarm first]: the encounter armed (on 1; disarmed first when the second is 1) or disarmed (0): a brain with a
  // `prompt` is armed by its press, as its `tie` entry and its boundary decide (the encounter answers it itself); a
  // brain with `presence` arms by its `presence` entry
  arm: 49,
  // HA18 (0.115), the ground law's pieces. [0 the body, or an add's handle + 1]: the body verbs after it (steer, attack,
  // cancel, look, yaw, position, mark) move that body, until the next `who` or the call's end
  who: 50,
  // [strike index or -1, the body (0) or an add's handle + 1, a memory slot's index + 1 or 0, damage or -1, flags]:
  // the strike row by index lands on the target from that body if its shape, cover and reach let it, and the body
  // deals the damage (-1: the row's own) as its own blow; whether it landed is written to the memory slot. Strike -1
  // is a bare blow, no contact asked. Flags: 1 through walls, 2 the target's footing asked (a jump dodges), 4 ask
  // only (no blow), 8 from the point a `more` carries. A `more` after it carries the shape's numbers: a ring's
  // radius; a lane's ends [x0, z0, x1, z1]; with flag 8 the point [x, y, z]
  touch: 51,
  // [1 knocked toward x, z at speed; 2 its x and z set]: the target
  player: 52,
  // [0 restart, 1 fighting (value 1 or 0), 2 its phase; value]: the body's decision row (`decision`)
  decide: 53,
  // HA18 (0.115), the timed and elite fights' pieces. [add handle]: that add looses an arrow from its seat (`arrows`):
  // the host asks the `shot` entry for its aim, flies it and lands its contact on the target
  loose: 54,
  // [x, y, z]: the `shot` entry's answer, the arrow's direction
  aim: 55,
  // [view index, add handle]: the page view called with that add's seat (x, y, z), as the brain's rows place it
  seatView: 56,
  // [height]: the body `who` names stands at that height (a flyer's), its ground follow off
  lift: 57,
  // HA18 (0.116), the elites' pieces. [x, z, every, speed, turn]: the body steers to x, z along the host's own path
  // (its navigation, planned again once the goal moves or `every` seconds pass), at that speed and turn
  path: 58,
  // [metres, ease]: the body's height over its ground (a leap's arc, a ledge it stands on): eased toward it by `ease`
  // (0 to 1), or set when `ease` is under 0
  offset: 59,
})

/**
 * A brain's program as a product ships it: an `actors/return-scripts` module row (no names; a v2 project module's
 * names live in its frame). The brain fixes that frame, so the module row is all a check (and the engine) needs.
 */
type BrainProgram = Readonly<{
  abi: unknown
  lane: unknown
  pages: unknown
  ioBytes: unknown
}>

/** One call's output room: every memory slot and each verb's six channels, up to the frame's 128. */
function brainOutputs(brain: Readonly<Brain>): number {
  return Math.min(
    MAX_OUTPUTS,
    brain.memory.length + brain.verbs * (ONE + VERB_ARGS),
  )
}

/**
 * A brain's projection frame: its fields (`brainFields`), the entries as signals, its channels
 * (`brainChannels`) and its output room, joined with `shares` when the brain shares its module (a projection
 * numbers each list in code-unit order), its ground-height queries when it has `ground`, and the shared module's batch
 * (HA18 0.115). The module a brain names is compiled to exactly this frame; the engine stands the program from it and
 * the module row.
 */
function brainFrame(brain: Readonly<Brain>): {
  fields: string[]
  signals: string[]
  channels: string[]
  outputCapacity: number
  queries?: ['groundHeight']
  batch?: ReturnProjectionV2Batch
} {
  const { shares } = brain
  return {
    fields: joined(brainFields(brain), shares?.fields),
    signals: joined(brainEntries(brain), shares?.signals),
    channels: joined(brainChannels(brain), shares?.channels),
    outputCapacity: shares?.outputCapacity ?? brainOutputs(brain),
    ...(brain.ground === true
      ? { queries: ['groundHeight'] as ['groundHeight'] }
      : {}),
    ...(shares?.batch === undefined ? {} : { batch: shares.batch }),
  }
}

/** The I/O bytes of a brain's frame at a module's pages, if it fits them. */
function frameBytes(brain: Readonly<Brain>, pages: number): number | undefined {
  try {
    const frame = brainFrame(brain)
    return returnProjectionV2Layout(
      frame.fields.length,
      pages,
      frame.outputCapacity,
      undefined,
      frame.queries,
      frame.batch,
    ).bytes
  } catch {
    return undefined
  }
}

/**
 * Whether a brain's program (an `actors/return-scripts` row by id) is a v2 project module compiled to the brain's
 * frame: its I/O bytes are the projection layout of the brain's fields at its pages and output room.
 */
function brainProgramErrors(
  where: string,
  brain: Readonly<Brain> | undefined,
  programs: ReadonlyMap<string, BrainProgram> | undefined,
): string[] {
  if (brain === undefined || programs === undefined) {
    return []
  }
  const row = programs.get(brain.program)
  if (row === undefined) {
    return [
      `${where} brain program ${brain.program} is a declared return script`,
    ]
  }
  if (
    row.abi !== ONE + ONE ||
    row.lane !== 'project' ||
    typeof row.pages !== 'number'
  ) {
    return [`${where} brain program is a v2 project module`]
  }
  return frameBytes(brain, row.pages) === row.ioBytes
    ? []
    : [`${where} brain program is compiled to its brain's frame`]
}

/**
 * Whether a brain names no more strikes than the file has rows for (cross-section). HA18 (0.118, lane pine-elites-4):
 * a `script` brain's strikes are its spawn-script guest's own (the program's `strikes`, each with its inline row), which
 * the engine resolves from the guest's rows, so the file's strike rows do not hold them.
 */
function brainStrikeErrors(
  where: string,
  brain: Readonly<Brain> | undefined,
  strikes: ReadonlySet<string> | undefined,
): string[] {
  if (
    brain === undefined ||
    strikes === undefined ||
    brain.script !== undefined
  ) {
    return []
  }
  return brain.strikes
    .filter((id: string): boolean => !strikes.has(id))
    .map((id: string): string => `${where} brain strike ${id}`)
}

export {
  addSlots,
  BRAIN_ENTRIES,
  brainEntries,
  BRAIN_FIELDS,
  BRAIN_FIGHT_ENTRIES,
  BRAIN_VERBS,
  brainChannels,
  brainFields,
  brainFrame,
  brainProgramErrors,
  brainStrikeErrors,
  SCRIPT_FIELDS,
}
export type {
  Brain,
  BrainArrows,
  BrainBody,
  BrainNoBody,
  BrainFight,
  BrainProgram,
  BrainRows,
  BrainScript,
  BrainWeather,
  Floor,
  Raised,
}
