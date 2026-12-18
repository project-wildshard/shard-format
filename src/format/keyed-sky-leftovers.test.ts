/* oxlint-disable max-lines, max-lines-per-function, max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- HA6 fixture: the step's own made-up JSON, compared whole */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { PHOTO_DOME_DEFAULTS, TOON_DOME_DEFAULTS } from './day-sky-defaults.ts'
import { dayRows, lookDayRow } from './keyed-sky-day.ts'
import { leftoversRow } from './keyed-sky-leftovers.ts'
import { KEYED_SKY } from './keyedSky.ts'
import { RowsSchema } from './rows.ts'
import { ToonDaySchema } from './toonLook.ts'

import type { MigratingShard } from './format-migrations.ts'

// HOST-AUDIT HA6 (G2), the keyed sky reading: the look's leftovers fill the world/days row (made-up shards only, ZS4).
const STEP = new URL('fixtures/step-ha6-sky-leftovers.json', import.meta.url)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { sections: Record<string, unknown> }
}

type Json = Record<string, unknown>

/** The keyed sky reading's two halves, as the chain's HA6 steps ran them before 0.122.0. */
const daySky = {
  apply: (shard: MigratingShard): void => {
    const row = lookDayRow(shard)
    if (row !== undefined) {
      dayRows(shard)?.push(row)
    }
  },
}
const skyLeftovers = {
  apply: (shard: MigratingShard): void => {
    const row = leftoversRow(shard)
    const days = dayRows(shard)
    if (row !== undefined && days !== undefined) {
      days[0] = row
    }
  },
  repairs: (shard: Readonly<MigratingShard>): boolean =>
    leftoversRow(shard) !== undefined,
}

