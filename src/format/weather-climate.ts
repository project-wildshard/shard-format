// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, typescript/consistent-type-definitions, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; the climate's parts read as one; part entries are type aliases (valibot entries need an index signature); a valibot schema nests its pipes
/**
 * HOST-AUDIT HA9 (G3): one weather. A plain `world/weather` row (states that follow each other, five built-in
 * channels: overcast, rain, wet, wind, fog) gains an optional `climate`, which holds everything else weather does:
 *
 * - **channels**: declared channels past the built-in five (dust, mist, a lightning flash ...): a rest value, a range in
 *   the channel's own units (0 to 1 when absent), an ease rate, and optionally the `world/days` sky named key whose
 *   weight it writes (G2's one blend stack). Every channel, built-in or declared, is a look input a material graph
 *   binds as `{ day: 'weather.<id>' }` (wetness on every material). A channel eases exponentially at `ease` per
 *   second, or by `ease` units a second with `easing: 'linear'`; one with a `field` also writes a declared host f64
 *   state field each frame, which whatever follows that field reads (light emitters, painted looks, graphs).
 * - **values**: each state's value per declared channel (rest when absent).
 * - **odds**: weighted next states, replacing a state's one `next` where given.
 * - **cells**: local cells over the global state: a circle or box, a soft edge, an optional height band, a drift, the
 *   global states they appear in and the curtain the engine draws round them. A cell's state is the state inside it.
 * - **holds**: while a flag condition holds (a declared public bool state field, or a quest's flags), force a state, a
 *   cell's state or channel values; for each state, cell or channel, the highest priority hold that forces it wins. A
 *   quest or a boss fight sets the flag.
 * - **strikes**: struck events in some states (every few seconds, round the player): the event `weather:strike` at
 *   its x, z, a native hit (`hit`, a `rows.strikes` row), a push, a flash channel, and whether cover stops it.
 * - **wind**: one wind vector the movement and the bodies read, its gusts and how hard it pushes.
 * - **lifts**: upright columns of rising air in some states (gliders and boards ride them).
 * - **cover**: where rain and strikes stop: the shelter of placed `models/library` rows (`shelter`: roofs and crowns)
 *   and the `world/tags` volumes with the named tags, baked into a cover map of `cell` metres.
 *
 * The engine raises `weather:state` when the state changes. Renderer-neutral: metres, seconds, radians. Plain data and
 * checks, no three.js.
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
  pipe,
  record,
  regex,
  strictObject,
  strictTuple,
  string,
  union,
  unknown,
} from 'valibot'

import { isJsonData } from './json.ts'
import {
  ClimateProgramSchema,
  programNames,
} from './weather-climate-program.ts'

import type { ClimateProgram } from './weather-climate-program.ts'
import type { GenericSchema } from 'valibot'

/** The events the engine raises (Codex HA9 r1): `weather:state` with the new state (and the cell, for a cell's state),
 * `weather:strike` at the strike's `[x, z]` with the strike row that fell. Shard WASM listens to set holds or spawn. */
const WEATHER_EVENTS = {
  state: 'weather:state',
  strike: 'weather:strike',
} as const
/** The `weather:state` payload. */
type WeatherStateEvent = { row: string; state: string; cell?: string }
/** The `weather:strike` payload. */
type WeatherStrikeEvent = { row: string; strike: string; at: XZ }

/** The channels every plain weather row carries in its states' `numbers`. */
const WEATHER_CHANNELS = ['overcast', 'rain', 'wet', 'wind', 'fog'] as const

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_CHANNELS = 24
const MAX_CELLS = 32
const MAX_HOLDS = 128
const MAX_STRIKES = 16
const MAX_LIFTS = 64
const MAX_ODDS = 256
const MAX_FLAGS = 64
const MAX_TAGS = 16
const MAX_RINGS = 4
const MAX_PRIORITY = 99
const MAX_DISTANCE = 100_000
const MAX_SECONDS = 86_400
const MAX_SPEED = 1000
const MAX_RATE = 1000
const MAX_WEIGHT = 1000
const MIN_COVER_CELL = 0.25
const MIN_EVERY = 0.1
/** The keys a parsed record drops without a word. */
const HIDDEN_KEYS: ReadonlySet<string> = new Set([
  'constructor',
  'prototype',
  '__proto__',
])
const MAX_COVER_CELL = 8
const HALF_TURNS = 2
const TURN = Math.PI * HALF_TURNS
/** A declared channel's id: lower case, digits and dashes. */
/** A declared channel's id: lower case, digits and dashes; never a word an object's own keys hide (Codex HA9 r1), nor
 * `x0`, `x1`, `z0`, `z1`, which cell bounds read as a rectangle in any value map (Codex HA9 r3). */
