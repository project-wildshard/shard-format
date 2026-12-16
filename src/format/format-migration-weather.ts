// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- a step edits the shard it is handed, in place; the step, its legacy readers and its deprecations read as one
/**
 * HOST-AUDIT HA9 (G3, J486): one weather. A client plan's `weather.fields` feature (eased channels set by a quest's
 * flags) becomes the `climate` of the file's first plain `world/weather` row: each field a declared channel (its
 * `else` the rest, `min` and `max` the range, its ease linear at the field's rate, the field it writes the old one,
 * its id the field's with dots as dashes), each step a hold on the quest's flags that sets the channel, the earlier
 * step the higher priority (the old table took the first match). A file with no weather row at all gets one plain
 * row that never changes (one calm state, every built-in channel at 0) to carry the climate.
 *
 * It fills, never moves: the feature stays until HA9's delete step (D), and a row that has a climate is never touched.
 * A same-version repair: it writes only a climate the format admits (a field named like a built-in channel, a step
 * with no flags or an odd id leaves the whole file as it was) and runs on any file that still lacks it.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { RowsSchema } from './rows.ts'
import { WEATHER_CHANNELS, WeatherClimateSchema } from './weather-climate.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const WEATHER = 'world/weather'
const FIELDS = 'weather.fields'
const NONE = 0
const ONE = 1
const MAX_PRIORITY = 99
/** The old table's channel names a climate channel id can carry, dots read as dashes. */
const CHANNEL_ID = /^[a-z][a-z0-9-]{0,31}$/u
/** The plain row a file with no weather gets: one calm state that follows itself, a day long. */
const CALM = 'calm'
const DAY_SECONDS = 86_400
const STILL = { overcast: NONE, rain: NONE, wet: NONE, wind: NONE, fog: NONE }
const CARRIER_ROW = 'weather'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The client plan's features. */
function featuresOf(shard: Readonly<MigratingShard>): unknown[] {
  const plan = shard.sections.get('client/plan')
  const features = isRecord(plan) ? plan['features'] : undefined
  return Array.isArray(features) ? features : []
}

/** The first `weather.fields` feature, if the plan has one. */
function fieldsFeature(
  shard: Readonly<MigratingShard>,
): JsonRecord | undefined {
  return featuresOf(shard).find(
    (row: unknown): row is JsonRecord =>
      isRecord(row) && row['kind'] === FIELDS,
  )
}

/** The `world/weather` section's first plain row (one with states), if it has one. */
function plainRow(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(WEATHER)
  const rows = isRecord(section) ? section['rows'] : undefined
  const weather = isRecord(rows) ? rows['weather'] : undefined
  return (Array.isArray(weather) ? weather : []).find(
    (row: unknown): row is JsonRecord => isRecord(row) && 'states' in row,
  )
}

/** An old step's names under `key`, or none. */
function namesAt(when: Readonly<JsonRecord>, key: string): number {
  const names = when[key]
  return Array.isArray(names) ? names.length : NONE
}

/** An old step's count clause: how many it needs of how many (none when it has no clause). */
function countOf(when: Readonly<JsonRecord>): { need: number; of: number } {
  const { count } = when
  if (!isRecord(count)) {
    return { need: NONE, of: NONE }
  }
  const { atLeast, of } = count
  return {
    need: typeof atLeast === 'number' ? atLeast : NONE,
    of: Array.isArray(of) ? of.length : NONE,
  }
}

/** Whether an old step always matched, as the engine read it (Codex HA9 r2): an empty `all`, `any` or `none` holds,
 *  and so does a count of at least none. */
function alwaysMatches(step: unknown): boolean {
  const when = isRecord(step) ? step['when'] : undefined
  if (!isRecord(when)) {
    return true
  }
  return (
    ['all', 'any', 'none'].every(
      (key: string): boolean => namesAt(when, key) === NONE,
    ) && countOf(when).need <= NONE
  )
}

/** Whether an old step never matched: a count needing more names than it lists. */
function neverMatches(step: unknown): boolean {
  const when = isRecord(step) ? step['when'] : undefined
  if (!isRecord(when)) {
    return false
  }
  const { need, of } = countOf(when)
  return need > of
}

/** An old condition with a count of at least none left out: it always held, so its names are no flag to check (Codex
 *  HA9 r3). */
function liveCondition(when: unknown): JsonRecord {
  if (!isRecord(when)) {
    return {}
  }
  const { count, any, ...rest } = when
  // Codex HA9 Wave 2 r1: an empty `any` was no clause to the old table; the climate's would never hold
  const kept =
    Array.isArray(any) && any.length === NONE
      ? rest
      : { ...rest, ...(any === undefined ? {} : { any }) }
  return isRecord(count) && countOf(when).need <= NONE
    ? kept
    : { ...kept, ...(count === undefined ? {} : { count }) }
}

/** Codex HA9 r1: the old table took the first match, so a step with no flags is the value whenever no earlier step
 *  matches (the channel's rest) and the steps after it never ran. */
