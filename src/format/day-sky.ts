// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- valibot's output rows have mutable types and nothing here writes them; the clock's fields and the sky read as one
/**
 * HOST-AUDIT HA6 (G2): one sky, one day clock. A `world/days` row is the one clock (its schedule, start, units and arc,
 * as before) and may now say how it runs and carry the one sky:
 *
 * - **mode**: `running` (the schedule advances it; absent means running), `fixed` (it stands at `start` and never
 *   moves, so a renderer may bake sun shadows once) or `scripted` (it stands until a quest or script sets, eases or
 *   holds it). `rate` scales the schedule (0 freezes it); `ease` is the seconds a scripted "ease to" takes when the
 *   command names none; `night` lists the phases the one world-phase read calls night.
 * - **path**: an optional parametric sun and moon path (compass degrees and heights), for a clock the arc can't draw.
 * - **sky**: the dome (a gradient, a declared sky graph, photo keys or a toon palette), look keys in the clock's units,
 *   named keys (mood, area, weather) blended over them with an ease and a weight, exposure (per key or metered), sky
 *   objects (instanced meshes or cards at sky depth, lit by the sky's sun, shown by phase or bound to a cycle), cloud
 *   shadow and the textures the sky graph may sample.
 * - **curves**: how the night, the light's fade, dusk and dawn ease over the clock (the sky's own blend curves).
 *
 * A renderer's own tuning (texture sizes, resident keys, overcast ops, the dome's mesh) is not on the row: each dome
 * kind has named defaults in `./daySkyDefaults` (HA6's D step).
 *
 * Every field is renderer-neutral data: colours are an sRGB hex number or linear RGB, distances metres, angles degrees,
 * times seconds. One stack blends a key: the hour keys first, then weather, area and mood keys in that order.
 *
 * Plain data and checks, no three.js.
 */
import {
  ltValue,
  gtValue,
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
  union,
  variant,
} from 'valibot'

import type { GenericSchema } from 'valibot'

/** The named parts of a day (`dayCycle.ts` DayClockPhase). */
type DayPhase = 'dawn' | 'day' | 'golden' | 'dusk' | 'night'
/** A colour: an sRGB hex number, or linear RGB. */
type SkyColour = number | [number, number, number]
/** How a clock runs. */
type DayMode = 'running' | 'fixed' | 'scripted'
/** A parametric sun and moon: compass azimuth `rise` + `sweep` × s by day with `noon` degrees up halfway; by night
 * `nightRise` + `nightSweep` × s, `nadir` degrees down at the night's middle; the moon's `rise`, `sweep`, `base` and `arc`. */
