/* oxlint-disable max-statements, typescript/no-explicit-any -- HA9 fixtures: made-up JSON, read loosely and compared whole */

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ModelRowSchema } from './model-library.ts'
import {
  WeatherClimateSchema,
  shardWeatherClimateRules,
  weatherClimateRules,
  weatherLookInputs,
} from './weather-climate.ts'

import type { ClimateContext, WeatherClimate } from './weather-climate.ts'

type Json = any

const CLIMATE: WeatherClimate = {
  channels: [
    { id: 'dust', rest: 0, sky: 'dust-storm' },
    { id: 'flash', rest: 0, ease: 8 },
    { id: 'mist', rest: 0.1, range: [0, 2] },
  ],
  values: { storm: { dust: 0.2, mist: 1.5 } },
  odds: [
    { from: 'clear', to: 'storm', weight: 1 },
    { from: 'clear', to: 'clear', weight: 3 },
  ],
  cells: [
    {
      id: 'squall',
      state: 'storm',
      at: [120, -40],
      shape: { kind: 'circle', radius: 85 },
      edge: 20,
      height: [0, 400],
      drift: { velocity: [3, 0], bound: 600 },
      states: ['clear'],
      curtain: { rings: 3, height: 250 },
    },
  ],
  holds: [
    {
      id: 'boss',
      while: { all: ['shared.boss-awake'] },
      state: 'storm',
      priority: 90,
    },
    {
      id: 'trial',
      while: { any: ['mist-up'] },
      quest: 'trial',
      values: { mist: 2 },
      priority: 10,
    },
    {
      id: 'cell-calm',
      while: { none: ['player.storm-wish'] },
      cell: 'squall',
      state: 'clear',
      priority: 5,
    },
  ],
  strikes: [
    {
      id: 'bolt',
      states: ['storm'],
      every: [4, 12],
      radius: 60,
      reach: 3.2,
      hit: 'weather.bolt',
      push: { speed: 6, up: 2 },
      flash: 'flash',
      sheltered: true,
    },
  ],
  wind: {
    direction: 1.2,
    speed: [0, 18],
    gust: { every: [3, 9], strength: 0.4 },
    push: 0.3,
  },
  lifts: [
    {
      id: 'thermal',
      at: [10, 10],
      radius: 8,
      height: [0, 60],
      speed: 5,
      states: ['clear'],
    },
  ],
  cover: { cell: 1, models: true, volumes: ['dry'] },
}

const CONTEXT: ClimateContext = {
  states: ['clear', 'storm'],
  weatherKeys: ['dust-storm'],
  flags: ['shared.boss-awake', 'player.storm-wish'],
  strikes: ['weather.bolt'],
  tags: ['dry'],
  quests: undefined,
}

test('a whole climate admits, and its names check against the file', (): void => {
  expect(safeParse(WeatherClimateSchema, CLIMATE).output).toEqual(CLIMATE)
  expect(weatherClimateRules({ id: 'sky', climate: CLIMATE }, CONTEXT)).toEqual(
    [],
  )
  expect(
    weatherClimateRules(
      { id: 'sky', climate: CLIMATE },
      {
        states: ['clear'],
        weatherKeys: [],
        flags: [],
        strikes: [],
        tags: [],
        quests: { ids: ['other'], flags: [] },
      },
    ),
  ).toEqual([
    'world/weather sky climate values: storm is not a state of the row',
    'world/weather sky climate odds: storm is not a state of the row',
    'world/weather sky climate cell squall: storm is not a state of the row',
    'world/weather sky climate hold boss: storm is not a state of the row',
    'world/weather sky climate strike bolt: storm is not a state of the row',
    'world/weather sky climate hold boss: shared.boss-awake is no declared public bool state field',
    'world/weather sky climate hold cell-calm: player.storm-wish is no declared public bool state field',
    'world/weather sky climate strike bolt: hit weather.bolt is not a rows.strikes row',
    'world/weather sky climate channel dust: sky dust-storm is no world/days sky named key from weather',
    'world/weather sky climate cover: tag dry is not declared in world/tags',
  ])
  expect(weatherClimateRules({ id: 'sky' }, CONTEXT)).toEqual([])
})