function firstMatch(steps: readonly unknown[]): {
  fallback: unknown
  reached: readonly unknown[]
} {
  const live = steps.filter((step: unknown): boolean => !neverMatches(step))
  const open = live.findIndex((step: unknown): boolean => alwaysMatches(step))
  return open === -ONE
    ? { fallback: undefined, reached: live }
    : { fallback: live[open], reached: live.slice(NONE, open) }
}

/** The old field's constant-speed ease as a linear channel's: `rate` units a second (the old schema's one ease). */
function linearEase(ease: unknown): JsonRecord {
  if (!isRecord(ease)) {
    return {}
  }
  const { rate } = ease
  return typeof rate === 'number' ? { ease: rate, easing: 'linear' } : {}
}

/** One old field as a channel and its holds; undefined when it does not carry over. */
function fieldOf(
  field: unknown,
  quest: string,
): { channel: JsonRecord; holds: JsonRecord[] } | undefined {
  if (!isRecord(field) || typeof field['field'] !== 'string') {
    return undefined
  }
  const { ease, steps } = field
  const id = field['field'].replaceAll('.', '-')
  if (
    !CHANNEL_ID.test(id) ||
    (WEATHER_CHANNELS as readonly string[]).includes(id) ||
    !Array.isArray(steps)
  ) {
    return undefined
  }
  const { fallback, reached } = firstMatch(steps)
  const channel = {
    id,
    rest: isRecord(fallback) ? fallback['value'] : field['else'],
    range: [field['min'], field['max']],
    ...linearEase(ease),
    field: field['field'],
  }
  const holds = reached.map((step: unknown, index: number): JsonRecord => ({
    id: `${id}.step-${String(index + ONE)}`,
    while: liveCondition(isRecord(step) ? step['when'] : undefined),
    quest,
    values: { [id]: isRecord(step) ? step['value'] : NONE },
    priority: Math.max(NONE, MAX_PRIORITY - index),
  }))
  return { channel, holds }
}

/** The climate the feature gives, when every field carries over and the format admits it. */
function climateOf(feature: Readonly<JsonRecord>): JsonRecord | undefined {
  const { rows, quest } = feature
  const fields = isRecord(rows) ? rows['fields'] : undefined
  if (
    !Array.isArray(fields) ||
    fields.length === NONE ||
    typeof quest !== 'string'
  ) {
    return undefined
  }
  const parts = fields.map(
    (
      field: unknown,
    ): { channel: JsonRecord; holds: JsonRecord[] } | undefined =>
      fieldOf(field, quest),
  )
  if (parts.some((part: unknown): boolean => part === undefined)) {
    return undefined
  }
  const kept = parts.filter(
    (part): part is { channel: JsonRecord; holds: JsonRecord[] } =>
      part !== undefined,
  )
  const climate = {
    channels: kept.map(
      (part: Readonly<{ channel: JsonRecord }>): JsonRecord => part.channel,
    ),
    holds: kept.flatMap(
      (part: Readonly<{ holds: JsonRecord[] }>): JsonRecord[] => part.holds,
    ),
  }
  return safeParse(WeatherClimateSchema, climate).success ? climate : undefined
}

/** Whether some weather row already carries a climate (Codex HA9 r2: one row carries it). */
function anyClimate(shard: Readonly<MigratingShard>): boolean {
  const section = shard.sections.get(WEATHER)
  const rows = isRecord(section) ? section['rows'] : undefined
  const weather = isRecord(rows) ? rows['weather'] : undefined
  return (
    Array.isArray(weather) &&
    weather.some((row: unknown): boolean => isRecord(row) && 'climate' in row)
  )
}

/** Every flag a condition names. */
function conditionFlagsOf(when: unknown): string[] {
  if (!isRecord(when)) {
    return []
  }
  const { count } = when
  return [
    when['all'],
    when['any'],
    when['none'],
    isRecord(count) ? count['of'] : undefined,
  ].flatMap((names: unknown): string[] =>
    Array.isArray(names)
      ? names.filter(
          (name: unknown): name is string => typeof name === 'string',
        )
      : [],
  )
}

/** Whether the holds' flags are the quest's own, when `quests/quests` declares the quest (Codex HA9 r2: the shard
 *  rules check exactly this). */
function questFlagsFit(
  shard: Readonly<MigratingShard>,
  feature: Readonly<JsonRecord>,
  climate: Readonly<JsonRecord>,
): boolean {
  const book = shard.sections.get('quests/quests')
  const data = isRecord(book) ? book['quests'] : undefined
  const quests = isRecord(data) ? data['quests'] : undefined
  const declared =
    Array.isArray(quests) &&
    quests.some(
      (row: unknown): boolean =>
        isRecord(row) && row['id'] === feature['quest'],
    )
  if (!declared || !isRecord(data)) {
    return true
  }
  const flags = new Set(Array.isArray(data['flags']) ? data['flags'] : [])
  const holds = Array.isArray(climate['holds']) ? climate['holds'] : []
  return holds.every((hold: unknown): boolean =>
    conditionFlagsOf(isRecord(hold) ? hold['while'] : undefined).every(
      (flag: string): boolean => flags.has(flag),
    ),
  )
}

