// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- a step edits the shard it is handed, in place; the three look clocks map in one place
/**
 * HOST-AUDIT HA6 (G2, J486): one sky, one day clock. A shard whose day and sky live in a look section's own clock
 * (`look/keyed-sky`, or `look/toon`'s `sky.day`) gets the same clock and sky as a `world/days` row, which the current
 * format already admits: the clock (units, start, day share, schedule, time picks, named presets), its sun and moon
 * path, its look keys in the clock's units (each preset's light, ambient, dome, fog, haze, disc, clouds, far colour,
 * lamps, grade, environment and background) and its dome (photo keys, or a toon palette). A toon sky's `cycleSeconds`
 * becomes the row's `rate` over its schedule.
 *
 * It fills, never moves: the row is written only while `world/days` holds none, and the look section stays until the
 * row's delete step (D), so an engine that still reads the old section draws the same sky. A same-version repair: it
 * writes what format 0.1.0.6 admits and runs on any file that still lacks the row. What the generic row has no field
 * for (a renderer's response curves, overcast ops, the dome's mesh, a toon sky's light bands) stays the look section's
 * until the shard rebuilds on the generic sky.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { RowsSchema } from './rows.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>
/** A look section's clock and what else the row needs from it. */
interface OldClock {
  dome: 'none' | 'photo' | 'toon'
  clock: JsonRecord
  /** Seconds a whole day takes (a toon sky's `cycleSeconds`). */
  cycle?: number
  /** The toon sky (its dome and clouds). */
  sky?: JsonRecord
  /** A painted look's `hold`: its clock stands still (the row's `fixed` mode). */
  hold?: true
}

const CURRENT = '0.1.0.6'
const DAY_ROW = 'day'
const NONE = 0
const SECONDS = 60
const QUARTER = 90
const TURN = 360
const HALF_TURN = 180
/** A toon cloud puff's size, its fourth number. */
const SIZE_AT = 3
const CLOUDS = 'clouds'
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

/** `world/days`' row list, when the section is there. */
function dayRows(shard: Readonly<MigratingShard>): unknown[] | undefined {
  const section = shard.sections.get('world/days')
  const rows = isRecord(section) ? section['rows'] : undefined
  const days = isRecord(rows) ? rows['days'] : undefined
  return Array.isArray(days) ? days : undefined
}

/** The painted look's clock, when it has one. */
function paintedClock(shard: Readonly<MigratingShard>): OldClock | undefined {
  const painted = shard.sections.get('look/painted')
  const look = isRecord(painted) ? painted['look'] : undefined
  if (!isRecord(look) || !isRecord(look['clock'])) {
    return undefined
  }
  const { clock } = look
  return look['hold'] === true
    ? { dome: 'none', clock, hold: true }
    : { dome: 'none', clock }
}

/** The toon look's day clock, its cycle and its sky (dome and clouds). */
function toonClock(shard: Readonly<MigratingShard>): OldClock | undefined {
  const toon = shard.sections.get('look/toon')
  const sky = isRecord(toon) ? toon['sky'] : undefined
  const day = isRecord(sky) ? sky['day'] : undefined
  if (!isRecord(sky) || !isRecord(day)) {
    return undefined
  }
  const cycle = sky['cycleSeconds']
  return typeof cycle === 'number'
    ? { dome: 'toon', clock: day, cycle, sky }
    : { dome: 'toon', clock: day, sky }
}

/** A look section's clock: the keyed sky's whole section, the toon look's `sky.day` beside its cycle and dome, or
 *  the painted look's `look.clock` (a clock with no sky). */
function oldClock(shard: Readonly<MigratingShard>): OldClock | undefined {
  const keyed = shard.sections.get('look/keyed-sky')
  if (isRecord(keyed)) {
    return { dome: 'photo', clock: keyed }
  }
  return toonClock(shard) ?? paintedClock(shard)
}

/** Only the fields that are there, so an absent one stays absent. */
function present(fields: JsonRecord): JsonRecord {
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([, value]: readonly [string, unknown]): boolean => value !== undefined,
    ),
  )
}