function shardOf(sections: Readonly<Record<string, unknown>>): MigratingShard {
  return {
    index: {},
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

function firstRow(shard: Readonly<MigratingShard>): Json {
  const section = shard.sections.get('world/days') as {
    rows: { days: Json[] }
  }
  return section.rows.days[0] ?? {}
}

function admitted(row: unknown): boolean {
  return safeParse(RowsSchema, {
    strikes: [],
    weather: [],
    days: [row],
    species: [],
    looks: [],
    compendiums: [],
    loot: [],
  }).success
}

const preset = (night: number, dusk: number, lift: number): Json => ({
  sky: {
    zenith: [0.1, 0.3, 0.8],
    horizon: [0.7, 0.8, 0.9],
    below: [0.2, 0.2, 0.3],
    sunGlow: [1, 0.8, 0.6],
    cloudLit: [1, 1, 1],
    cloudShade: [0.5, 0.5, 0.6],
    night,
  },
  light: [1, 0.9, 0.8],
  lightI: 2,
  hemiSky: [0.5, 0.6, 0.8],
  hemiGround: [0.3, 0.3, 0.2],
  hemiI: 0.5,
  lift: [lift, lift, lift],
  rim: [1.4, 0.8, 0.6],
  fogNear: [0.6, 0.7, 0.9],
  fogSun: [0.9, 0.8, 0.7],
  disc: [1, 1, 0.9],
  cloudShadow: 0.3,
  dusk,
})

const toonDay = {
  dayFraction: 0.8,
  start: 0.3,
  schedule: [
    { phase: 'day', from: 6, to: 18, minutes: 1 },
    { phase: 'night', from: 18, to: 30, minutes: 1 },
  ],
  fixed: { midday: 0.4, golden: 0.7, sunset: 0.8, night: 0.9 },
  namedPhases: { dawn: 0.98, noon: 0.4, dusk: 0.85, night: 0.9 },
  sun: {
    rise: 60,
    sweep: 240,
    noon: 70,
    nightRise: 300,
    nightSweep: 120,
    nadir: 20,
  },
  moon: { rise: 100, sweep: 140, base: 20, arc: 30 },
  night: {
    eve: { span: [0.78, 0.8], height: 0.25 },
    rise: [0.82, 0.86],
    fall: [0.97, 1],
  },
  fade: { sunY: [0, 0.08], moonIn: [0.84, 0.86], moonOut: [0.98, 0.99] },
  frames: [
    [0, 'warm'],
    [0.5, 'dark'],
    [1, 'warm'],
  ],
  presets: { warm: preset(0, 0.2, 0.1), dark: preset(1, 1, 0.02) },
  ...TOON_DOME_DEFAULTS,
}

function toonShard(): MigratingShard {
  const shard = shardOf({
    'world/days': { rows: { days: [] } },
    'look/toon': { sky: { cycleSeconds: 240, day: toonDay } },
  })
  daySky.apply(shard)
  return shard
}

test('HA6 D: the defaults are admitted renderer tuning', (): void => {
  expect(safeParse(ToonDaySchema, toonDay).success).toBe(true)
  const keyed = fixture.before.sections['look/keyed-sky'] as Json
  const full = {
    ...keyed,
    response: PHOTO_DOME_DEFAULTS.response,
    overcast: PHOTO_DOME_DEFAULTS.overcast,
    dome: PHOTO_DOME_DEFAULTS.dome,
  }
  expect(safeParse(KEYED_SKY, full).issues).toBeUndefined()
})

test('HA6 D: a toon row takes its keys light and its curves from the look, once', (): void => {
  const shard = toonShard()
  expect(skyLeftovers.repairs(shard)).toBe(true)
  skyLeftovers.apply(shard)
  const row = firstRow(shard)
  const sky = row['sky'] as { keys: { look: Json }[]; curves: Json }
  expect(admitted(row)).toBe(true)
  expect(
    sky.keys.map((key: { look: Json }): unknown[] => [
      key.look['lift'],
      key.look['rim'],
      key.look['night'],
      key.look['dusk'],
    ]),
  ).toEqual([
    [[0.1, 0.1, 0.1], [1.4, 0.8, 0.6], 0, 0.2],
    [[0.02, 0.02, 0.02], [1.4, 0.8, 0.6], 1, 1],
    [[0.1, 0.1, 0.1], [1.4, 0.8, 0.6], 0, 0.2],
  ])
  expect(sky.curves).toEqual({ night: toonDay.night, fade: toonDay.fade })
  expect(skyLeftovers.repairs(shard)).toBe(false)
  const once = structuredClone(row)
  skyLeftovers.apply(shard)
  expect(firstRow(shard)).toEqual(once)
})

test('HA6 D: a photo row takes its curves, radius and unpacked files', (): void => {
  const shard = shardOf(fixture.before.sections)
  skyLeftovers.apply(shard)
  const sky = firstRow(shard)['sky'] as {
    dome: { radius: number; photos: Json[] }
    curves: Json
  }
  expect(sky.dome.radius).toBe(2000)
  expect(sky.dome.photos[0]).toMatchObject({
    file: 'look/sky/day.bin',
    image: '/assets/sample/sample_day.jpg',
    gain: '/assets/sample/sample_day.gain.png',
  })
  expect(sky.curves).toMatchObject({ dusk: [0.06, 0.35], nightShadow: 0.8 })
  expect(admitted(firstRow(shard))).toBe(true)
})

test('HA6 D: it fills, never overwrites, and reads only the look of its own dome', (): void => {
  const shard = toonShard()
  const row = firstRow(shard)
  const sky = row['sky'] as { keys: { look: Json }[]; curves?: unknown }
  const own = {
    night: { rise: [0.1, 0.2], fall: [0.3, 0.4] },
    fade: toonDay.fade,
  }
  sky.curves = own
  const [first] = sky.keys
  if (first !== undefined) {
    first.look['lift'] = [0.5, 0.5, 0.5]
  }
  skyLeftovers.apply(shard)
  const after = firstRow(shard)['sky'] as typeof sky
  expect(after.curves).toEqual(own)
  expect(after.keys[0]?.look['lift']).toEqual([0.5, 0.5, 0.5])
  expect(after.keys[0]?.look['rim']).toEqual([1.4, 0.8, 0.6])
  // A photo dome with only a toon look, or no sky at all, is left alone
  const other = shardOf({
    ...fixture.before.sections,
    'look/keyed-sky': undefined,
    'look/toon': { sky: { cycleSeconds: 240, day: toonDay } },
  })
  other.sections.delete('look/keyed-sky')
  expect(skyLeftovers.repairs(other)).toBe(false)
  const plain = shardOf({ 'world/days': { rows: { days: [] } } })
  expect(skyLeftovers.repairs(plain)).toBe(false)
})

test('HA6 D: a moved key takes the nearest preset in point', (): void => {
  const shard = toonShard()
  const sky = firstRow(shard)['sky'] as { keys: { at: number }[] }
  sky.keys = sky.keys.slice(1)
  for (const key of sky.keys) {
    key.at -= 0.01
  }
  skyLeftovers.apply(shard)
  const {
    sky: { keys },
  } = firstRow(shard) as { sky: { keys: { look: Json }[] } }
  expect(keys.map((key: { look: Json }): unknown => key.look['night'])).toEqual(
    [1, 0],
  )
})

test('HA6 D: the row refuses curves out of order and key light out of range', (): void => {
  const shard = toonShard()
  skyLeftovers.apply(shard)
  const row = firstRow(shard)
  const { sky } = row as { sky: { curves: Json; keys: { look: Json }[] } }
  expect(
    admitted({
      ...row,
      sky: { ...sky, curves: { ...sky.curves, dusk: [0.5, 0.1] } },
    }),
  ).toBe(false)
  expect(
    admitted({
      ...row,
      sky: {
        ...sky,
        keys: sky.keys.map((key: { look: Json }): { look: Json } =>
          Object.assign(structuredClone(key), {
            look: Object.assign(structuredClone(key.look), { night: 2 }),
          }),
        ),
      },
    }),
  ).toBe(false)
})

test('HA6 D: a deleted key at a shared point never lends its light to the one left (Codex r1)', (): void => {
  const twin = {
    ...toonDay,
    presets: {
      ...toonDay.presets,
      dark: { ...preset(1, 1, 0.02), light: [0.2, 0.2, 0.5] },
    },
    frames: [
      [0, 'warm'],
      [0.5, 'dark'],
      [0.5, 'warm'],
      [1, 'warm'],
    ],
  }
  const shard = shardOf({
    'world/days': { rows: { days: [] } },
    'look/toon': { sky: { cycleSeconds: 240, day: twin } },
  })
  daySky.apply(shard)
  const { sky } = firstRow(shard) as { sky: { keys: Json[] } }
  // The first of the two keys at 0.5 (the dark one) is deleted.
  sky.keys.splice(1, 1)
  skyLeftovers.apply(shard)
  const after = (firstRow(shard) as { sky: { keys: { look: Json }[] } }).sky
  expect(after.keys[1]?.look['night']).toBe(0)
  expect(after.keys[1]?.look['lift']).toEqual([0.1, 0.1, 0.1])
  // Two presets the key's look can't tell apart: nothing is filled.
  const blind = shardOf({
    'world/days': { rows: { days: [] } },
    'look/toon': {
      sky: { cycleSeconds: 240, day: { ...twin, presets: toonDay.presets } },
    },
  })
  daySky.apply(blind)
  const blindSky = (firstRow(blind) as { sky: { keys: Json[] } }).sky
  blindSky.keys.splice(1, 1)
  skyLeftovers.apply(blind)
  const kept = (firstRow(blind) as { sky: { keys: { look: Json }[] } }).sky
  expect(kept.keys[1]?.look['lift']).toBeUndefined()
  expect(kept.keys[0]?.look['lift']).toEqual([0.1, 0.1, 0.1])
})

test('HA6 D: authored curves keep theirs and gain only what they lack (Codex r1)', (): void => {
  const shard = shardOf(fixture.before.sections)
  const { sky } = firstRow(shard) as { sky: Json }
  const own = {
    night: { rise: [0.7, 0.75], fall: [0.9, 0.95] },
    fade: { sunY: [0, 0.1], moonIn: [0.8, 0.85], moonOut: [0.95, 0.99] },
    dusk: [0.1, 0.3],
  }
  sky['curves'] = structuredClone(own)
  skyLeftovers.apply(shard)
  const after = (firstRow(shard) as { sky: { curves: Json } }).sky.curves
  expect(after).toEqual({
    ...own,
    dawn: { at: 0.008, width: [0.01, 0.07] },
    nightShadow: 0.8,
  })
})

test('HA6 D: a photo file pair is filled whole or beside its legacy half only (Codex r1)', (): void => {
  const shard = shardOf(fixture.before.sections)
  const keyed = shard.sections.get('look/keyed-sky') as Json
  keyed['keyFiles'] = {
    color: '/assets/{id}/{id}.jpg',
    gain: '/assets/{id}/{id}.gain.png',
  }
  const { sky } = firstRow(shard) as {
    sky: { dome: { photos: Json[] } }
  }
  const [day, night] = sky.dome.photos
  if (day === undefined || night === undefined) {
    throw new Error('two photos')
  }
  delete day['gain']
  night['image'] = '/own/night.jpg'
  delete night['gain']
  skyLeftovers.apply(shard)
  const {
    sky: {
      dome: { photos },
    },
  } = firstRow(shard) as { sky: { dome: { photos: Json[] } } }
  expect(photos[0]).toMatchObject({
    image: '/assets/sample_day/sample_day.jpg',
    gain: '/assets/sample_day/sample_day.gain.png',
  })
  expect(photos[1]?.['image']).toBe('/own/night.jpg')
  expect(photos[1]?.['gain']).toBeUndefined()
})

test('HA6 D: a phase clock keeps its curve points within the cycle', (): void => {
  const shard = toonShard()
  skyLeftovers.apply(shard)
  const row = firstRow(shard)
  const { sky } = row as { sky: { curves: { night: Json } } }
  expect(admitted(row)).toBe(true)
  expect(
    admitted({
      ...row,
      sky: {
        ...sky,
        curves: { ...sky.curves, night: { rise: [0.8, 2], fall: [3, 4] } },
      },
    }),
  ).toBe(false)
})

test('HA6 D: an untouched group of keys at one point matches its frames in order (Codex r2)', (): void => {
  const pair = {
    ...toonDay,
    frames: [
      [0, 'warm'],
      [0.5, 'dark'],
      [0.5, 'warm'],
      [1, 'warm'],
    ],
  }
  const shard = shardOf({
    'world/days': { rows: { days: [] } },
    'look/toon': { sky: { cycleSeconds: 240, day: pair } },
  })
  daySky.apply(shard)
  skyLeftovers.apply(shard)
  const { sky } = firstRow(shard) as { sky: { keys: { look: Json }[] } }
  expect(
    sky.keys.map((key: { look: Json }): unknown => key.look['night']),
  ).toEqual([0, 1, 0, 0])
})

test('HA6 D: an hour clock takes no phase curves or presets (Codex r2)', (): void => {
  const shard = toonShard()
  const row = firstRow(shard)
  row['units'] = 'hour'
  row['start'] = 9
  skyLeftovers.apply(shard)
  const { sky } = firstRow(shard) as {
    sky: { curves?: unknown; keys: { look: Json }[] }
  }
  expect(sky.curves).toBeUndefined()
  expect(sky.keys[0]?.look['lift']).toBeUndefined()
})

test('HA6 D: a gain the old step wrote with one id replaced takes the whole pair (Codex r2)', (): void => {
  const shard = shardOf(fixture.before.sections)
  const keyed = shard.sections.get('look/keyed-sky') as Json
  keyed['keyFiles'] = {
    color: '/assets/{id}/{id}.jpg',
    gain: '/assets/{id}/{id}.gain.png',
  }
  const {
    sky: {
      dome: { photos },
    },
  } = firstRow(shard) as { sky: { dome: { photos: Json[] } } }
  const [day] = photos
  if (day === undefined) {
    throw new Error('a photo')
  }
  day['gain'] = '/assets/sample_day/{id}.gain.png'
  skyLeftovers.apply(shard)
  const {
    sky: {
      dome: { photos: after },
    },
  } = firstRow(shard) as { sky: { dome: { photos: Json[] } } }
  expect(after[0]).toMatchObject({
    image: '/assets/sample_day/sample_day.jpg',
    gain: '/assets/sample_day/sample_day.gain.png',
  })
})

test('HA6 D: swapped keys at one point keep their own light, an authored photo is left whole, a lost moon returns (Codex r3)', (): void => {
  const pair = {
    ...toonDay,
    presets: {
      ...toonDay.presets,
      dark: { ...preset(1, 1, 0.02), light: [0.2, 0.2, 0.5] },
    },
    frames: [
      [0, 'warm'],
      [0.5, 'dark'],
      [0.5, 'warm'],
      [1, 'warm'],
    ],
  }
  const toon = shardOf({
    'world/days': { rows: { days: [] } },
    'look/toon': { sky: { cycleSeconds: 240, day: pair } },
  })
  daySky.apply(toon)
  const { sky } = firstRow(toon) as { sky: { keys: Json[] } }
  const [, second, third] = sky.keys
  if (second === undefined || third === undefined) {
    throw new Error('four keys')
  }
  sky.keys.splice(1, 2, third, second)
  skyLeftovers.apply(toon)
  const swapped = (firstRow(toon) as { sky: { keys: { look: Json }[] } }).sky
  expect(swapped.keys[1]?.look['night']).toBe(0)
  expect(swapped.keys[2]?.look['night']).toBe(1)

  const photo = shardOf(fixture.before.sections)
  const {
    sky: { dome },
  } = firstRow(photo) as { sky: { dome: { photos: Json[]; moon?: string } } }
  dome.photos.push({
    id: 'own',
    file: '/own/sky.jpg',
    sunAzimuth: 0,
    sunElevation: 30,
  })
  delete dome.moon
  skyLeftovers.apply(photo)
  const {
    sky: { dome: after },
  } = firstRow(photo) as { sky: { dome: { photos: Json[]; moon?: string } } }
  expect(after.photos[2]).toEqual({
    id: 'own',
    file: '/own/sky.jpg',
    sunAzimuth: 0,
    sunElevation: 30,
  })
  expect(after.moon).toBe('night')
  expect(admitted(firstRow(photo))).toBe(true)
})