const CHANNEL_ID =
  /^(?!constructor$|prototype$|[xz][01]$)[a-z][a-z0-9-]{0,31}$/u
const ID = /^[a-z][a-zA-Z0-9.:-]*$/u
/** A declared state field's name (HA9: the field a channel writes). */
const FIELD_NAME = /^[a-z][a-z0-9.-]{0,127}$/u

type XZ = [number, number]
type Range = [number, number]

type WeatherChannel = {
  id: string
  rest: number
  range?: Range
  ease?: number
  easing?: 'linear'
  field?: string
  sky?: string
}
type WeatherOdds = { from: string; to: string; weight: number }
type WeatherCellShape =
  | { kind: 'circle'; radius: number }
  | { kind: 'box'; half: XZ; yaw?: number }
type WeatherCell = {
  id: string
  state: string
  at: XZ
  shape: WeatherCellShape
  edge: number
  height?: Range
  drift?: { velocity: XZ; bound?: number }
  states?: string[]
  curtain?: { rings: number; height?: number }
}
type WeatherCondition = {
  all?: string[]
  any?: string[]
  none?: string[]
  count?: { of: string[]; atLeast: number }
}
type WeatherHold = {
  id: string
  while: WeatherCondition
  quest?: string
  state?: string
  cell?: string
  values?: Record<string, number>
  priority: number
}
type WeatherStrike = {
  id: string
  states: string[]
  every: Range
  radius: number
  reach: number
  hit?: string
  push?: { speed: number; up?: number }
  flash?: string
  sheltered: boolean
}
type WeatherWind = {
  direction: number
  speed: Range
  gust?: { every: Range; strength: number }
  push: number
}
type WeatherLift = {
  id: string
  at: XZ
  radius: number
  height: Range
  speed: number
  states?: string[]
}
type WeatherCover = { cell: number; models: boolean; volumes?: string[] }
/** A plain weather row's `climate`. */
type WeatherClimate = {
  channels?: WeatherChannel[]
  values?: Record<string, Record<string, number>>
  odds?: WeatherOdds[]
  cells?: WeatherCell[]
  holds?: WeatherHold[]
  strikes?: WeatherStrike[]
  wind?: WeatherWind
  lifts?: WeatherLift[]
  cover?: WeatherCover
  program?: ClimateProgram
}

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}
function whole(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), integer(), minValue(least), maxValue(most))
}
function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}
function namesUnique(values: string[]): boolean {
  return unique(values)
}
function ordered(range: Range): boolean {
  const [low, high] = range
  return low <= high
}

/** A channel's value fits its range (0 to 1 when it has none). */
function inRange(channel: Readonly<WeatherChannel>, value: number): boolean {
  const [low, high] = channel.range ?? [NONE, ONE]
  return value >= low && value <= high
}

/** Every flag a condition names. */
function conditionFlags(row: Readonly<WeatherCondition>): string[] {
  return [
    ...(row.all ?? []),
    ...(row.any ?? []),
    ...(row.none ?? []),
    ...(row.count?.of ?? []),
  ]
}

/** Each declared channel's row by id, with the built-in five as 0-to-1 channels. */
function channelTable(
  climate: Readonly<WeatherClimate>,
): Map<string, WeatherChannel> {
  return new Map<string, WeatherChannel>([
    ...WEATHER_CHANNELS.map((name: string): [string, WeatherChannel] => [
      name,
      { id: name, rest: NONE },
    ]),
    ...(climate.channels ?? []).map(
      (row: WeatherChannel): [string, WeatherChannel] => [row.id, row],
    ),
  ])
}

/** Each state the odds leave has some weight to go on (Codex HA9 r1). */
function oddsLeave(climate: WeatherClimate): boolean {
  const totals = new Map<string, number>()
  for (const row of climate.odds ?? []) {
    totals.set(row.from, (totals.get(row.from) ?? NONE) + row.weight)
  }
  return [...totals.values()].every((total: number): boolean => total > NONE)
}