/** A part of a key when it has its first field, else nothing. */
function part(first: unknown, fields: JsonRecord): JsonRecord | undefined {
  return first === undefined ? undefined : present(fields)
}

/** A preset's clouds: cover, sun and lit colours, the toon palette's shade, the shade cast on the ground. */
function cloudsOf(
  preset: Readonly<JsonRecord>,
  palette: Readonly<JsonRecord>,
): JsonRecord | undefined {
  return part(
    preset['cloudA'] ?? palette['cloudLit'] ?? preset['cloudShadow'],
    {
      cover: preset['cloudA'],
      sun: preset['cloudSun'],
      lit: preset['cloudLit'] ?? palette['cloudLit'],
      shade: palette['cloudShade'],
      shadow: preset['cloudShadow'],
    },
  )
}

/** One preset (a keyed or toon sky's), in the one sky's key channels. */
function lookOf(preset: Readonly<JsonRecord>): JsonRecord {
  const palette = isRecord(preset['sky']) ? preset['sky'] : {}
  return present({
    sun: part(preset['light'], {
      colour: preset['light'],
      intensity: preset['lightI'],
    }),
    ambient: part(preset['hemiSky'], {
      sky: preset['hemiSky'],
      ground: preset['hemiGround'],
      intensity: preset['hemiI'],
    }),
    dome: part(palette['zenith'] ?? preset['glow'], {
      zenith: palette['zenith'],
      horizon: palette['horizon'],
      below: palette['below'],
      glow: palette['sunGlow'] ?? preset['glow'],
    }),
    fog: part(preset['fogSun'], {
      colour: preset['fogSun'],
      near: preset['fogNear'],
      density: preset['fogDist'],
      height: preset['fogHeight'],
    }),
    haze: part(preset['vol'], {
      amount: preset['vol'],
      colour: preset['volColor'],
      rays: preset['rays'],
    }),
    disc: part(preset['disc'], {
      colour: preset['disc'],
      halo: preset['halo'],
      haloOpacity: preset['haloO'],
    }),
    clouds: cloudsOf(preset, palette),
    far: preset['far'],
    lamps: preset['lamps'],
    saturation: preset['sat'],
    environment: preset['env'],
    background: preset['bg'],
  })
}

/** The clock's frames as keys: each frame's point and its preset's look. */
function keysOf(clock: Readonly<JsonRecord>): JsonRecord[] {
  const frames = Array.isArray(clock['frames']) ? clock['frames'] : []
  const presets = isRecord(clock['presets']) ? clock['presets'] : {}
  return frames.flatMap((frame: unknown): JsonRecord[] => {
    const row: unknown[] = Array.isArray(frame) ? [...(frame as unknown[])] : []
    const [at, name] = row
    const preset = typeof name === 'string' ? presets[name] : undefined
    if (!isRecord(preset)) {
      return []
    }
    const photo = preset['key']
    return [
      typeof photo === 'string'
        ? { at, look: lookOf(preset), photo }
        : { at, look: lookOf(preset) },
    ]
  })
}

/** A file pattern with the image id in it, when there is a pattern. */
function filled(pattern: unknown, image: string): string | undefined {
  return typeof pattern === 'string'
    ? pattern.replaceAll('{id}', image)
    : undefined
}

/** A keyed sky's photo keys: each key image's file (its packed key when packed, with its texels and horizon colour),
 *  where the sun stands in it, its paint and its gain map. */
function photosOf(clock: Readonly<JsonRecord>): JsonRecord[] {
  const keys = isRecord(clock['keys']) ? clock['keys'] : {}
  const packed = isRecord(clock['packedKeys']) ? clock['packedKeys'] : {}
  const files = isRecord(clock['keyFiles']) ? clock['keyFiles'] : {}
  return Object.entries(keys).flatMap(
    ([name, key]: readonly [string, unknown]): JsonRecord[] => {
      const image = isRecord(key) ? key['id'] : undefined
      if (!isRecord(key) || typeof image !== 'string') {
        return []
      }
      const pack = isRecord(packed[name]) ? packed[name] : {}
      const sunU = typeof key['sunU'] === 'number' ? key['sunU'] : NONE
      return [
        present({
          id: name,
          file: pack['file'] ?? filled(files['color'], image),
          sunAzimuth: sunU * TURN,
          sunElevation: key['sunEl'],
          paint: key['paint'],
          width: pack['width'],
          height: pack['height'],
          horizon: pack['horizon'],
          gain: filled(files['gain'], image),
        }),
      ]
    },
  )
}

