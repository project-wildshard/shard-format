// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA6 (G2), for the D step: the look sections' leftovers move onto the `world/days` row. `ha6-day-sky`
 * wrote the row's clock, keys and dome; what it had no field for stayed in the look section. This step fills the
 * row's new fields from the same look, so the look section can go:
 *
 * - the sky's `curves` (night, the light's fade, dusk, dawn, the night shadow), from the look's clock, each one the
 *   row's curves lack;
 * - a toon key's `lift`, `rim`, `night` and `dusk`, from the look's preset it came from (`format-migration-sky-keys.ts`);
 * - a photo's `image` and `gain` (its unpacked image, beside the packed key in `file`), from the look's `keyFiles`
 *   over the photo's image id (a missing half only beside the legacy other half), and a photo dome's `radius` and
 *   `moon` (the look's moon key, when it is one of the dome's photos).
 *
 * It fills, never overwrites, and reads only the first row (the one clock) when its dome is the look's kind. The rest
 * of the look's tuning is each renderer's default (`day-sky-defaults.ts`). A same-version repair; a row the format
 * would refuse, or one past the source byte cap, is not written.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { toonKeys } from './format-migration-sky-keys.ts'
import { RowsSchema } from './rows.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>
/** The look a row's dome came from: its clock (frames, presets, curves) and, for a photo dome, the whole section. */
interface LookClock {
  readonly dome: 'photo' | 'toon'
  readonly clock: JsonRecord
}

const CURRENT = '0.1.0.6'
const FIRST = 0
const EMPTY_ROWS = {
  strikes: [],
  weather: [],
  days: [],
  species: [],
  looks: [],
  compendiums: [],
  loot: [],
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Only the fields that are there, so an absent one stays absent. */
function present(fields: JsonRecord): JsonRecord {
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([, value]: readonly [string, unknown]): boolean => value !== undefined,
    ),
  )
}

/** `target` with each field of `extra` it lacks added after its own, so a full target comes back as it was. */
function fill(
  target: Readonly<JsonRecord>,
  extra: Readonly<JsonRecord>,
): JsonRecord {
  return {
    ...target,
    ...Object.fromEntries(
      Object.entries(extra).filter(
        ([name, value]: readonly [string, unknown]): boolean =>
          value !== undefined && target[name] === undefined,
      ),
    ),
  }
}

/** `world/days`' row list, when the section is there. */
function dayRows(shard: Readonly<MigratingShard>): unknown[] | undefined {
  const section = shard.sections.get('world/days')
  const rows = isRecord(section) ? section['rows'] : undefined
  const days = isRecord(rows) ? rows['days'] : undefined
  return Array.isArray(days) ? days : undefined
}

/** The look clock a row's dome kind came from, when the shard still has it. */
function lookOf(
  shard: Readonly<MigratingShard>,
  kind: unknown,
): LookClock | undefined {
  if (kind === 'photo') {
    const keyed = shard.sections.get('look/keyed-sky')
    return isRecord(keyed) ? { dome: 'photo', clock: keyed } : undefined
  }
  if (kind === 'toon') {
    const toon = shard.sections.get('look/toon')
    const sky = isRecord(toon) ? toon['sky'] : undefined
    const day = isRecord(sky) ? sky['day'] : undefined
    return isRecord(day) ? { dome: 'toon', clock: day } : undefined
  }
  return undefined
}

/** The look's curves, as the sky's `curves`. */
function curvesOf(clock: Readonly<JsonRecord>): JsonRecord | undefined {
  const { night, fade } = clock
  if (!isRecord(night) || !isRecord(fade)) {
    return undefined
  }
  return present({
    night: present({
      rise: night['rise'],
      fall: night['fall'],
      eve: night['eve'],
    }),
    fade: present({
      sunY: fade['sunY'],
      moonIn: fade['moonIn'],
      moonOut: fade['moonOut'],
    }),
    dusk: clock['dusk'],
    dawn: clock['dawn'],
    nightShadow: clock['nightShadow'],
  })
}

/** A file pattern with the image id in it, when there is a pattern; `once` is the old `ha6-day-sky` output, which
 *  replaced only the first `{id}`. */
function fileOf(
  pattern: unknown,
  image: unknown,
  once = false,
): string | undefined {
  if (typeof pattern !== 'string' || typeof image !== 'string') {
    return undefined
  }
  return once
    ? pattern.replace('{id}', image)
    : pattern.replaceAll('{id}', image)
}

/** The image id the look's key of that name shows (a photo id may hold dots, so it is read as one name). */
function imageIdOf(look: Readonly<JsonRecord>, name: string): unknown {
  const keys = isRecord(look['keys']) ? look['keys'] : {}
  const key = keys[name]
  return isRecord(key) ? key['id'] : undefined
}

/** The look's two files for one image id. */
function legacyFiles(
  files: Readonly<JsonRecord>,
  image: unknown,
): Record<'image' | 'gain', string | undefined> {
  return {
    image: fileOf(files['color'], image),
    gain: fileOf(files['gain'], image),
  }
}

