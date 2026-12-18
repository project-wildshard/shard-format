/* oxlint-disable typescript/no-explicit-any, typescript/no-unsafe-argument, typescript/no-unsafe-member-access, typescript/prefer-readonly-parameter-types, unicorn/no-useless-undefined -- HA9 fixtures: made-up JSON, read loosely and compared whole */
// HOST-AUDIT HA9 (lane w2-generic): an eased field moves onto a climate channel that plays as it did. A file with no
// weather row gets a calm one to carry the climate; a dotted field id becomes a channel id with dashes and the channel
// writes the old field; the ease stays linear.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  WeatherClimateSchema,
  shardWeatherClimateRules,
} from './weather-climate.ts'

type Json = any

const FIELD = 'marsh.glow'
const CHANNEL = 'marsh-glow'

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
