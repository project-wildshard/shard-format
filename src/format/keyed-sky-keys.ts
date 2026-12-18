/**
 * HOST-AUDIT HA6, for `ha6-sky-leftovers`: which of the toon look's presets a `world/days` key came from, so its light
 * leftovers (`lift`, `rim`, `night`, `dusk`) come from the right one. The frames at the key's point (else the nearest
 * point) are the candidates. When the row has as many keys at that point as the look has frames there, a key takes the
 * frame at its own place in the group if its look still shows that frame's light. Otherwise, when the candidates show more than one preset, the ones whose light the
 * key's look still shows (every field the repair wrote from them) are kept. A key no single preset stands for gets
 * nothing: a wrong light is worse than a refusal at draw time.
 */
type JsonRecord = Record<string, unknown>
/** One of the look's frames: its point and its preset's name. */
interface Frame {
  readonly point: unknown
  readonly name: unknown
}

const FIRST = 0
const SECOND = 1
const ONE = 1

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A dotted path's value. */
function read(source: unknown, path: string): unknown {
  let at: unknown = source
  for (const part of path.split('.')) {
    at = isRecord(at) ? at[part] : undefined
  }
  return at
}

/** The preset fields a toon key's look carries, beside the look path each is written to (the repair's `lookOf`). */
const SHOWN: readonly (readonly [string, string])[] = [
  ['light', 'sun.colour'],
  ['lightI', 'sun.intensity'],
  ['hemiSky', 'ambient.sky'],
  ['hemiGround', 'ambient.ground'],
  ['hemiI', 'ambient.intensity'],
  ['sky.zenith', 'dome.zenith'],
  ['sky.horizon', 'dome.horizon'],
  ['sky.below', 'dome.below'],
  ['sky.sunGlow', 'dome.glow'],
  ['sky.cloudLit', 'clouds.lit'],
  ['sky.cloudShade', 'clouds.shade'],
  ['cloudShadow', 'clouds.shadow'],
  ['fogNear', 'fog.near'],
  ['fogSun', 'fog.colour'],
  ['disc', 'disc.colour'],
]

/** The look's frames. */
function framesOf(clock: Readonly<JsonRecord>): Frame[] {
  const frames = Array.isArray(clock['frames']) ? clock['frames'] : []
  return frames.map((frame: unknown): Frame => {
    const row: unknown[] = Array.isArray(frame) ? [...(frame as unknown[])] : []
    return { point: row[FIRST], name: row[SECOND] }
  })
}

/** The frames nearest a point (all of them at that distance). */
function nearest(frames: readonly Frame[], at: number): Frame[] {
  const gaps = frames.map((frame: Frame): number =>
    typeof frame.point === 'number'
      ? Math.abs(frame.point - at)
      : Number.POSITIVE_INFINITY,
  )
  const least = Math.min(...gaps)
  return frames.filter(
    (_frame: Frame, index: number): boolean => gaps[index] === least,
  )
}

/** Whether a key's look still shows a preset's light (each field both carry is the same). */
function shows(preset: unknown, look: unknown): boolean {
  return SHOWN.every(([field, path]: readonly [string, string]): boolean => {
    const have = read(look, path)
    return (
      have === undefined ||
      JSON.stringify(have) === JSON.stringify(read(preset, field))
    )
  })
}

/** The one preset name the frames stand for, when they stand for one. */
function only(frames: readonly Frame[]): unknown {
  const names = new Set(frames.map((frame: Frame): unknown => frame.name))
  return names.size === ONE ? frames[FIRST]?.name : undefined
}

/** Where a key stands among the row's keys at its point: its rank there and how many stand there. */
interface Place {
  readonly rank: number
  readonly size: number
}

/** The preset a frame names. */
function presetNamed(
  presets: Readonly<JsonRecord>,
  name: unknown,
): JsonRecord | undefined {
  const preset = typeof name === 'string' ? presets[name] : undefined
  return isRecord(preset) ? preset : undefined
}

/** The look's preset a key at `at` with this `look` came from; none when that is not clear. */
function presetOf(
  clock: Readonly<JsonRecord>,
  key: Readonly<JsonRecord>,
  place: Readonly<Place>,
): JsonRecord | undefined {
  const presets = isRecord(clock['presets']) ? clock['presets'] : {}
  const { at, look } = key
  const pool =
    typeof at === 'number' ? nearest(framesOf(clock), at) : ([] as Frame[])
  const group =
    pool.length === place.size &&
    pool.every((frame: Frame): boolean => frame.point === at)
  const placed = group
    ? presetNamed(presets, pool[place.rank]?.name)
    : undefined
  if (placed !== undefined && shows(placed, look)) {
    return placed
  }
  const kept = pool.filter((frame: Frame): boolean =>
    shows(presetNamed(presets, frame.name), look),
  )
  return presetNamed(presets, only(pool) ?? only(kept))
}

/** A toon key with its preset's light leftovers filled where the key's look lacks them. */
function toonKey(
  key: unknown,
  clock: Readonly<JsonRecord>,
  place: Readonly<Place>,
): unknown {
  const look = isRecord(key) ? key['look'] : undefined
  const preset = isRecord(key) ? presetOf(clock, key, place) : undefined
  if (!isRecord(key) || !isRecord(look) || preset === undefined) {
    return key
  }
  const palette = isRecord(preset['sky']) ? preset['sky'] : {}
  const extra: JsonRecord = {
    lift: preset['lift'],
    rim: preset['rim'],
    night: palette['night'],
    dusk: preset['dusk'],
  }
  const added = Object.fromEntries(
    Object.entries(extra).filter(
      ([name, value]: readonly [string, unknown]): boolean =>
        value !== undefined && look[name] === undefined,
    ),
  )
  return { ...key, look: { ...look, ...added } }
}

/** A key's point, when it has one. */
function pointOf(key: unknown): unknown {
  return isRecord(key) ? key['at'] : undefined
}

/** The row's toon keys with their presets' light leftovers filled. */
function toonKeys(
  keys: readonly unknown[],
  clock: Readonly<JsonRecord>,
): unknown[] {
  const points = keys.map((key: unknown): unknown => pointOf(key))
  return keys.map((key: unknown, index: number): unknown => {
    const at = points[index]
    const rank = points
      .slice(FIRST, index)
      .filter((point: unknown): boolean => point === at).length
    const size = points.filter((point: unknown): boolean => point === at).length
    return toonKey(key, clock, { rank, size })
  })
}

export { toonKeys }