/** Each value a state or a hold writes names a channel and fits its range; a strike's flash is a channel. */
function channelValuesFit(climate: WeatherClimate): boolean {
  const table = channelTable(climate)
  const fits = (values: Readonly<Record<string, number>>): boolean =>
    Object.entries(values).every(([name, value]: [string, number]): boolean => {
      const channel = table.get(name)
      return channel !== undefined && inRange(channel, value)
    })
  return (
    Object.values(climate.values ?? {}).every(
      (values: Readonly<Record<string, number>>): boolean => fits(values),
    ) &&
    (climate.holds ?? []).every(
      (hold: WeatherHold): boolean =>
        hold.values === undefined || fits(hold.values),
    ) &&
    (climate.strikes ?? []).every(
      (strike: WeatherStrike): boolean =>
        strike.flash === undefined || table.has(strike.flash),
    )
  )
}

const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const real = bounded(-MAX_DISTANCE, MAX_DISTANCE)
const metres = bounded(NONE, MAX_DISTANCE)
const share = bounded(NONE, ONE)
const xz: GenericSchema<XZ, XZ> = strictTuple([real, real])
const span: GenericSchema<Range, Range> = pipe(
  strictTuple([real, real]),
  check(ordered, 'a range runs low to high'),
)
/** A recurring interval: it never comes round in no time (Codex HA9 r1). */
const every: GenericSchema<Range, Range> = pipe(
  strictTuple([
    bounded(MIN_EVERY, MAX_SECONDS),
    bounded(MIN_EVERY, MAX_SECONDS),
  ]),
  check(ordered, 'a range runs low to high'),
)
const ids = (most: number): GenericSchema<string[], string[]> =>
  pipe(
    array(id),
    minLength(ONE),
    maxLength(most),
    check(namesUnique, 'ids are unique'),
  )
const flags = pipe(array(id), maxLength(MAX_FLAGS))

/** Channel values by channel id. A channel id is never `constructor` or `prototype`, keys a parsed record drops. */
const channelValues: GenericSchema<
  Record<string, number>,
  Record<string, number>
> = record(
  pipe(string(), regex(CHANNEL_ID)),
  bounded(-MAX_DISTANCE, MAX_DISTANCE),
)
const WeatherChannelSchema: GenericSchema<WeatherChannel, WeatherChannel> =
  pipe(
    strictObject({
      id: pipe(string(), regex(CHANNEL_ID)),
      rest: bounded(-MAX_DISTANCE, MAX_DISTANCE),
      range: exactOptional(span),
      ease: exactOptional(bounded(NONE, MAX_RATE)),
      easing: exactOptional(literal('linear')),
      field: exactOptional(pipe(string(), regex(FIELD_NAME))),
      sky: exactOptional(pipe(string(), minLength(ONE), maxLength(MAX_ID))),
    }),
    check(
      (row: WeatherChannel): boolean =>
        row.easing === undefined || row.ease !== undefined,
      'a linear channel names its ease',
    ),
    check(
      (row: WeatherChannel): boolean =>
        !(WEATHER_CHANNELS as readonly string[]).includes(row.id),
      'a declared channel is not one of the built-in five',
    ),
    check(
      (row: WeatherChannel): boolean => inRange(row, row.rest),
      'a channel rests inside its range',
    ),
  )