interface DayPath {
  sun: {
    rise: number
    sweep: number
    noon: number
    nightRise: number
    nightSweep: number
    nadir: number
  }
  moon?: { rise: number; sweep: number; base: number; arc: number }
}
/** What one key sets: the light, the dome's colours, fog, haze, the sun disc, clouds, the far colour, lamps and grade. */
interface SkyLook {
  sun?: { colour: SkyColour; intensity: number }
  ambient?: { sky: SkyColour; ground: SkyColour; intensity: number }
  dome?: {
    zenith?: SkyColour
    horizon?: SkyColour
    below?: SkyColour
    glow?: SkyColour
  }
  /** Linear fog to `distance` metres, or exponential fog of `density` per metre; `height` its falloff. */
  fog?: {
    colour: SkyColour
    /** The colour fog takes near the viewer, when it ramps toward `colour` with distance. */
    near?: SkyColour
    distance?: number
    density?: number
    height?: number
  }
  haze?: { amount: number; colour?: SkyColour; rays?: number }
  disc?: { colour: SkyColour; halo?: SkyColour; haloOpacity?: number }
  clouds?: {
    cover?: number
    sun?: SkyColour
    lit?: SkyColour
    shade?: SkyColour
    /** How dark the cloud shade cast on the ground is, 0 to 1. */
    shadow?: number
  }
  far?: SkyColour
  lamps?: number
  /** The colour the shaded side is lifted by, and the rim light's colour. */
  lift?: SkyColour
  rim?: SkyColour
  /** How far the key's light reads as night, 0 to 1. */
  night?: number
  /** How far the key's light reads as dusk, 0 to 1 (when the curves give no dusk by the sun's height). */
  dusk?: number
  /** A grade offset: -1 grey, 0 as drawn. */
  saturation?: number
  exposure?: number
  environment?: number
  background?: number
}
/** A look key at one point of the clock, in its units (an hour, or a phase for a phase clock). */
interface SkyKey {
  at: number
  look: SkyLook
  /** The photo (a photo dome's `photos` id) this key shows; between keys the dome blends the two. */
  photo?: string
}
/** A named key blended over the hour keys: what sets it, how long it eases in and out, and its full weight. */
interface SkyNamedKey {
  id: string
  from: 'weather' | 'area' | 'mood'
  look: SkyLook
  ease: number
  weight?: number
}
/** One photo key: an image of the sky with the sun where it stands in it. */
interface SkyPhoto {
  id: string
  file: string
  sunAzimuth: number
  sunElevation: number
  paint?: number
  /** A packed image's texels, and its horizon colour (linear) for fog. */
  width?: number
  height?: number
  horizon?: [number, number, number]
  /** The unpacked image (`file` is the packed key when the texels are given, else this image itself). A packed photo
   *  may leave it and `gain` out: a shard that ships only its packed keys names no unpacked image, and every page then
   *  draws the packed keys. Named, both must be in the shard's mounts (the art check). */
  image?: string
  /** The unpacked image's gain map, when it has one. */
  gain?: string
}
/** The dome. */
type SkyDome =
  | { kind: 'gradient' }
  | { kind: 'graph'; look: string }
  | { kind: 'photo'; photos: SkyPhoto[]; moon?: string; radius?: number }
  | { kind: 'toon'; graph?: string; radius?: number }
/** Exposure: from each key's `exposure`, or metered from the frame within clamps. */
type SkyExposure =
  | { kind: 'fixed' }
  | {
      kind: 'metered'
      min: number
      max: number
      speed: number
      target?: number
    }
/** A sky object: instanced meshes or cards at sky depth. */
interface SkyObject {
  id: string
  kind: 'mesh' | 'card'
  model: string
  /** How many, scattered over the ranges; or `placed`, each instance's row as authored. */
  count: number
  azimuth: [number, number]
  elevation: [number, number]
  size: [number, number]
  /** Instances placed by hand: x, y, z and size, then up to three channels the model's graph reads. */
  placed?: number[][]
  drift?: number
  lit: boolean
  phases?: DayPhase[]
  cycle?: string
  rise?: number
}
/** Cloud shade cast on the ground from the sky's cloud cover. */
interface SkyCloudShadow {
  strength: number
  scale: number
  speed: number
}
/** A smooth step between two points: up from the first to the second. */
type SkyStep = [number, number]
/** How the sky's blends ease over the clock: points are in the clock's units unless named a height (the sun's or the
 *  moon's height as a unit direction's y, -1 to 1). */
interface SkyCurves {
  /** Night rises over `rise` and falls over `fall`; `eve` lifts it by day from `span`, to `height` at most. */
  night: {
    rise: SkyStep
    fall: SkyStep
    eve?: { span: SkyStep; height: number }
  }
  /** The light's fade: the sun's by its height (`sunY`), the moon's in and out by the clock. */
  fade: { sunY: SkyStep; moonIn: SkyStep; moonOut: SkyStep }
  /** Dusk by the sun's height (a height step); absent, the keys' own `dusk`. */
  dusk?: SkyStep
  /** Dawn's glow: at a point, fading over `width` either side. */
  dawn?: { at: number; width: SkyStep }
  /** How deep the sun's shadow stays at full night, 0 to 1. */
  nightShadow?: number
}
/** The one sky. */
interface DaySky {
  dome: SkyDome
  keys: SkyKey[]
  named?: SkyNamedKey[]
  exposure?: SkyExposure
  objects?: SkyObject[]
  cloudShadow?: SkyCloudShadow
  textures?: string[]
  curves?: SkyCurves
}

