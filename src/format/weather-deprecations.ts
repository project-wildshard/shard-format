/** HOST-AUDIT HA9: the weather words the climate rows replace. Each is a deprecation: both validators warn on it and the corpus counts
 *  its kept users. The chain step that wrote the new shape went with the chain in 0.122.0. */

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const WEATHER = 'world/weather'
const FIELDS = 'weather.fields'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether `world/weather` has a row that names a program. */
function hasProgramRow(sections: ReadonlyMap<string, unknown>): boolean {
  const section = sections.get(WEATHER)
  const rows = isRecord(section) ? section['rows'] : undefined
  const weather = isRecord(rows) ? rows['weather'] : undefined
  return (
    Array.isArray(weather) &&
    weather.some((row: unknown): boolean => isRecord(row) && 'program' in row)
  )
}

/** A deprecated weather word: where it is and whether a file carries it. */
interface WeatherDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** The one-zone weather files the one weather replaces. */
const WEATHER_FILES = new Set([
  'world/forest-weather.json',
  'world/rain.json',
  'world/weather-observations.json',
  'world/weather-fx.json',
])

/** HOST-AUDIT HA9 (lane gaps-2): the same files under their folder families. */
const WEATHER_FOLDERS: readonly string[] = [
  'world/rains/',
  'world/weather-observations/',
  'world/weather-effects/',
]

/** Whether the index names one of the old weather files. */
function namesWeatherFile(index: unknown): boolean {
  const files = isRecord(index) ? index['files'] : undefined
  return (
    Array.isArray(files) &&
    files.some(
      (row: unknown): boolean =>
        isRecord(row) &&
        typeof row['name'] === 'string' &&
        (WEATHER_FILES.has(row['name']) ||
          WEATHER_FOLDERS.some((folder: string): boolean =>
            String(row['name']).startsWith(folder),
          )),
    )
  )
}

/** Whether the client plan has a feature of `kind`. */
function hasFeature(
  sections: ReadonlyMap<string, unknown>,
  kind: string,
): boolean {
  const plan = sections.get('client/plan')
  const features = isRecord(plan) ? plan['features'] : undefined
  return (
    Array.isArray(features) &&
    features.some(
      (row: unknown): boolean => isRecord(row) && row['kind'] === kind,
    )
  )
}

/** HA9: the weather words the one weather replaces (deleted at HA9's D step). */
const WEATHER_DEPRECATIONS: readonly WeatherDeprecation[] = [
  {
    id: 'weather.eased-fields',
    path: 'client/plan feature weather.fields (HOST-AUDIT HA9, G3)',
    since: CURRENT,
    replacement:
      "world/weather climate channels and holds (a quest's flags set a channel)",
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => hasFeature(shard.sections, FIELDS),
  },
  {
    id: 'weather.forest-family',
    path: 'client/plan feature weather.forest and the forest weather, rain, observation and effect named files (HOST-AUDIT HA9, G3)',
    since: CURRENT,
    replacement:
      'world/weather climate: cells, strikes, wind, lifts and cover from models/library shelter and world/tags volumes',
    migration: undefined,
    uses: (
      shard: Readonly<{
        index: unknown
        sections: ReadonlyMap<string, unknown>
      }>,
    ): boolean =>
      hasFeature(shard.sections, 'weather.forest') ||
      namesWeatherFile(shard.index),
  },
  {
    id: 'weather.program-row',
    path: 'world/weather rows naming a program (HOST-AUDIT HA9, G3)',
    since: CURRENT,
    replacement:
      "a plain world/weather row with a climate; a shard's own WASM sets holds and spawns on weather events",
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => hasProgramRow(shard.sections),
  },
]

export { WEATHER_DEPRECATIONS }