const WeatherCellSchema: GenericSchema<WeatherCell, WeatherCell> = strictObject(
  {
    id,
    state: id,
    at: xz,
    shape: union([
      strictObject({ kind: literal('circle'), radius: metres }),
      strictObject({
        kind: literal('box'),
        half: strictTuple([metres, metres]),
        yaw: exactOptional(bounded(-TURN, TURN)),
      }),
    ]),
    edge: metres,
    height: exactOptional(span),
    drift: exactOptional(
      strictObject({
        velocity: strictTuple([
          bounded(-MAX_SPEED, MAX_SPEED),
          bounded(-MAX_SPEED, MAX_SPEED),
        ]),
        bound: exactOptional(metres),
      }),
    ),
    states: exactOptional(ids(MAX_ODDS)),
    curtain: exactOptional(
      strictObject({
        rings: whole(ONE, MAX_RINGS),
        height: exactOptional(metres),
      }),
    ),
  },
)
const ConditionSchema: GenericSchema<WeatherCondition, WeatherCondition> = pipe(
  strictObject({
    all: exactOptional(flags),
    any: exactOptional(flags),
    none: exactOptional(flags),
    count: exactOptional(
      strictObject({ of: flags, atLeast: whole(NONE, MAX_FLAGS) }),
    ),
  }),
  check(
    (row: WeatherCondition): boolean => conditionFlags(row).length > NONE,
    'a hold reads at least one flag',
  ),
)
const WeatherHoldSchema: GenericSchema<WeatherHold, WeatherHold> = pipe(
  strictObject({
    id,
    while: ConditionSchema,
    quest: exactOptional(id),
    state: exactOptional(id),
    cell: exactOptional(id),
    values: exactOptional(channelValues),
    priority: whole(NONE, MAX_PRIORITY),
  }),
  check(
    (row: WeatherHold): boolean =>
      row.state !== undefined || Object.keys(row.values ?? {}).length > NONE,
    'a hold forces a state or some channel values',
  ),
  check(
    (row: WeatherHold): boolean =>
      row.cell === undefined ||
      (row.state !== undefined && row.values === undefined),
    "a cell's hold forces the cell's state only",
  ),
)
const WeatherStrikeSchema: GenericSchema<WeatherStrike, WeatherStrike> =
  strictObject({
    id,
    states: ids(MAX_ODDS),
    every,
    radius: metres,
    reach: metres,
    hit: exactOptional(id),
    push: exactOptional(
      strictObject({
        speed: bounded(NONE, MAX_SPEED),
        up: exactOptional(bounded(NONE, MAX_SPEED)),
      }),
    ),
    flash: exactOptional(pipe(string(), regex(CHANNEL_ID))),
    sheltered: boolean(),
  })
const WeatherWindSchema: GenericSchema<WeatherWind, WeatherWind> = strictObject(
  {
    direction: bounded(-TURN, TURN),
    speed: pipe(
      strictTuple([bounded(NONE, MAX_SPEED), bounded(NONE, MAX_SPEED)]),
      check(ordered, 'a range runs low to high'),
    ),
    gust: exactOptional(strictObject({ every, strength: share })),
    push: share,
  },
)
const WeatherLiftSchema: GenericSchema<WeatherLift, WeatherLift> = strictObject(
  {
    id,
    at: xz,
    radius: metres,
    height: span,
    speed: bounded(NONE, MAX_SPEED),
    states: exactOptional(ids(MAX_ODDS)),
  },
)

function rowIds(rows: readonly Readonly<{ id: string }>[]): boolean {
  return unique(rows.map((row: Readonly<{ id: string }>): string => row.id))
}
function channelsUnique(rows: WeatherChannel[]): boolean {
  return rowIds(rows)
}
function cellsUnique(rows: WeatherCell[]): boolean {
  return rowIds(rows)
}
function holdsUnique(rows: WeatherHold[]): boolean {
  return rowIds(rows)
}
function strikesUnique(rows: WeatherStrike[]): boolean {
  return rowIds(rows)
}
function liftsUnique(rows: WeatherLift[]): boolean {
  return rowIds(rows)
}

/** HA9: a plain weather row's `climate`. */
/** Whether no key anywhere in the value is one a parsed record drops unseen (Codex HA9 r2). */
function noHiddenKeys(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) {
    return true
  }
  return Object.entries(input).every(
    ([key, child]: [string, unknown]): boolean =>
      !HIDDEN_KEYS.has(key) && noHiddenKeys(child),
  )
}