const NONE = 0
const ONE = 1
const DEGREES = 360
const QUARTER = 90
const HOURS = 24
const MAX_RATE = 100
const MAX_EASE = 600
const MAX_KEYS = 128
const MAX_PLACED = 8192
const MAX_TEXELS = 16_384
const PLACED_LEAST = 4
const PLACED_MOST = 7
const MAX_NAMED = 64
const MAX_PHOTOS = 32
const MAX_OBJECTS = 32
const MAX_COUNT = 1024
const MAX_TEXTURES = 8
const MAX_ID = 128
const MAX_FILE = 512
const MAX_SIZE = 100_000
const MAX_INTENSITY = 1000
const MAX_DISTANCE = 1_000_000
/** The largest sRGB hex colour, 0xFFFFFF. */
const MAX_COLOUR = 16_777_215
const MAX_LINEAR = 1000
const PHASES: readonly DayPhase[] = ['dawn', 'day', 'golden', 'dusk', 'night']
const ID = /^[A-Za-z][A-Za-z0-9._:/-]*$/u

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}
/** A pair whose first value is at most its second. */
function ordered(row: [number, number]): boolean {
  const [low, high] = row
  return low <= high
}
/** Keys stand in clock order (two at one point step the look there). */
function keysInOrder(rows: SkyKey[]): boolean {
  return rows.every(
    (row: SkyKey, index: number): boolean =>
      index === NONE || (rows[index - ONE]?.at ?? -ONE) <= row.at,
  )
}
function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}
function photoIdsUnique(rows: SkyPhoto[]): boolean {
  return unique(rows.map((row: SkyPhoto): string => row.id))
}
function namedIdsUnique(rows: SkyNamedKey[]): boolean {
  return unique(rows.map((row: SkyNamedKey): string => row.id))
}
function objectIdsUnique(rows: SkyObject[]): boolean {
  return unique(rows.map((row: SkyObject): string => row.id))
}
function phasesUnique(rows: DayPhase[]): boolean {
  return new Set(rows).size === rows.length
}
/** A metered exposure's clamps are in order. */
function clampsInOrder(row: SkyExposure): boolean {
  return row.kind !== 'metered' || row.min <= row.max
}

/** A photo dome's keys each show one of its photos, and its moon is one; another dome's keys name none. */
function photosNamed(sky: DaySky): boolean {
  if (sky.dome.kind !== 'photo') {
    return sky.keys.every((row: SkyKey): boolean => row.photo === undefined)
  }
  const ids = new Set(sky.dome.photos.map((row: SkyPhoto): string => row.id))
  const { moon } = sky.dome
  return (
    sky.keys.every(
      (row: SkyKey): boolean => row.photo !== undefined && ids.has(row.photo),
    ) &&
    (moon === undefined || ids.has(moon))
  )
}

const id = pipe(string(), regex(ID), maxLength(MAX_ID))
/** A product file path or URL: one line. */
const file = pipe(string(), regex(/^\S+$/u), maxLength(MAX_FILE))
const share = bounded(NONE, ONE)
const intensity = bounded(NONE, MAX_INTENSITY)
const distance = bounded(NONE, MAX_DISTANCE)
const compass = bounded(-DEGREES, DEGREES)
const height = bounded(-QUARTER, QUARTER)
const hex = pipe(number(), integer(), minValue(NONE), maxValue(MAX_COLOUR))
const channel = bounded(NONE, MAX_LINEAR)
const linear: GenericSchema<
  [number, number, number],
  [number, number, number]
> = tuple([channel, channel, channel])
const colour = union([hex, linear])
const texels = pipe(number(), integer(), minValue(ONE), maxValue(MAX_TEXELS))
const real = pipe(number(), finite())
const phase = picklist(PHASES)
const range = (
  least: number,
  most: number,
): GenericSchema<[number, number], [number, number]> =>
  pipe(
    tuple([bounded(least, most), bounded(least, most)]),
    check(ordered, 'a range runs low to high'),
  )

/** HA6: how a `world/days` row runs (absent: running). */
const DayModeSchema: GenericSchema<DayMode, DayMode> = picklist([
  'running',
  'fixed',
  'scripted',
])
/** HA6: the schedule's speed; 0 freezes the clock. */
const DayRateSchema: GenericSchema<number, number> = bounded(NONE, MAX_RATE)
/** HA6: seconds a scripted ease takes when the command names none. */
const DayEaseSchema: GenericSchema<number, number> = bounded(NONE, MAX_EASE)
/** HA6: the phases the one world-phase read calls night. */
const DayNightSchema: GenericSchema<DayPhase[], DayPhase[]> = pipe(
  array(phase),
  minLength(ONE),
  maxLength(PHASES.length),
  check(phasesUnique, 'each night phase once'),
)
/** A phase clock's share of the cycle that is day (the sun's), as `DayClockRow.dayFraction`: above 0 and below 1, so
 *  both the day and the night map to hours (the engine divides by the night's share). */