/** A toon sky's dome (its graph and radius) and its clouds as one placed sky object. */
function toonSky(sky: Readonly<JsonRecord>): JsonRecord {
  const dome = isRecord(sky['dome']) ? sky['dome'] : {}
  const clouds = isRecord(sky['clouds']) ? sky['clouds'] : undefined
  const puffs = Array.isArray(clouds?.['puffs']) ? clouds['puffs'] : []
  const sizes = puffs.map((row: unknown): number =>
    Array.isArray(row) && typeof row[SIZE_AT] === 'number'
      ? row[SIZE_AT]
      : NONE,
  )
  const objects =
    clouds === undefined || puffs.length === NONE
      ? undefined
      : [
          {
            id: CLOUDS,
            kind: 'mesh',
            model: clouds['look'],
            count: puffs.length,
            azimuth: [-HALF_TURN, HALF_TURN],
            elevation: [-QUARTER, QUARTER],
            size: [Math.min(...sizes), Math.max(...sizes)],
            placed: puffs,
            lit: true,
          },
        ]
  return present({
    dome: present({
      kind: 'toon',
      graph: dome['look'],
      radius: dome['radius'],
    }),
    objects,
  })
}

/** A compass offset within a half turn either way. */
function halfTurn(degrees: unknown): unknown {
  return typeof degrees === 'number'
    ? ((((degrees + HALF_TURN) % TURN) + TURN) % TURN) - HALF_TURN
    : degrees
}

/** The painted look's hour clock as the row: the same clock, its sun turn within a half turn either way; a held
 *  clock (the look's `hold`) stands, `fixed` (0.110). */
function paintedRow(clock: Readonly<JsonRecord>, hold?: true): JsonRecord {
  const sun = isRecord(clock['sun']) ? clock['sun'] : {}
  return present({
    ...clock,
    id: DAY_ROW,
    sun: { ...sun, azimuthOffset: halfTurn(sun['azimuthOffset']) },
    ...(hold === true ? { mode: 'fixed' } : {}),
  })
}

/** The seconds the schedule's minutes add up to. */
function scheduleSeconds(clock: Readonly<JsonRecord>): number {
  const schedule = Array.isArray(clock['schedule']) ? clock['schedule'] : []
  return schedule.reduce(
    (sum: number, row: unknown): number =>
      sum +
      (isRecord(row) && typeof row['minutes'] === 'number'
        ? row['minutes'] * SECONDS
        : NONE),
    NONE,
  )
}

/** How fast the row runs its schedule: the schedule's seconds over the look's day length (a toon sky's
 *  `cycleSeconds`, a keyed sky's `cycleMinutes`), when the look says one. */
function rateOf(old: Readonly<OldClock>): number | undefined {
  const minutes = old.clock['cycleMinutes']
  const day =
    old.cycle ?? (typeof minutes === 'number' ? minutes * SECONDS : undefined)
  const seconds = scheduleSeconds(old.clock)
  return day !== undefined && day > NONE && seconds > NONE
    ? seconds / day
    : undefined
}