/** HA9: a program's channels are the built-in five or the climate's declared ones. */
function programChannelsKnown(climate: Readonly<WeatherClimate>): boolean {
  if (climate.program === undefined) {
    return true
  }
  const known = new Set<string>([
    ...WEATHER_CHANNELS,
    ...(climate.channels ?? []).map(
      (channel: Readonly<WeatherChannel>): string => channel.id,
    ),
  ])
  return programNames(climate.program, 'channel').every((at: string): boolean =>
    known.has(at),
  )
}
/** The climate's shape and cross-checks (what the format lock reads); `WeatherClimateSchema` checks raw keys first. */
const WeatherClimateShapeSchema: GenericSchema<WeatherClimate, WeatherClimate> =
  pipe(
    strictObject({
      channels: exactOptional(
        pipe(
          array(WeatherChannelSchema),
          maxLength(MAX_CHANNELS),
          check(channelsUnique, 'channel ids are unique'),
        ),
      ),
      values: exactOptional(record(id, channelValues)),
      odds: exactOptional(
        pipe(
          array(
            strictObject({
              from: id,
              to: id,
              weight: bounded(NONE, MAX_WEIGHT),
            }),
          ),
          maxLength(MAX_ODDS),
        ),
      ),
      cells: exactOptional(
        pipe(
          array(WeatherCellSchema),
          maxLength(MAX_CELLS),
          check(cellsUnique, 'cell ids are unique'),
        ),
      ),
      holds: exactOptional(
        pipe(
          array(WeatherHoldSchema),
          maxLength(MAX_HOLDS),
          check(holdsUnique, 'hold ids are unique'),
        ),
      ),
      strikes: exactOptional(
        pipe(
          array(WeatherStrikeSchema),
          maxLength(MAX_STRIKES),
          check(strikesUnique, 'strike ids are unique'),
        ),
      ),
      wind: exactOptional(WeatherWindSchema),
      lifts: exactOptional(
        pipe(
          array(WeatherLiftSchema),
          maxLength(MAX_LIFTS),
          check(liftsUnique, 'lift ids are unique'),
        ),
      ),
      program: exactOptional(ClimateProgramSchema),
      cover: exactOptional(
        strictObject({
          cell: bounded(MIN_COVER_CELL, MAX_COVER_CELL),
          models: boolean(),
          volumes: exactOptional(
            pipe(
              array(id),
              maxLength(MAX_TAGS),
              check(namesUnique, 'tags are unique'),
            ),
          ),
        }),
      ),
    }),
    check(
      channelValuesFit,
      'a channel value is a declared channel, inside its range',
    ),
    check(oddsLeave, 'the odds out of a state weigh more than nothing'),
    check(
      programChannelsKnown,
      'a program reads and writes built-in or declared channels',
    ),
  )
/** Whether a raw value map is an object (a record turns a list into an empty object). */
function isMap(value: unknown): boolean {
  return (
    value === undefined ||
    (typeof value === 'object' && value !== null && !Array.isArray(value))
  )
}

/** Codex HA9 r3: the climate's state values, each state's values and each hold's values are objects, raw. */
function mapsAreObjects(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) {
    return true
  }
  const values: unknown = 'values' in input ? input.values : undefined
  const holds: unknown = 'holds' in input ? input.holds : undefined
  return (
    isMap(values) &&
    Object.values(values ?? {}).every((state: unknown): boolean =>
      isMap(state),
    ) &&
    (!Array.isArray(holds) ||
      holds.every(
        (hold: unknown): boolean =>
          typeof hold !== 'object' ||
          hold === null ||
          !('values' in hold) ||
          isMap(hold.values),
      ))
  )
}

/** The climate: its keys checked raw first, so a value map never loses a `constructor` or `prototype` key unseen. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the raw check reads before the shape, which types it
const WeatherClimateSchema = pipe(
  unknown(),
  // Codex HA9 r3: plain JSON first, so the scan meets no getter, cycle or depth past the bound
  check(
    (input: unknown): boolean => isJsonData(input) && noHiddenKeys(input),
    'plain JSON with no key named constructor, prototype or __proto__',
  ),
  check(mapsAreObjects, 'channel values are objects, never lists'),
  WeatherClimateShapeSchema,
) as unknown as GenericSchema<WeatherClimate, WeatherClimate>

// ---------------------------------------------------------------------------------------------------------------
// Rules

/** What a climate's names are checked against, from the rest of the file. */
interface ClimateContext {
  /** The weather row's own state ids. */
  readonly states: readonly string[]
  /** The `world/days` sky named keys a weather channel may weigh (`from: 'weather'`). */
  readonly weatherKeys: readonly string[]
  /** The declared public bool state fields, as `<scope>.<name>`. */
  readonly flags: readonly string[]
  /** The `rows.strikes` ids. */
  readonly strikes: readonly string[]
  /** The `world/tags` tag ids. */
  readonly tags: readonly string[]
  /** The quest ids (undefined: the file declares no quest table, so no quest is checked). */
  readonly quests: QuestBook | undefined
  /** The declared host f64 shared state fields a channel may write (undefined: not checked). */
  readonly fields?: readonly string[]
}
/** The file's quest table: its quest ids and its flags (Codex HA9 r1). A hold on a quest the table declares reads only
 * its flags; a quest the table does not name (a quest page's own) is not checked here. */
