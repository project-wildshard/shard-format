/* oxlint-disable max-statements, typescript/no-explicit-any, typescript/no-unsafe-type-assertion, typescript/no-unsafe-argument, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-member-access, typescript/no-unsafe-return, typescript/prefer-readonly-parameter-types, unicorn/no-useless-undefined -- HA9 fixtures: made-up JSON, read loosely and compared whole */
// HOST-AUDIT HA9 (lane w2-generic): an eased field moves onto a climate channel that plays as it did. A file with no
// weather row gets a calm one to carry the climate; a dotted field id becomes a channel id with dashes and the channel
// writes the old field; the ease stays linear.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { weatherClimate } from './format-migration-weather.ts'
import { RowsSchema } from './rows.ts'
import {
  WeatherClimateSchema,
  shardWeatherClimateRules,
} from './weather-climate.ts'

import type { MigratingShard } from './format-migrations.ts'

type Json = any

const FIELD = 'marsh.glow'
const CHANNEL = 'marsh-glow'

function planOf(field: Json): Json {
  return {
    features: [
      {
        kind: 'weather.fields',
        quest: 'marsh.lit',
        rows: {
          version: 1,
          fields: [
            {
              field: FIELD,
              ease: { rate: 0.15 },
              else: 0.2,
              min: 0,
              max: 1,
              steps: [
                { when: { all: ['marsh.lit'] }, value: 1 },
                {
                  when: { count: { atLeast: 1, of: ['marsh.a', 'marsh.b'] } },
                  value: 0.5,
                },
              ],
              ...field,
            },
          ],
        },
      },
    ],
  }
}

function shardOf(
  field: Json = {},
  weather: Json[] = [],
  declared: Json[] = [{ name: FIELD, type: 'f64', privacy: 'host' }],
): MigratingShard {
  return {
    index: { sections: [] },
    sections: new Map<string, unknown>([
      ['client/plan', planOf(field)],
      ['world/weather', { rows: { weather } }],
      ['state/state', { state: { shared: declared, player: [] } }],
    ]),
    mounts: new Map(),
  }
}

function rowsOf(shard: Readonly<MigratingShard>): Json[] {
  return (shard.sections.get('world/weather') as Json).rows.weather
}

test('a file with no weather row gets a calm row carrying the climate', (): void => {
  const shard = shardOf()
  expect(weatherClimate.repairs?.(shard)).toBe(true)
  weatherClimate.apply(shard)
  const [row, ...rest] = rowsOf(shard)
  expect(rest).toEqual([])
  expect(row.states).toEqual([
    {
      id: 'calm',
      next: 'calm',
      length: [86_400, 86_400],
      numbers: { overcast: 0, rain: 0, wet: 0, wind: 0, fog: 0 },
    },
  ])
  expect(
    safeParse(RowsSchema, {
      strikes: [],
      weather: [row],
      days: [],
      species: [],
      looks: [],
      compendiums: [],
      loot: [],
    }).success,
  ).toBe(true)
  expect(row.climate.channels).toEqual([
    {
      id: CHANNEL,
      rest: 0.2,
      range: [0, 1],
      ease: 0.15,
      easing: 'linear',
      field: FIELD,
    },
  ])
  expect(row.climate.holds.map((hold: Json): string => hold.id)).toEqual([
    `${CHANNEL}.step-1`,
    `${CHANNEL}.step-2`,
  ])
  expect(row.climate.holds[1].values).toEqual({ [CHANNEL]: 0.5 })
  expect(weatherClimate.repairs?.(shard)).toBe(false)
})

test('a program row is a weather the step leaves alone, beside a plain row too (Codex r1)', (): void => {
  const plain = {
    id: 'sky',
    states: [{ id: 'calm', next: 'calm', length: [60, 60] }],
  }
  for (const weather of [
    [{ id: 'sky', program: 'p' }],
    [plain, { id: 'storm', program: 'p' }],
  ]) {
    expect(weatherClimate.repairs?.(shardOf({}, weather))).toBe(false)
  }
})

test('a field the shard does not declare as a host f64 field stays as it was (Codex r1)', (): void => {
  for (const declared of [
    [],
    [{ name: FIELD, type: 'f64', privacy: 'public' }],
    [{ name: FIELD, type: 'bool', privacy: 'host' }],
  ]) {
    expect(weatherClimate.repairs?.(shardOf({}, [], declared))).toBe(false)
  }
})

test('an empty any was no clause to the old table, and is none in the hold (Codex r1)', (): void => {
  const shard = shardOf({
    steps: [{ when: { all: ['marsh.lit'], any: [] }, value: 1 }],
  })
  weatherClimate.apply(shard)
  expect(rowsOf(shard)[0].climate.holds[0].while).toEqual({
    all: ['marsh.lit'],
  })
})

test('a linear channel names its ease; a field is a declared host f64 field one channel writes', (): void => {
  const channel = { id: CHANNEL, rest: 0 }
  expect(
    safeParse(WeatherClimateSchema, {
      channels: [{ ...channel, easing: 'linear' }],
    }).success,
  ).toBe(false)
  expect(
    safeParse(WeatherClimateSchema, {
      channels: [{ ...channel, field: 'Bad Name' }],
    }).success,
  ).toBe(false)
  const shard = (channels: Json[], type = 'f64', privacy = 'host'): Json => ({
    rows: {
      weather: [
        {
          id: 'sky',
          states: [{ id: 'calm' }],
          climate: { channels },
        },
      ],
      strikes: [],
      days: [],
    },
    state: { shared: [{ name: FIELD, type, privacy }], player: [] },
  })
  const written = { ...channel, field: FIELD }
  expect(shardWeatherClimateRules(shard([written]), undefined)).toEqual([])
  for (const refused of [
    shard([written], 'bool'),
    shard([written], 'f64', 'public'),
    shard([{ ...written, field: 'other' }]),
  ]) {
    expect(shardWeatherClimateRules(refused, undefined)).toEqual([
      `world/weather sky climate: field ${String(refused.rows.weather[0].climate.channels[0].field)} is no declared host f64 shared state field`,
    ])
  }
  expect(
    shardWeatherClimateRules(
      shard([written, { ...written, id: 'other' }]),
      undefined,
    ),
  ).toEqual(['world/weather sky climate: two channels write one field'])
})
