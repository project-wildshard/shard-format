// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, eslint/id-length -- valibot's output rows have mutable types and nothing here writes them; the swell, the level and the depth read as one; x, y, z are the axes
/**
 * HOST-AUDIT HA10 (G4): one water. What every water body may say about how it moves, and the one reading of it every
 * reader shares (the drawn surface, a boat, a swimmer, the dry-ground test):
 *
 * - **swell**: the body's waves, each a direction, an amplitude, a wavelength, a speed and a steepness (Gerstner), and
 *   the depth under which the swell flattens toward the shore. `swellDisplace` and `swellHeight` are the one swell
 *   function: a renderer feeds the same terms to its surface, a boat rides `swellHeight`.
 * - **driver**: what moves the body's level. A `tide` rises and falls between two levels over a period (seconds, or
 *   days of the one day clock); `states` are named levels a script or puzzle moves between, easing over seconds.
 *   A state may name the quest flags it stands on (`when`, HA16): the driver then moves itself, to the last listed
 *   state whose flags hold, else back to `start` (`statesHeading`). Absent: the level stands where it is declared.
 * - **falls** (`waterFalls`): a falling sheet of water from a lip to a foot, its width and speed, and the body it feeds.
 *   It draws and sounds; it is not swum.
 * - **depth**: `waterDepth` is how deep the water stands over a ground height at a point, with the level and swell.
 *
 * Plain data, checks and arithmetic, no three.js.
 */
import {
  array,
  check,
  exactOptional,
  finite,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  regex,
  string,
  strictObject,
  strictTuple,
  union,
} from 'valibot'

import { WAVES } from './waterWaves.ts'