type QuestBook = Readonly<{ ids: readonly string[]; flags: readonly string[] }>

/** HA9: the states a climate's program reads. */
function programStates(climate: Readonly<WeatherClimate>): [string, string][] {
  return climate.program === undefined
    ? []
    : programNames(climate.program, 'state').map(
        (name: string): [string, string] => ['program', name],
      )
}

/** The state ids a climate names that are not the row's. */
function stateErrors(
  where: string,
  climate: Readonly<WeatherClimate>,
  states: ReadonlySet<string>,
): string[] {
  const named = [
    ...Object.keys(climate.values ?? {}).map(
      (name: string): [string, string] => ['values', name],
    ),
    ...(climate.odds ?? []).flatMap(
      (row: Readonly<WeatherOdds>): [string, string][] => [
        ['odds', row.from],
        ['odds', row.to],
      ],
    ),
    ...(climate.cells ?? []).flatMap(
      (row: Readonly<WeatherCell>): [string, string][] =>
        [row.state, ...(row.states ?? [])].map(
          (name: string): [string, string] => [`cell ${row.id}`, name],
        ),
    ),
    ...(climate.holds ?? []).flatMap(
      (row: Readonly<WeatherHold>): [string, string][] =>
        row.state === undefined ? [] : [[`hold ${row.id}`, row.state]],
    ),
    ...(climate.strikes ?? []).flatMap(
      (row: Readonly<WeatherStrike>): [string, string][] =>
        row.states.map((name: string): [string, string] => [
          `strike ${row.id}`,
          name,
        ]),
    ),
    ...(climate.lifts ?? []).flatMap(
      (row: Readonly<WeatherLift>): [string, string][] =>
        (row.states ?? []).map((name: string): [string, string] => [
          `lift ${row.id}`,
          name,
        ]),
    ),
    ...programStates(climate),
  ]
  return named
    .filter(([, name]: readonly [string, string]): boolean => !states.has(name))
    .map(
      ([at, name]: readonly [string, string]): string =>
        `${where} ${at}: ${name} is not a state of the row`,
    )
}

/** One hold's cell. */
function holdCellErrors(
  where: string,
  hold: Readonly<WeatherHold>,
  cells: ReadonlySet<string>,
): string[] {
  return hold.cell === undefined || cells.has(hold.cell)
    ? []
    : [
        `${where} hold ${hold.id}: cell ${hold.cell} is not a cell of the climate`,
      ]
}

/** One hold's quest, or the state fields its flags name. */
function holdFlagErrors(
  where: string,
  hold: Readonly<WeatherHold>,
  known: Readonly<{
    flags: ReadonlySet<string>
    quests: QuestBook | undefined
  }>,
): string[] {
  if (hold.quest !== undefined) {
    const book = known.quests
    if (book === undefined || !book.ids.includes(hold.quest)) {
      return []
    }
    return conditionFlags(hold.while)
      .filter((flag: string): boolean => !book.flags.includes(flag))
      .map(
        (flag: string): string =>
          `${where} hold ${hold.id}: ${flag} is not a quest flag`,
      )
  }
  return conditionFlags(hold.while)
    .filter((flag: string): boolean => !known.flags.has(flag))
    .map(
      (flag: string): string =>
        `${where} hold ${hold.id}: ${flag} is no declared public bool state field`,
    )
}

/** Each hold's cell, quest and flags. */
function holdErrors(
  where: string,
  climate: Readonly<WeatherClimate>,
  context: Readonly<ClimateContext>,
): string[] {
  const cells = new Set(
    (climate.cells ?? []).map((row: Readonly<WeatherCell>): string => row.id),
  )
  const known = { flags: new Set(context.flags), quests: context.quests }
  const errors: string[] = []
  for (const hold of climate.holds ?? []) {
    errors.push(
      ...holdCellErrors(where, hold, cells),
      ...holdFlagErrors(where, hold, known),
    )
  }
  return errors
}