/** A photo with its unpacked image and gain map filled from the look's `keyFiles`, where it lacks them. */
function photoOf(photo: unknown, look: Readonly<JsonRecord>): unknown {
  if (!isRecord(photo) || typeof photo['id'] !== 'string') {
    return photo
  }
  const files = isRecord(look['keyFiles']) ? look['keyFiles'] : {}
  const image = imageIdOf(look, photo['id'])
  const legacy = legacyFiles(files, image)
  // An image-less photo whose gain the old step wrote (one `{id}` replaced) takes the whole legacy pair.
  const once = fileOf(files['gain'], image, true)
  if (
    photo['image'] === undefined &&
    once !== undefined &&
    photo['gain'] === once
  ) {
    return { ...photo, ...present(legacy) }
  }
  // The two files are a pair: fill a missing half only beside the legacy other half, never beside an authored one.
  const pairs =
    (photo['image'] === undefined || photo['image'] === legacy.image) &&
    (photo['gain'] === undefined || photo['gain'] === legacy.gain)
  return pairs ? fill(photo, legacy) : photo
}

/** A photo dome with each photo's files and the dome's radius filled from the keyed look. */
function photoDome(
  dome: Readonly<JsonRecord>,
  look: Readonly<JsonRecord>,
): JsonRecord {
  const photos = Array.isArray(dome['photos']) ? dome['photos'] : []
  const lookDome = isRecord(look['dome']) ? look['dome'] : {}
  const filled = photos.map((photo: unknown): unknown => photoOf(photo, look))
  const ids = new Set(
    photos.map((photo: unknown): unknown =>
      isRecord(photo) ? photo['id'] : undefined,
    ),
  )
  // The look's moon key, when the dome names none and it is one of the dome's photos.
  const moon = ids.has(look['moonKey']) ? look['moonKey'] : undefined
  return fill({ ...dome, photos: filled }, { radius: lookDome['radius'], moon })
}

/** The row's sky with the look's leftovers filled in. The look clocks count phases, so its curves and presets fill
 *  only a phase clock's row; a photo's files and the dome's radius fill any. */
function filledSky(
  sky: Readonly<JsonRecord>,
  look: Readonly<LookClock>,
  phase: boolean,
): JsonRecord {
  const { clock } = look
  const curves = phase ? curvesOf(clock) : undefined
  const own = sky['curves']
  // Authored curves keep every field they have; only the optional ones they lack are filled.
  const out = isRecord(own)
    ? { ...sky, curves: fill(own, curves ?? {}) }
    : fill(sky, { curves })
  if (look.dome === 'toon') {
    const keys = Array.isArray(sky['keys']) ? sky['keys'] : []
    out['keys'] = phase ? toonKeys(keys, clock) : keys
    return out
  }
  out['dome'] = photoDome(isRecord(sky['dome']) ? sky['dome'] : {}, clock)
  return out
}

/** Whether the format admits the rows with this one day row. */
function admitted(row: Readonly<JsonRecord>): boolean {
  try {
    return safeParse(RowsSchema, { ...EMPTY_ROWS, days: [row] }).success
  } catch {
    // The rows schema's message re-reads a row it refused; a refused row is simply not written.
    return false
  }
}

/** Whether the section still fits the source byte cap with its first row replaced. */
function fits(
  shard: Readonly<MigratingShard>,
  row: Readonly<JsonRecord>,
): boolean {
  const section: unknown = structuredClone(shard.sections.get('world/days'))
  const rows = isRecord(section) ? section['rows'] : undefined
  const days = isRecord(rows) ? rows['days'] : undefined
  if (Array.isArray(days)) {
    days[FIRST] = row
  }
  return fitsSourceBytes(shard, 'world/days', section)
}

/** The first row with the look's leftovers filled in, when it has a sky whose look the shard still holds. */
function filledRow(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const row = dayRows(shard)?.[FIRST]
  const sky = isRecord(row) ? row['sky'] : undefined
  const dome = isRecord(sky) && isRecord(sky['dome']) ? sky['dome'] : {}
  const look = lookOf(shard, dome['kind'])
  return isRecord(row) && isRecord(sky) && look !== undefined
    ? { ...row, sky: filledSky(sky, look, row['units'] === 'phase') }
    : undefined
}

/** The row's first entry with its leftovers filled, when that changes it, the format admits it and it still fits. */
function rowToWrite(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const next = filledRow(shard)
  const row = dayRows(shard)?.[FIRST]
  const changed =
    next !== undefined && JSON.stringify(next) !== JSON.stringify(row)
  return changed && admitted(next) && fits(shard, next) ? next : undefined
}

/** HA6: the look's leftovers fill the `world/days` row's curves, toon key light, photo files and dome radius. */
const skyLeftovers: FormatMigration = {
  id: 'ha6-sky-leftovers',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const row = rowToWrite(shard)
    const days = dayRows(shard)
    if (row !== undefined && days !== undefined) {
      days[FIRST] = row
    }
  },
  repairs: (shard: Readonly<MigratingShard>): boolean =>
    rowToWrite(shard) !== undefined,
}

export { skyLeftovers }