import type { GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const HALF = 0.5
const TWO = 2
const TAU = Math.PI * TWO
const MAX_WAVES = 8
const MAX_AMPLITUDE = 20
const MIN_WAVELENGTH = 0.5
const MAX_WAVELENGTH = 1000
const MAX_SPEED = 100
const MAX_SHORE = 100
const MAX_LEVEL = 1000
const MAX_PERIOD = 1_000_000
const MAX_STATES = 16
const MAX_EASE = 600
const MAX_EXPONENT = 8
const MAX_FALLS = 64
const MAX_WIDTH = 200
const MAX_ID = 128
const MIN_EXTENT = 0.01
const SHORE_DEPTH = 1.5
const SHORE_FLOOR = 0.35
const SMOOTH_A = 3
/** Waves are a bounded sum: two settling passes find the rest point a displaced surface point came from. */
const SETTLE_PASSES = 2
const UNIT_SLACK = 0.01
const ID = /^[a-z][a-z0-9.-]*$/u

/** One Gerstner wave. */
interface SwellWave {
  /** The direction it travels on the ground plane, a unit vector. */
  direction: [number, number]
  /** Metres above and below the level. */
  amplitude: number
  /** Metres crest to crest. */
  wavelength: number
  /** Metres per second. */
  speed: number
  /** 0 a sine, 1 the sharpest crest. */
  steepness: number
}
/** A body's swell: its waves, and how it flattens over the shore. */
interface WaterSwell {
  waves: SwellWave[]
  /** The depth (m) at and below which the swell is at its least; absent: 1.5. */
  shoreDepth?: number
  /** The swell's share at the waterline (0 flat to 1 full); absent: 0.35. */
  shoreFloor?: number
}
/** A tide: the level eases between `low` and `high` and back once a period. */
interface WaterTide {
  kind: 'tide'
  low: number
  high: number
  /** The period's length, in `per`: seconds, or days of the one day clock. */
  period: number
  per: 'seconds' | 'days'
  /** Where in the period it starts, 0 to 1 (0: low water). */
  phase?: number
}
/** HOST-AUDIT HA16: the quest flags a state stands on (all, any, none), as a quest condition's flag part. */
interface WaterStateWhen {
  all?: string[]
  any?: string[]
  none?: string[]
}
/** Named levels a script or puzzle moves the body between. */
interface WaterStates {
  kind: 'states'
  /** A state with `when` is one the driver moves itself to while its flags hold (`statesHeading`). */
  states: { id: string; level: number; when?: WaterStateWhen }[]
  /** The state it stands in until moved. */
  start: string
  /** Seconds a move takes. */
  ease: number
  /** The ease's curve: 1 linear, above 1 slow then fast. */
  exponent?: number
}
/** What moves a body's level. */
type WaterDriver = WaterStates | WaterTide
/** A falling sheet of water. */
interface WaterFall {
  id: string
  kind: 'fall'
  /** The lip's middle, x, y, z. */
  from: [number, number, number]
  /** The foot's middle, below the lip. */
  to: [number, number, number]
  width: number
  /** Metres per second at the lip. */
  speed: number
  /** The water body it pours into. */
  feeds?: string
}
/** A displacement of a rest surface point. */
interface SwellOffset {
  x: number
  y: number
  z: number
}

const real = pipe(number(), finite())
const bounded = (low: number, high: number): GenericSchema<number, number> =>
  pipe(real, minValue(low), maxValue(high))
const share = bounded(NONE, ONE)
const level = bounded(-MAX_LEVEL, MAX_LEVEL)
const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const vec3: GenericSchema<[number, number, number], [number, number, number]> =
  strictTuple([level, level, level])

/** A direction is a unit vector, read as given (so every reader turns it the same way). */
function directed(row: SwellWave): boolean {
  return Math.abs(Math.hypot(...row.direction) - ONE) <= UNIT_SLACK
}

const axis = bounded(-ONE, ONE)
const amplitude = bounded(MIN_EXTENT, MAX_AMPLITUDE)
const wavelength = bounded(MIN_WAVELENGTH, MAX_WAVELENGTH)
const speed = bounded(NONE, MAX_SPEED)
const shoreDepth = bounded(MIN_EXTENT, MAX_SHORE)
const period = bounded(MIN_EXTENT, MAX_PERIOD)
const ease = bounded(NONE, MAX_EASE)
const exponent = bounded(MIN_EXTENT, MAX_EXPONENT)
const width = bounded(MIN_EXTENT, MAX_WIDTH)
const MAX_FLAGS = 128
const flag = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const flagList = exactOptional(pipe(array(flag), maxLength(MAX_FLAGS)))
/** Whether a state's flags name any flag. */
function whenReads(row: WaterStateWhen): boolean {
  return [row.all, row.any, row.none].some(
    (list: string[] | undefined): boolean => (list?.length ?? NONE) > NONE,
  )
}
const stateWhen: GenericSchema<WaterStateWhen, WaterStateWhen> = pipe(
  strictObject({ all: flagList, any: flagList, none: flagList }),
  check(whenReads, 'a water state’s flags name a flag'),
)
const stateRow = strictObject({ id, level, when: exactOptional(stateWhen) })
const stateRows = pipe(array(stateRow), minLength(TWO), maxLength(MAX_STATES))
const wave: GenericSchema<SwellWave, SwellWave> = pipe(
  strictObject({
    direction: strictTuple([axis, axis]),
    amplitude,
    wavelength,
    speed,
    steepness: share,
  }),
  check(directed, 'a wave travels along a unit direction'),
)
const WaterSwellSchema: GenericSchema<WaterSwell, WaterSwell> = strictObject({
  waves: pipe(array(wave), minLength(ONE), maxLength(MAX_WAVES)),
  shoreDepth: exactOptional(shoreDepth),
  shoreFloor: exactOptional(share),
})

function tideOrdered(row: WaterTide): boolean {
  return row.low <= row.high
}
function statesNamed(row: WaterStates): boolean {
  const ids = row.states.map((state: { id: string }): string => state.id)
  return new Set(ids).size === ids.length && ids.includes(row.start)
}

const tide: GenericSchema<WaterTide, WaterTide> = pipe(
  strictObject({
    kind: literal('tide'),
    low: level,
    high: level,
    period,
    per: picklist(['seconds', 'days']),
    phase: exactOptional(share),
  }),
  check(tideOrdered, 'a tide runs from low to high'),
)
const states: GenericSchema<WaterStates, WaterStates> = pipe(
  strictObject({
    kind: literal('states'),
    states: stateRows,
    start: id,
    ease,
    exponent: exactOptional(exponent),
  }),
  check(statesNamed, 'water states are named once and start in one of them'),
)
const WaterDriverSchema: GenericSchema<WaterDriver, WaterDriver> = union([
  tide,
  states,
])

function falling(row: WaterFall): boolean {
  const [, top] = row.from
  const [, foot] = row.to
  return top > foot
}
const fall: GenericSchema<WaterFall, WaterFall> = pipe(
  strictObject({
    id,
    kind: literal('fall'),
    from: vec3,
    to: vec3,
    width,
    speed,
    feeds: exactOptional(id),
  }),
  check(falling, 'a fall drops from its lip to its foot'),
)
function fallIdsUnique(rows: WaterFall[]): boolean {
  return (
    new Set(rows.map((row: WaterFall): string => row.id)).size === rows.length
  )
}
const WaterFallsSchema: GenericSchema<WaterFall[], WaterFall[]> = pipe(
  array(fall),
  maxLength(MAX_FALLS),
  check(fallIdsUnique, 'unique fall ids'),
)

/** The lagoon swell a sea's `waves: true` meant (the format's `WAVES` table), as a swell. */
const LAGOON_SWELL: Readonly<WaterSwell> = Object.freeze({
  waves: WAVES.map(
    ([dx, dz, height, length, pace, steep]: readonly number[]): SwellWave => ({
      direction: [dx ?? NONE, dz ?? NONE],
      amplitude: height ?? NONE,
      wavelength: length ?? ONE,
      speed: pace ?? NONE,
      steepness: steep ?? NONE,
    }),
  ),
})

/** The swell's share over `depth` metres of water: least at the waterline, full past the shore depth. */
function shoreDamp(swell: Readonly<WaterSwell>, depth: number): number {
  const floor = swell.shoreFloor ?? SHORE_FLOOR
  const reach = Math.min(
    ONE,
    Math.max(NONE, depth / (swell.shoreDepth ?? SHORE_DEPTH)),
  )
  return floor + (ONE - floor) * reach * reach * (SMOOTH_A - TWO * reach)
}

/** One wave's Gerstner coefficients, as the engine derives them: its unit direction, amplitude, wavenumber, speed
 *  and sideways reach on each axis (the steepness shared over the wave count). A renderer feeds these same terms. */
interface SwellTerm {
  x: number
  z: number
  amplitude: number
  k: number
  speed: number
  horizontalX: number
  horizontalZ: number
}

/** The swell's Gerstner terms, in the engine's arithmetic (`shared/engine/world/waves.ts` GERSTNER_TERMS). */
function swellTerms(swell: Readonly<WaterSwell>): SwellTerm[] {
  const count = swell.waves.length
  return swell.waves.map((row: SwellWave): SwellTerm => {
    const [x, z] = row.direction
    const k = TAU / row.wavelength
    const qa = (row.steepness / (k * row.amplitude * count)) * row.amplitude
    return {
      x,
      z,
      amplitude: row.amplitude,
      k,
      speed: row.speed,
      horizontalX: x * qa,
      horizontalZ: z * qa,
    }
  })
}

/** The displacement of the surface point resting at (x, z), `t` seconds in, scaled by `damp`: the terms summed, then
 *  damped, in the engine's order, so a boat and the drawn surface agree to the bit. */
function swellDisplace(
  terms: readonly Readonly<SwellTerm>[],
  at: Readonly<{ x: number; z: number }>,
  time: Readonly<{ t: number; damp: number }>,
): SwellOffset {
  let dx = NONE
  let dy = NONE
  let dz = NONE
  for (const term of terms) {
    const ph = term.k * (term.x * at.x + term.z * at.z - term.speed * time.t)
    const cosine = Math.cos(ph)
    dx += term.horizontalX * cosine
    dz += term.horizontalZ * cosine
    dy += term.amplitude * Math.sin(ph)
  }
  return { x: dx * time.damp, y: dy * time.damp, z: dz * time.damp }
}

/** How high the swell stands above the level at (x, z): what a floating thing rides. */
function swellHeight(
  terms: readonly Readonly<SwellTerm>[],
  at: Readonly<{ x: number; z: number }>,
  time: Readonly<{ t: number; damp: number }>,
): number {
  let rest = { x: at.x, z: at.z }
  for (let pass = NONE; pass < SETTLE_PASSES; pass += ONE) {
    const moved = swellDisplace(terms, rest, time)
    rest = { x: at.x - moved.x, z: at.z - moved.z }
  }
  return swellDisplace(terms, rest, time).y
}

/** The highest the swell can stand above the level (its amplitudes summed). */
function swellCrest(swell: Readonly<WaterSwell>): number {
  let crest = NONE
  for (const row of swell.waves) {
    crest += row.amplitude
  }
  return crest
}

/** Where a tide stands at a clock reading: seconds, or the day clock's days. */
function tideLevel(row: Readonly<WaterTide>, clock: number): number {
  const turn = clock / row.period + (row.phase ?? NONE)
  return row.low + (row.high - row.low) * (HALF - HALF * Math.cos(TAU * turn))
}

/** Where a states driver stands on a move from one state to another, `progress` 0 to 1 of its ease:
 *  `1 - (1 - progress) ^ exponent`, fast then slow, as a lowered surface eased. A reversal runs the same move backward
 *  (its progress falls), so the level retraces the curve it came by. */
function statesLevel(
  row: Readonly<WaterStates>,
  move: Readonly<{ from: string; to: string; progress: number }>,
): number {
  const levelOf = (name: string): number =>
    row.states.find((state: { id: string }): boolean => state.id === name)
      ?.level ?? NONE
  const left = ONE - Math.min(ONE, Math.max(NONE, move.progress))
  const eased = ONE - left ** (row.exponent ?? ONE)
  return levelOf(move.from) + (levelOf(move.to) - levelOf(move.from)) * eased
}

/** The highest a driver lifts the level: a tide's high water, the highest state, else the declared level. */
function highestLevel(
  rest: number,
  driver: Readonly<WaterDriver> | undefined,
): number {
  if (driver?.kind === 'tide') {
    return Math.max(rest, driver.high)
  }
  const named = driver?.states ?? []
  return Math.max(
    rest,
    ...named.map((state: { level: number }): number => state.level),
  )
}

/** Each fall whose id a body already has, or that feeds a body the shard does not declare. */
function fallRules(
  falls: readonly WaterFall[] | undefined,
  bodies: readonly { readonly id: string }[],
): string[] {
  const known = new Set(
    bodies.map((row: { readonly id: string }): string => row.id),
  )
  return (falls ?? []).flatMap((row: WaterFall): string[] => {
    const lines: string[] = []
    if (known.has(row.id)) {
      lines.push(`fall ${row.id} shares its id with a water body`)
    }
    if (row.feeds !== undefined && !known.has(row.feeds)) {
      lines.push(
        `fall ${row.id} feeds ${row.feeds}, which world/water does not declare`,
      )
    }
    return lines
  })
}

/** How deep the water stands over `ground` at a point. `surface` is the water's height sampled there, its driven
 *  level plus the swell (damped by depth); absent where no body covers the point (outside every body, or in a dry
 *  entry), which reads 0, as does a surface below the ground. */
function waterDepth(surface: number | undefined, ground: number): number {
  return surface === undefined ? NONE : Math.max(NONE, surface - ground)
}

/** HOST-AUDIT HA16: whether a states driver moves itself (a state names its flags). */
function statesSelfMoving(row: Readonly<WaterStates>): boolean {
  return row.states.some(
    (state: { when?: WaterStateWhen }): boolean => state.when !== undefined,
  )
}

/** Whether a state's flags hold over `has`: every `all`, one `any` when it lists some, no `none`. */
function stateHolds(
  when: Readonly<WaterStateWhen>,
  has: (flag: string) => boolean,
): boolean {
  const any = when.any ?? []
  return (
    (when.all ?? []).every((name: string): boolean => has(name)) &&
    (any.length === NONE || any.some((name: string): boolean => has(name))) &&
    !(when.none ?? []).some((name: string): boolean => has(name))
  )
}

/** HOST-AUDIT HA16: the state a self-moving driver heads for over the flags its reader holds (the page its player's and
 *  the world's, the server the world's): the last listed state whose `when` holds, else `start`. */
function statesHeading(
  row: Readonly<WaterStates>,
  has: (flag: string) => boolean,
): string {
  let heading = row.start
  for (const state of row.states) {
    if (state.when !== undefined && stateHolds(state.when, has)) {
      heading = state.id
    }
  }
  return heading
}

export {
  fallRules,
  highestLevel,
  LAGOON_SWELL,
  shoreDamp,
  statesHeading,
  statesLevel,
  statesSelfMoving,
  swellCrest,
  swellDisplace,
  swellHeight,
  swellTerms,
  tideLevel,
  WaterDriverSchema,
  waterDepth,
  WaterFallsSchema,
  WaterSwellSchema,
}
export type {
  SwellTerm,
  SwellOffset,
  SwellWave,
  WaterDriver,
  WaterFall,
  WaterStates,
  WaterStateWhen,
  WaterSwell,
  WaterTide,
}