const DayFractionSchema: GenericSchema<number, number> = pipe(
  number(),
  finite(),
  gtValue(NONE),
  ltValue(ONE),
)
const sunPath = strictObject({
  rise: compass,
  sweep: compass,
  noon: height,
  nightRise: compass,
  nightSweep: compass,
  nadir: height,
})
const moonPath = strictObject({
  rise: compass,
  sweep: compass,
  base: height,
  arc: height,
})
/** HA6: the parametric sun and moon path. */
const DayPathSchema: GenericSchema<DayPath, DayPath> = strictObject({
  sun: sunPath,
  moon: exactOptional(moonPath),
})

const lookSun = strictObject({ colour, intensity })
const lookAmbient = strictObject({ sky: colour, ground: colour, intensity })
const lookDome = strictObject({
  zenith: exactOptional(colour),
  horizon: exactOptional(colour),
  below: exactOptional(colour),
  glow: exactOptional(colour),
})
const lookFog = strictObject({
  colour,
  near: exactOptional(colour),
  distance: exactOptional(distance),
  density: exactOptional(share),
  height: exactOptional(bounded(-MAX_DISTANCE, MAX_DISTANCE)),
})
const lookHaze = strictObject({
  amount: intensity,
  colour: exactOptional(colour),
  rays: exactOptional(intensity),
})
const lookDisc = strictObject({
  colour,
  halo: exactOptional(colour),
  haloOpacity: exactOptional(share),
})
const lookClouds = strictObject({
  cover: exactOptional(share),
  sun: exactOptional(colour),
  lit: exactOptional(colour),
  shade: exactOptional(colour),
  shadow: exactOptional(share),
})
/** What one key sets; every part optional, so a named key sets only what it changes. */
const SkyLookSchema: GenericSchema<SkyLook, SkyLook> = strictObject({
  sun: exactOptional(lookSun),
  ambient: exactOptional(lookAmbient),
  dome: exactOptional(lookDome),
  fog: exactOptional(lookFog),
  haze: exactOptional(lookHaze),
  disc: exactOptional(lookDisc),
  clouds: exactOptional(lookClouds),
  far: exactOptional(colour),
  lamps: exactOptional(share),
  lift: exactOptional(colour),
  rim: exactOptional(colour),
  night: exactOptional(share),
  dusk: exactOptional(share),
  saturation: exactOptional(bounded(-ONE, ONE)),
  exposure: exactOptional(bounded(-MAX_RATE, MAX_RATE)),
  environment: exactOptional(intensity),
  background: exactOptional(intensity),
})
const key = strictObject({
  at: bounded(NONE, HOURS),
  look: SkyLookSchema,
  photo: exactOptional(id),
})
const named = strictObject({
  id,
  from: picklist(['weather', 'area', 'mood']),
  look: SkyLookSchema,
  ease: DayEaseSchema,
  weight: exactOptional(share),
})
const photo = strictObject({
  id,
  file,
  sunAzimuth: compass,
  sunElevation: height,
  paint: exactOptional(bounded(NONE, MAX_RATE)),
  width: exactOptional(texels),
  height: exactOptional(texels),
  horizon: exactOptional(linear),
  image: exactOptional(file),
  gain: exactOptional(file),
})
const photos = pipe(
  array(photo),
  minLength(ONE),
  maxLength(MAX_PHOTOS),
  check(photoIdsUnique, 'photo key ids are unique'),
)
const domeRadius = bounded(ONE, MAX_SIZE)
const dome = variant('kind', [
  strictObject({ kind: literal('gradient') }),
  strictObject({ kind: literal('graph'), look: id }),
  strictObject({
    kind: literal('photo'),
    photos,
    moon: exactOptional(id),
    radius: exactOptional(domeRadius),
  }),
  strictObject({
    kind: literal('toon'),
    graph: exactOptional(id),
    radius: exactOptional(domeRadius),
  }),
])
const exposureLevel = bounded(-MAX_RATE, MAX_RATE)
const fixedExposure = strictObject({ kind: literal('fixed') })
const meteredExposure = strictObject({
  kind: literal('metered'),
  min: exposureLevel,
  max: exposureLevel,
  speed: bounded(NONE, MAX_RATE),
  target: exactOptional(share),
})
const exposure = pipe(
  variant('kind', [fixedExposure, meteredExposure]),
  check(clampsInOrder, 'a metered exposure clamps low to high'),
)
const placedRow = pipe(
  array(real),
  minLength(PLACED_LEAST),
  maxLength(PLACED_MOST),
)
const placed = pipe(array(placedRow), minLength(ONE), maxLength(MAX_PLACED))
const skyObject = strictObject({
  id,
  kind: picklist(['mesh', 'card']),
  model: id,
  count: pipe(number(), integer(), minValue(ONE), maxValue(MAX_COUNT)),
  azimuth: range(-DEGREES, DEGREES),
  elevation: range(-QUARTER, QUARTER),
  size: range(NONE, MAX_SIZE),
  placed: exactOptional(placed),
  drift: exactOptional(bounded(-DEGREES, DEGREES)),
  lit: boolean(),
  phases: exactOptional(DayNightSchema),
  cycle: exactOptional(id),
  rise: exactOptional(height),
})
const cloudShadow = strictObject({
  strength: share,
  scale: bounded(ONE, MAX_SIZE),
  speed: bounded(NONE, MAX_RATE),
})
const clockPoint = bounded(NONE, HOURS)
const clockStep = range(NONE, HOURS)
const heightStep = range(-ONE, ONE)
const curveEve = strictObject({ span: clockStep, height: share })
const curveNight = strictObject({
  rise: clockStep,
  fall: clockStep,
  eve: exactOptional(curveEve),
})
const curveFade = strictObject({
  sunY: heightStep,
  moonIn: clockStep,
  moonOut: clockStep,
})
const curveDawn = strictObject({ at: clockPoint, width: clockStep })
/** HA6: the sky's blend curves. */
const SkyCurvesSchema: GenericSchema<SkyCurves, SkyCurves> = strictObject({
  night: curveNight,
  fade: curveFade,
  dusk: exactOptional(heightStep),
  dawn: exactOptional(curveDawn),
  nightShadow: exactOptional(share),
})
const keys = pipe(
  array(key),
  minLength(ONE),
  maxLength(MAX_KEYS),
  check(keysInOrder, 'sky keys stand in clock order'),
)
const namedKeys = pipe(
  array(named),
  maxLength(MAX_NAMED),
  check(namedIdsUnique, 'named sky key ids are unique'),
)
const objects = pipe(
  array(skyObject),
  maxLength(MAX_OBJECTS),
  check(objectIdsUnique, 'sky object ids are unique'),
)
const textures = pipe(array(id), maxLength(MAX_TEXTURES))

/** HA6: the one sky, on a `world/days` row. */
const DaySkySchema: GenericSchema<DaySky, DaySky> = pipe(
  strictObject({
    dome,
    keys,
    named: exactOptional(namedKeys),
    exposure: exactOptional(exposure),
    objects: exactOptional(objects),
    cloudShadow: exactOptional(cloudShadow),
    textures: exactOptional(textures),
    curves: exactOptional(SkyCurvesSchema),
  }),
  check(
    photosNamed,
    'a photo dome names a declared photo on every key and for its moon; other domes name none',
  ),
)

export {
  DayEaseSchema,
  DayFractionSchema,
  DayModeSchema,
  DayNightSchema,
  DayPathSchema,
  DayRateSchema,
  DaySkySchema,
  SkyCurvesSchema,
  SkyLookSchema,
}
export type {
  DayMode,
  DayPath,
  DayPhase,
  DaySky,
  SkyColour,
  SkyCloudShadow,
  SkyCurves,
  SkyDome,
  SkyExposure,
  SkyKey,
  SkyLook,
  SkyNamedKey,
  SkyObject,
  SkyPhoto,
  SkyStep,
}