/** HA9: a channel's `field` is a declared host f64 shared state field, written by one channel only. */
function fieldErrors(
  where: string,
  climate: Readonly<WeatherClimate>,
  context: Readonly<ClimateContext>,
): string[] {
  const declared =
    context.fields === undefined ? undefined : new Set(context.fields)
  const written = (climate.channels ?? []).flatMap(
    (row: Readonly<WeatherChannel>): string[] =>
      row.field === undefined ? [] : [row.field],
  )
  return [
    ...(declared === undefined
      ? []
      : written
          .filter((field: string): boolean => !declared.has(field))
          .map(
            (field: string): string =>
              `${where}: field ${field} is no declared host f64 shared state field`,
          )),
    ...(unique(written) ? [] : [`${where}: two channels write one field`]),
  ]
}

/** A strike's hit, a channel's sky key and the cover's tags. */
function nameErrors(
  where: string,
  climate: Readonly<WeatherClimate>,
  context: Readonly<ClimateContext>,
): string[] {
  const hits = new Set(context.strikes)
  const keys = new Set(context.weatherKeys)
  const tags = new Set(context.tags)
  return [
    ...(climate.strikes ?? [])
      .filter(
        (row: Readonly<WeatherStrike>): boolean =>
          row.hit !== undefined && !hits.has(row.hit),
      )
      .map(
        (row: Readonly<WeatherStrike>): string =>
          `${where} strike ${row.id}: hit ${String(row.hit)} is not a rows.strikes row`,
      ),
    ...(climate.channels ?? [])
      .filter(
        (row: Readonly<WeatherChannel>): boolean =>
          row.sky !== undefined && !keys.has(row.sky),
      )
      .map(
        (row: Readonly<WeatherChannel>): string =>
          `${where} channel ${row.id}: sky ${String(row.sky)} is no world/days sky named key from weather`,
      ),
    ...fieldErrors(where, climate, context),
    ...(climate.cover?.volumes ?? [])
      .filter((tag: string): boolean => !tags.has(tag))
      .map(
        (tag: string): string =>
          `${where} cover: tag ${tag} is not declared in world/tags`,
      ),
  ]
}

/** The checks across the file for one weather row's climate: every state it names is the row's, a hold's flags are
 * declared public bool state fields (or its quest's flags), a strike's hit is a `rows.strikes` row, a channel's sky key
 * is a `world/days` named key from weather, a cover tag is declared. */
function weatherClimateRules(
  row: Readonly<{ id: string; climate?: WeatherClimate }>,
  context: Readonly<ClimateContext>,
): string[] {
  const { climate } = row
  if (climate === undefined) {
    return []
  }
  const where = `world/weather ${row.id} climate`
  return [
    ...stateErrors(where, climate, new Set(context.states)),
    ...holdErrors(where, climate, context),
    ...nameErrors(where, climate, context),
  ]
}

/** A declared state field as the climate reads it. */
type FieldRow = Readonly<{ name: string; type: string; privacy: string }>

/** The declared public bool state fields, as `<scope>.<name>`. */
function boolFlags(
  state: Readonly<{ shared: readonly FieldRow[]; player: readonly FieldRow[] }>,
): string[] {
  return (['shared', 'player'] as const).flatMap(
    (scope: 'shared' | 'player'): string[] =>
      state[scope]
        .filter(
          (field: FieldRow): boolean =>
            field.type === 'bool' && field.privacy === 'public',
        )
        .map((field: FieldRow): string => `${scope}.${field.name}`),
  )
}

/** The tag ids `world/tags` declares. */
function declaredTags(
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const section = sections?.get('world/tags')
  const tags =
    typeof section === 'object' && section !== null && 'tags' in section
      ? section.tags
      : undefined
  return (Array.isArray(tags) ? tags : []).flatMap((row: unknown): string[] =>
    typeof row === 'object' &&
    row !== null &&
    'id' in row &&
    typeof row.id === 'string'
      ? [row.id]
      : [],
  )
}

/** The first (running) day row's sky named keys from weather. */
function weatherKeysOf(
  days: readonly Readonly<{
    sky?: Readonly<{
      named?: readonly Readonly<{ id: string; from: string }>[]
    }>
  }>[],
): string[] {
  const [active] = days
  return (active?.sky?.named ?? [])
    .filter(
      (key: Readonly<{ from: string }>): boolean => key.from === 'weather',
    )
    .map((key: Readonly<{ id: string }>): string => key.id)
}

