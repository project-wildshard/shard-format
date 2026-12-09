/* oxlint-disable max-lines, unicorn/consistent-function-scoping, max-lines-per-function, unicorn/no-useless-undefined, max-statements, typescript/no-explicit-any, typescript/no-unsafe-type-assertion, typescript/no-unsafe-argument, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-member-access, typescript/no-unsafe-return -- HA9 fixtures: made-up JSON, read loosely and compared whole */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { weatherClimate } from './format-migration-weather.ts'
import { ModelRowSchema } from './model-library.ts'
import {
  WEATHER_EVENTS,
  WeatherClimateSchema,
  shardWeatherClimateRules,
  weatherClimateRules,
  weatherLookInputs,
} from './weather-climate.ts'

import type { MigratingShard } from './format-migrations.ts'
import type { ClimateContext, WeatherClimate } from './weather-climate.ts'

type Json = any

const STEP = new URL(
  '../../corpus/format-steps/ha9-weather-climate.json',
  import.meta.url,
)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { index: Json; sections: Json }
  after: { index: Json; sections: Json }
}

function shardOf(sections: Json): MigratingShard {
  return {
    index: { sections: [] },
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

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

test('ha9-weather-climate fills the climate from eased fields once', (): void => {
  const shard = shardOf(fixture.before.sections)
  expect(weatherClimate.repairs?.(shard)).toBe(true)
  weatherClimate.apply(shard)
  expect(Object.fromEntries(shard.sections)).toEqual(fixture.after.sections)
  expect(weatherClimate.repairs?.(shard)).toBe(false)
  const [row] = (shard.sections.get('world/weather') as Json).rows.weather
  expect(safeParse(WeatherClimateSchema, row.climate).success).toBe(true)
  expect(row.climate.holds.map((hold: Json): number => hold.priority)).toEqual([
    99, 98,
  ])
  const used = deprecationsUsed({ index: {}, sections: shard.sections }).map(
    (entry: Readonly<{ id: string }>): string => entry.id,
  )
  expect(used).toContain('weather.eased-fields')
})

test('ha9-weather-climate leaves a file alone when a field does not carry over', (): void => {
  const named = (patch: (field: Json) => void): MigratingShard => {
    const sections = structuredClone(fixture.before.sections)
    patch(sections['client/plan'].features[0].rows.fields[0])
    return shardOf(sections)
  }
  for (const shard of [
    named((field: Json): void => {
      field.field = 'fog'
    }),
    named((field: Json): void => {
      field.field = 'uDust'
    }),
    named((field: Json): void => {
      field.steps[0].value = 9
    }),
  ]) {
    expect(weatherClimate.repairs?.(shard)).toBe(false)
    const before = structuredClone(Object.fromEntries(shard.sections))
    weatherClimate.apply(shard)
    expect(Object.fromEntries(shard.sections)).toEqual(before)
  }
  const authored = structuredClone(fixture.before.sections)
  authored['world/weather'].rows.weather[0].climate = {}
  expect(weatherClimate.repairs?.(shardOf(authored))).toBe(false)
  const programOnly = structuredClone(fixture.before.sections)
  programOnly['world/weather'].rows.weather = [{ id: 'sky', program: 'p' }]
  const used = deprecationsUsed({
    index: { files: [{ name: 'world/rain.json' }] },
    sections: shardOf(programOnly).sections,
  }).map((entry: Readonly<{ id: string }>): string => entry.id)
  expect(weatherClimate.repairs?.(shardOf(programOnly))).toBe(false)
  expect(used).toContain('weather.program-row')
  expect(used).toContain('weather.forest-family')
})

test('Codex HA9 r1: an open step is the rest, reserved ids, positive intervals and odds, one climate, quest flags', (): void => {
  const sections = structuredClone(fixture.before.sections)
  sections['client/plan'].features[0].rows.fields[0].steps[1].when = {}
  const shard = shardOf(sections)
  weatherClimate.apply(shard)
  const [row] = (shard.sections.get('world/weather') as Json).rows.weather
  expect(row.climate.channels[0].rest).toBe(0.2)
  expect(row.climate.holds.map((hold: Json): string => hold.id)).toEqual([
    'dust.step-1',
  ])

  const admits = (extra: Json): boolean =>
    safeParse(WeatherClimateSchema, { ...CLIMATE, ...extra }).success
  expect(admits({ channels: [{ id: 'constructor', rest: 0 }] })).toBe(false)
  expect(
    admits({ strikes: [{ ...CLIMATE.strikes?.[0], every: [0, 0] }] }),
  ).toBe(false)
  expect(
    admits({
      wind: {
        direction: 0,
        speed: [0, 1],
        gust: { every: [0, 1], strength: 0.2 },
        push: 0,
      },
    }),
  ).toBe(false)
  expect(admits({ odds: [{ from: 'clear', to: 'storm', weight: 0 }] })).toBe(
    false,
  )
  expect(WEATHER_EVENTS).toEqual({
    state: 'weather:state',
    strike: 'weather:strike',
  })

  const plain = {
    id: 'a',
    states: [{ id: 'clear' }, { id: 'storm' }],
    climate: {},
  }
  const base = {
    rows: { weather: [plain, { ...plain, id: 'b' }], strikes: [], days: [] },
    state: { shared: [], player: [] },
  }
  expect(shardWeatherClimateRules(base, undefined)).toEqual([
    'world/weather: at most one row carries a climate (the one weather)',
  ])
  expect(
    weatherLookInputs([
      { ...plain, climate: { channels: [{ id: 'dust', rest: 0 }] } },
      { ...plain, id: 'b' },
    ]),
  ).toContain('weather.dust')
  const quested = {
    ...base,
    rows: {
      ...base.rows,
      weather: [
        {
          ...plain,
          climate: {
            holds: [
              {
                id: 'h',
                while: { all: ['tide.up', 'gate.open'] },
                quest: 'trial',
                state: 'storm',
                priority: 1,
              },
            ],
          },
        },
      ],
    },
    quests: { flags: ['gate.open'], quests: [{ id: 'trial' }] },
  }
  expect(shardWeatherClimateRules(quested, undefined)).toEqual([
    'world/weather a climate hold h: tide.up is not a quest flag',
  ])
})

test('Codex HA9 r2: an impossible step drops, a count of none always holds, one climate, quest flags, raw keys', (): void => {
  const fields = (sections: Json): Json =>
    sections['client/plan'].features[0].rows.fields[0]
  const climateAfter = (sections: Json): Json => {
    const shard = shardOf(sections)
    weatherClimate.apply(shard)
    return (shard.sections.get('world/weather') as Json).rows.weather[0].climate
  }

  const never = structuredClone(fixture.before.sections)
  fields(never).steps.unshift({
    when: { count: { of: [], atLeast: 1 } },
    value: 9,
  })
  expect(climateAfter(never)).toEqual(climateAfter(fixture.before.sections))

  const always = structuredClone(fixture.before.sections)
  fields(always).steps[1].when = { count: { of: ['storm.calm'], atLeast: 0 } }
  const opened = climateAfter(always)
  expect(opened.channels[0].rest).toBe(0.2)
  expect(opened.holds).toHaveLength(1)

  const later = structuredClone(fixture.before.sections)
  const [first] = later['world/weather'].rows.weather
  later['world/weather'].rows.weather.push({
    ...first,
    id: 'later',
    climate: {},
  })
  expect(climateAfter(later)).toBeUndefined()

  const quested = structuredClone(fixture.before.sections)
  quested['quests/quests'] = {
    quests: { flags: ['storm.rising'], quests: [{ id: 'storm-trial' }] },
  }
  expect(climateAfter(quested)).toBeUndefined()
  quested['quests/quests'].quests.flags.push('storm.calm', 'storm.over')
  expect(climateAfter(quested)).toBeDefined()

  const raw = JSON.parse(
    '{"values":{"storm":{"constructor":0.5}},"channels":[]}',
  ) as unknown
  expect(safeParse(WeatherClimateSchema, raw).success).toBe(false)
  expect(safeParse(WeatherClimateSchema, CLIMATE).output).toEqual(CLIMATE)
})

test('Codex HA9 r3: a refused row is left alone, maps are objects, raw scan is bounded, a count of none is no flag', (): void => {
  const empty = structuredClone(fixture.before.sections)
  empty['world/weather'].rows.weather[0].states = []
  const shard = shardOf(empty)
  weatherClimate.apply(shard)
  expect(shard.sections.get('world/weather')).toEqual(empty['world/weather'])

  const admits = (extra: Json): boolean =>
    safeParse(WeatherClimateSchema, { ...CLIMATE, ...extra }).success
  expect(admits({ values: [] })).toBe(false)
  expect(
    admits({ channels: [...(CLIMATE.channels ?? []), { id: 'x0', rest: 0 }] }),
  ).toBe(false)
  expect(
    admits({ channels: [...(CLIMATE.channels ?? []), { id: 'x2', rest: 0 }] }),
  ).toBe(true)
  expect(admits({ values: { storm: [] } })).toBe(false)
  const hold = { id: 'h', while: { all: ['a.b'] }, priority: 1 }
  expect(admits({ holds: [{ ...hold, values: [] }] })).toBe(false)
  expect(admits({ holds: [{ ...hold, values: {} }] })).toBe(false)
  const cyclic: Json = { channels: [] }
  cyclic.self = cyclic
  expect(safeParse(WeatherClimateSchema, cyclic).success).toBe(false)

  const counted = structuredClone(fixture.before.sections)
  const quests = {
    flags: ['storm.rising', 'storm.calm', 'storm.over'],
    quests: [{ id: 'storm-trial' }],
  }
  counted['quests/quests'] = { quests }
  counted['client/plan'].features[0].rows.fields[0].steps[0].when.count = {
    of: ['other.flag'],
    atLeast: 0,
  }
  const moved = shardOf(counted)
  weatherClimate.apply(moved)
  const [row] = (moved.sections.get('world/weather') as Json).rows.weather
  expect(row.climate.holds[0].while).toEqual({ all: ['storm.rising'] })
})