/** Whether the weather rows, the climate on, still admit as rows (Codex HA9 r3: a row the format refuses is never
 *  written to). */
function weatherAdmits(section: unknown): boolean {
  const rows = isRecord(section) ? section['rows'] : undefined
  return safeParse(RowsSchema, {
    strikes: [],
    weather: isRecord(rows) ? rows['weather'] : undefined,
    days: [],
    species: [],
    looks: [],
    compendiums: [],
    loot: [],
  }).success
}

/** Whether `world/weather` has no row at all (Codex HA9: a program row is a weather too). */
function noWeather(shard: Readonly<MigratingShard>): boolean {
  const section = shard.sections.get(WEATHER)
  const rows = isRecord(section) ? section['rows'] : undefined
  const weather = isRecord(rows) ? rows['weather'] : undefined
  return Array.isArray(weather) && weather.length === NONE
}

/** The plain row a file with no weather gets to carry its climate: calm, all day, every built-in channel at 0. */
function carrierRow(): JsonRecord {
  return {
    id: CARRIER_ROW,
    states: [
      {
        id: CALM,
        next: CALM,
        length: [DAY_SECONDS, DAY_SECONDS],
        numbers: { ...STILL },
      },
    ],
    initial: { ...STILL },
    soak: NONE,
    dry: NONE,
    modes: [],
  }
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

/** The declared host f64 shared state fields (`state/state`), which a channel's `field` must name. */
function hostFields(shard: Readonly<MigratingShard>): ReadonlySet<string> {
  const section = shard.sections.get('state/state')
  const state = isRecord(section) ? section['state'] : undefined
  const shared = isRecord(state) ? state['shared'] : undefined
  return new Set(
    (Array.isArray(shared) ? shared : []).flatMap((row: unknown): string[] =>
      isRecord(row) &&
      row['type'] === 'f64' &&
      row['privacy'] === 'host' &&
      typeof row['name'] === 'string'
        ? [row['name']]
        : [],
    ),
  )
}

/** Codex HA9 Wave 2 r1: every channel writes a declared host f64 field, or the repaired file would not admit. */
function fieldsDeclared(
  shard: Readonly<MigratingShard>,
  climate: Readonly<JsonRecord>,
): boolean {
  const declared = hostFields(shard)
  const { channels } = climate
  return (Array.isArray(channels) ? channels : []).every(
    (channel: unknown): boolean =>
      isRecord(channel) &&
      (channel['field'] === undefined ||
        (typeof channel['field'] === 'string' &&
          declared.has(channel['field']))),
  )
}

/** The climate the step would write: the feature's, when the first plain row has none (or the file has no weather);
 *  never beside a program row (that row is the file's weather). */
function pendingClimate(
  shard: Readonly<MigratingShard>,
): JsonRecord | undefined {
  const feature = fieldsFeature(shard)
  if (
    feature === undefined ||
    (plainRow(shard) === undefined && !noWeather(shard)) ||
    hasProgramRow(shard.sections) ||
    anyClimate(shard)
  ) {
    return undefined
  }
  const climate = climateOf(feature)
  return climate !== undefined &&
    questFlagsFit(shard, feature, climate) &&
    fieldsDeclared(shard, climate)
    ? climate
    : undefined
}

/** A copy of the weather section to fill, with the carrier row in when the file has no weather. */
function sectionToFill(shard: Readonly<MigratingShard>): unknown {
  const section = structuredClone(shard.sections.get(WEATHER))
  if (noWeather(shard) && isRecord(section) && isRecord(section['rows'])) {
    section['rows']['weather'] = [carrierRow()]
  }
  return section
}

/** The weather section with the climate on its first plain row, when the step applies. */
function filledSection(shard: Readonly<MigratingShard>): unknown {
  const climate = pendingClimate(shard)
  if (climate === undefined) {
    return undefined
  }
  const section = sectionToFill(shard)
  const target = plainRow({ ...shard, sections: new Map([[WEATHER, section]]) })
  if (target === undefined) {
    return undefined
  }
  target['climate'] = climate
  return weatherAdmits(section) && fitsSourceBytes(shard, WEATHER, section)
    ? section
    : undefined
}

/** HA9: a client plan's eased weather fields become the first plain weather row's climate. */
const weatherClimate: FormatMigration = {
  id: 'ha9-weather-climate',
  to: CURRENT,
  touches: 'data',
  // HOST-AUDIT HA9 Wave 2 (Codex r1): the carrier row, dotted ids and linear channels reach copies the first cut left
  revision: 2,
  // Codex HA11 r2: the engine reads none of it yet, so the cook's preparation stays good
  affects: [],
  apply: (shard: MigratingShard): void => {
    const section = filledSection(shard)
    if (section !== undefined) {
      shard.sections.set(WEATHER, section)
    }
  },
  repairs: (shard: MigratingShard): boolean =>
    filledSection(shard) !== undefined,
}

/** A deprecated weather word: where it is and whether a file carries it. */
interface WeatherDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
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
    migration: 'ha9-weather-climate',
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

export { WEATHER_DEPRECATIONS, weatherClimate }