/** What the climate rules read of a file. */
type ClimateShard = Readonly<{
  rows: Readonly<{
    weather: readonly unknown[]
    strikes: readonly Readonly<{ id: string }>[]
    days: readonly Readonly<{
      sky?: Readonly<{
        named?: readonly Readonly<{ id: string; from: string }>[]
      }>
    }>[]
  }>
  state: Readonly<{
    shared: readonly FieldRow[]
    player: readonly FieldRow[]
  }>
  quests?: Readonly<{
    flags: readonly string[]
    quests: readonly Readonly<{ id: string }>[]
  }>
}>

/** The names a file declares that every climate row checks against. */
function sharedContext(
  shard: ClimateShard,
  sections: ReadonlyMap<string, unknown> | undefined,
): Omit<ClimateContext, 'states'> {
  return {
    weatherKeys: weatherKeysOf(shard.rows.days),
    flags: boolFlags(shard.state),
    strikes: shard.rows.strikes.map(
      (row: Readonly<{ id: string }>): string => row.id,
    ),
    tags: declaredTags(sections),
    fields: shard.state.shared
      .filter(
        (field: FieldRow): boolean =>
          field.type === 'f64' && field.privacy === 'host',
      )
      .map((field: FieldRow): string => field.name),
    quests:
      shard.quests === undefined
        ? undefined
        : {
            ids: shard.quests.quests.map(
              (row: Readonly<{ id: string }>): string => row.id,
            ),
            flags: shard.quests.flags,
          },
  }
}

/** One weather row's climate errors, when it is a plain row with a climate. */
function rowClimateErrors(
  row: unknown,
  shared: Readonly<Omit<ClimateContext, 'states'>>,
): string[] {
  if (
    typeof row !== 'object' ||
    row === null ||
    !('states' in row) ||
    !('climate' in row)
  ) {
    return []
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an admitted plain weather row: states and its climate
  const plain = row as {
    id: string
    states: readonly { id: string }[]
    climate?: WeatherClimate
  }
  const states = plain.states.map(
    (state: Readonly<{ id: string }>): string => state.id,
  )
  return weatherClimateRules(plain, { states, ...shared })
}

/** The climate rules for each plain weather row of a file, against its state, strikes, days and tags. */
function shardWeatherClimateRules(
  shard: ClimateShard,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const shared = sharedContext(shard, sections)

  const climates = shard.rows.weather.filter(
    (row: unknown): boolean =>
      typeof row === 'object' && row !== null && 'climate' in row,
  )
  const one =
    climates.length > ONE
      ? ['world/weather: at most one row carries a climate (the one weather)']
      : []
  return [
    ...one,
    ...shard.rows.weather.flatMap((row: unknown): string[] =>
      rowClimateErrors(row, shared),
    ),
  ]
}

/** The look inputs a file's plain weather rows give a material graph: `weather.<channel>` for the built-in five and
 * every declared channel, each a float. */
function weatherLookInputs(rows: readonly unknown[] | undefined): string[] {
  const plain = (rows ?? []).filter(
    (row: unknown): row is { states: unknown; climate?: WeatherClimate } =>
      typeof row === 'object' && row !== null && 'states' in row,
  )
  if (plain.length === NONE) {
    return []
  }
  // Codex HA9 r1: the one row with a climate gives the declared channels
  const declared = (
    plain.find(
      (row: Readonly<{ climate?: WeatherClimate }>): boolean =>
        row.climate !== undefined,
    )?.climate?.channels ?? []
  ).map((channel: Readonly<WeatherChannel>): string => channel.id)
  return [...new Set([...WEATHER_CHANNELS, ...declared])].map(
    (name: string): string => `weather.${name}`,
  )
}

export {
  WEATHER_CHANNELS,
  WEATHER_EVENTS,
  WeatherClimateSchema,
  WeatherClimateShapeSchema,
  shardWeatherClimateRules,
  weatherClimateRules,
  weatherLookInputs,
}
export type {
  ClimateProgram,
  ClimateProgramStep,
  ClimateRef,
} from './weather-climate-program.ts'
export type {
  ClimateContext,
  WeatherStateEvent,
  WeatherStrikeEvent,
  WeatherCell,
  WeatherChannel,
  WeatherClimate,
  WeatherCondition,
  WeatherCover,
  WeatherHold,
  WeatherLift,
  WeatherOdds,
  WeatherStrike,
  WeatherWind,
}