test('climate shapes the engine cannot run are refused', (): void => {
  const admits = (extra: Json): boolean =>
    safeParse(WeatherClimateSchema, { ...CLIMATE, ...extra }).success
  expect(admits({ channels: [{ id: 'rain', rest: 0 }] })).toBe(false)
  expect(
    admits({
      channels: [
        { id: 'dust', rest: 0 },
        { id: 'dust', rest: 0 },
      ],
    }),
  ).toBe(false)
  expect(admits({ channels: [{ id: 'dust', rest: 3 }] })).toBe(false)
  expect(admits({ values: { storm: { smoke: 0.5 } } })).toBe(false)
  expect(admits({ values: { storm: { mist: 2.5 } } })).toBe(false)
  expect(admits({ values: { storm: { rain: 0.5 } } })).toBe(true)
  expect(
    admits({ holds: [{ id: 'a', while: {}, state: 'storm', priority: 1 }] }),
  ).toBe(false)
  expect(
    admits({ holds: [{ id: 'a', while: { all: ['x'] }, priority: 1 }] }),
  ).toBe(false)
  expect(
    admits({
      holds: [
        {
          id: 'a',
          while: { all: ['x'] },
          cell: 'squall',
          values: { dust: 1 },
          priority: 1,
        },
      ],
    }),
  ).toBe(false)
  expect(
    admits({ strikes: [{ ...CLIMATE.strikes?.[0], flash: 'glare' }] }),
  ).toBe(false)
  expect(
    admits({ strikes: [{ ...CLIMATE.strikes?.[0], every: [12, 4] }] }),
  ).toBe(false)
  expect(admits({ wind: { direction: 0, speed: [5, 1], push: 0 } })).toBe(false)
  expect(admits({ cover: { cell: 0.1, models: true } })).toBe(false)
  expect(
    admits({ cells: [{ ...CLIMATE.cells?.[0], curtain: { rings: 5 } }] }),
  ).toBe(false)
  expect(admits({ cells: [{ ...CLIMATE.cells?.[0], at: [1, 2, 3] }] })).toBe(
    false,
  )
})

test('every weather channel is a float look input, and the file rules read the running day and tags', (): void => {
  const plain = {
    id: 'sky',
    states: [],
    climate: { channels: [{ id: 'dust', rest: 0 }] },
  }
  expect(weatherLookInputs([plain, { id: 'old', program: 'x' }])).toEqual([
    'weather.overcast',
    'weather.rain',
    'weather.wet',
    'weather.wind',
    'weather.fog',
    'weather.dust',
  ])
  expect(weatherLookInputs([{ id: 'old', program: 'x' }])).toEqual([])
  const errors = shardWeatherClimateRules(
    {
      rows: {
        weather: [
          {
            id: 'sky',
            states: [{ id: 'clear' }, { id: 'storm' }],
            climate: CLIMATE,
          },
        ],
        strikes: [{ id: 'weather.bolt' }],
        days: [
          { sky: { named: [{ id: 'dust-storm', from: 'weather' }] } },
          { sky: { named: [{ id: 'other', from: 'weather' }] } },
        ],
      },
      state: {
        shared: [{ name: 'boss-awake', type: 'bool', privacy: 'public' }],
        player: [{ name: 'storm-wish', type: 'bool', privacy: 'owner' }],
      },
    },
    new Map([['world/tags', { tags: [{ id: 'dry', meaning: 'kept dry' }] }]]),
  )
  expect(errors).toEqual([
    'world/weather sky climate hold cell-calm: player.storm-wish is no declared public bool state field',
  ])
})

test('a model row may keep rain off as a roof or a crown', (): void => {
  const row = { id: 'example-crown', file: 'example-crown.glb' }
  expect(
    safeParse(ModelRowSchema, {
      ...row,
      shelter: { kind: 'crown', share: 0.7 },
    }).success,
  ).toBe(true)
  expect(
    safeParse(ModelRowSchema, { ...row, shelter: { kind: 'tent', share: 1 } })
      .success,
  ).toBe(false)
})