/** The `world/days` row an old look clock stands for. */
function dayRowOf(old: Readonly<OldClock>): JsonRecord {
  const { clock } = old
  if (old.dome === 'none') {
    return paintedRow(clock, old.hold)
  }
  const sun = isRecord(clock['sun']) ? clock['sun'] : {}
  const noon = typeof sun['noon'] === 'number' ? sun['noon'] : NONE
  const look =
    old.dome === 'photo'
      ? {
          dome: present({
            kind: 'photo',
            photos: photosOf(clock),
            moon: clock['moonKey'],
          }),
        }
      : toonSky(old.sky ?? {})
  return present({
    id: DAY_ROW,
    units: 'phase',
    start: clock['start'],
    dayFraction: clock['dayFraction'],
    schedule: clock['schedule'],
    // The arc an engine that does not read `path` stands: as high at noon, no turn.
    sun: {
      maxElevation: Math.min(Math.max(noon, NONE), QUARTER),
      azimuthOffset: NONE,
    },
    fixed: clock['fixed'],
    presets: clock['namedPhases'],
    // The `?tod=` names (sunrise, morning ...).
    times: clock['phases'],
    pauseOnPin: clock['pauseOnPin'],
    rate: rateOf(old),
    path: present({ sun: clock['sun'], moon: clock['moon'] }),
    sky: { ...look, keys: keysOf(clock) },
  })
}

/** The row, when the format admits it: a look the generic row cannot hold is left for the shard to rebuild. */
function admittedRow(old: Readonly<OldClock>): JsonRecord | undefined {
  const row = dayRowOf(old)
  const rows = { ...EMPTY_ROWS, days: [row] }
  try {
    return safeParse(RowsSchema, rows).success ? row : undefined
  } catch {
    // The rows schema's message re-reads a row it refused; a refused row is simply not written.
    return undefined
  }
}

/** The row to write: admitted, and with it the file still fits the source byte cap (the byte-cap fix). */
function rowToWrite(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const old = oldClock(shard)
  const row = old === undefined ? undefined : admittedRow(old)
  if (row === undefined || dayRows(shard)?.length !== NONE) {
    return undefined
  }
  const next: unknown = structuredClone(shard.sections.get('world/days'))
  const days =
    isRecord(next) && isRecord(next['rows']) ? next['rows']['days'] : undefined
  if (Array.isArray(days)) {
    days.push(row)
  }
  return fitsSourceBytes(shard, 'world/days', next) ? row : undefined
}

/** Whether the file still has a look clock and no `world/days` row for it. */
function lacksDayRow(shard: Readonly<MigratingShard>): boolean {
  return rowToWrite(shard) !== undefined
}

/** HA6: a look section's clock and sky fill the empty `world/days` with one row. */
const daySky: FormatMigration = {
  id: 'ha6-day-sky',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const row = rowToWrite(shard)
    if (row !== undefined) {
      dayRows(shard)?.push(row)
    }
  },
  repairs: lacksDayRow,
}

/** A deprecated look clock: where it is and whether a file carries it. */
interface DayClockDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string
  readonly uses: (
    shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** HA6: the two look clocks the one `world/days` row replaces (deleted at HA6's D step). */
const DAY_SKY_DEPRECATIONS: readonly DayClockDeprecation[] = [
  {
    id: 'look.keyed-sky',
    path: 'section look/keyed-sky (HOST-AUDIT HA6, G2)',
    since: CURRENT,
    replacement: 'a world/days row: its clock, path and sky (dome photo)',
    migration: 'ha6-day-sky',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => shard.sections.has('look/keyed-sky'),
  },
  {
    id: 'look.toon-day',
    path: 'look/toon sky.day and sky.cycleSeconds (HOST-AUDIT HA6, G2)',
    since: CURRENT,
    replacement: 'a world/days row: its clock, rate, path and sky (dome toon)',
    migration: 'ha6-day-sky',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const toon = shard.sections.get('look/toon')
      const sky = isRecord(toon) ? toon['sky'] : undefined
      return (
        isRecord(sky) &&
        (sky['day'] !== undefined || sky['cycleSeconds'] !== undefined)
      )
    },
  },
  {
    id: 'look.painted-clock',
    path: 'look/painted look.clock (HOST-AUDIT HA6, G2)',
    since: CURRENT,
    replacement: 'a world/days row: the same clock',
    migration: 'ha6-day-sky',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const painted = shard.sections.get('look/painted')
      const look = isRecord(painted) ? painted['look'] : undefined
      return isRecord(look) && look['clock'] !== undefined
    },
  },
]

export { DAY_ROW, DAY_SKY_DEPRECATIONS, daySky, oldClock, paintedRow }
