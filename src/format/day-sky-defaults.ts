/* oxlint-disable no-magic-numbers -- each value is a renderer's own tuning, kept as written where it was measured */
/**
 * HOST-AUDIT HA6 (G2), for the D step: what a renderer of the one sky takes that a `world/days` row does not say. The
 * look sections (`look/keyed-sky`, `look/toon`'s `sky.day`) held these beside the clock; the row carries what a shard
 * authors (the keys, the curves, the photos and their files, a dome's radius), and each dome kind's renderer keeps its
 * own tuning here: texture sizes and refresh, how many keys stay resident, how overcast weather bends a key, the dome's
 * mesh, the light's base and the moon disc.
 *
 * HD2 ("migrate the minimum"): a field moved to the row when a pinned zone sets it to anything a default could not
 * stand for (per-key light, curves that differ between zones, a dome radius); a field only one renderer reads, with
 * one value across every pinned zone, is that renderer's default. A shard that wants another value asks for a row field
 * then, with its migration. Plain data, no three.js.
 */
import type { KeyedSkyStyle } from './keyedSky.ts'
import type { ToonDayRow } from './toonLook.ts'

/** Degrees the sun turns before its shadow is drawn again, for every dome. */
const SKY_SHADOW_STEP = 0.25

/** A photo dome's renderer: its mesh, its response to weather and light, and its overcast ops. */
interface PhotoDomeDefaults {
  readonly dome: Readonly<KeyedSkyStyle['dome']>
  readonly response: Readonly<KeyedSkyStyle['response']>
  readonly overcast: Readonly<KeyedSkyStyle['overcast']>
}

/** A toon dome's renderer: its environment capture, the first sun, the planet haze, the light's base and the moon. */
type ToonDomeDefaults = Pick<
  ToonDayRow,
  | 'shadowStepDeg'
  | 'envRefresh'
  | 'envSize'
  | 'startSun'
  | 'planetHaze'
  | 'planetHazeDay'
  | 'moonDisc'
  | 'sunIBase'
>

const GREY: [number, number, number] = [0.95, 0.98, 1.04]

/** HA6: the photo dome's defaults. */
const PHOTO_DOME_DEFAULTS: PhotoDomeDefaults = {
  dome: { name: 'sky-dome', radius: 2300, segments: [64, 32] },
  response: {
    shadowStep: SKY_SHADOW_STEP,
    overcastLamps: 0.35,
    domeDim: 0.5,
    horizonCeiling: 1.1,
    overcastHorizon: { luma: 0.92, tint: [0.95, 0.98, 1.03], amount: 0.85 },
    mistHorizon: { luma: 1.08, tint: [0.96, 1, 1.05], amount: 0.6 },
    moonDisc: 0.6,
    minLight: 0.05,
    lightBase: 3.8,
    above: [-0.03, 0.02],
    residentKeys: 3,
    prefetch: 0.0005,
    environment: { width: 1024, smallWidth: 512, refresh: 2 },
  },
  overcast: [
    { op: 'scale', key: 'lightI', by: -0.82 },
    { op: 'scale', key: 'env', by: -0.3 },
    { op: 'scale', key: 'hemiI', by: 0.15 },
    { op: 'grey', key: 'hemiSky', by: 0.7, tint: GREY },
    { op: 'grey', key: 'light', by: 0.6, tint: GREY },
    { op: 'grey', key: 'fogSun', by: 0.9, tint: GREY },
    { op: 'grey', key: 'far', by: 0.8, tint: GREY },
    { op: 'grey', key: 'cloudLit', by: 0.9, tint: GREY },
    { op: 'grey', key: 'cloudSun', by: 0.9, tint: GREY },
    { op: 'scale', key: 'cloudLit', by: -0.45 },
    { op: 'scale', key: 'far', by: -0.35 },
    { op: 'scale', key: 'fogSun', by: -0.5 },
    { op: 'scale', key: 'cloudA', by: -0.75 },
    { op: 'scale', key: 'vol', by: -0.75 },
    { op: 'scale', key: 'rays', by: -1 },
    { op: 'scale', key: 'haloO', by: -1 },
    { op: 'scale', key: 'glow', by: -1 },
    { op: 'scale', key: 'fogDist', by: 1.6 },
    { op: 'add', key: 'sat', by: -0.12 },
    { op: 'atLeast', key: 'lamps', by: 0.35 },
  ],
}

/** HA6: the toon dome's defaults. */
const TOON_DOME_DEFAULTS: ToonDomeDefaults = {
  shadowStepDeg: SKY_SHADOW_STEP,
  envRefresh: 15,
  envSize: 64,
  startSun: [-0.74, 0.616, -0.27],
  planetHaze: [0.55, 0.7, 0.95],
  planetHazeDay: 0.4,
  moonDisc: 0.7,
  sunIBase: 2.7,
}

export { PHOTO_DOME_DEFAULTS, SKY_SHADOW_STEP, TOON_DOME_DEFAULTS }
export type { PhotoDomeDefaults, ToonDomeDefaults }
