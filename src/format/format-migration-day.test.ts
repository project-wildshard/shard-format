/* oxlint-disable max-lines, max-lines-per-function, max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- HA6 fixture: the step's own made-up JSON, compared whole */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { daySky } from './format-migration-day.ts'
import { RowsSchema } from './rows.ts'

import type { MigratingShard } from './format-migrations.ts'

// HOST-AUDIT HA6 (G2): a look section's clock and sky fill the empty world/days with the one row.
const STEP = new URL(
  '../../corpus/format-steps/ha6-day-sky.json',
  import.meta.url,
)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { sections: Record<string, unknown> }
}

function shardOf(sections: Readonly<Record<string, unknown>>): MigratingShard {
  return {
    index: {},
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

function daysOf(shard: Readonly<MigratingShard>): unknown[] {
  return (shard.sections.get('world/days') as { rows: { days: unknown[] } })
    .rows.days
}

/** The rows with only `days` set, as the section's schema admits them. */
function admitted(days: readonly unknown[]): boolean {
  const rows = {
    strikes: [],
    weather: [],
    days,
    species: [],
    looks: [],
    compendiums: [],
    loot: [],
  }
  return safeParse(RowsSchema, rows).success
}

const toonSky = {
  cycleSeconds: 240,
  day: {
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
    frames: [
      [0, 'warm'],
      [1, 'warm'],
    ],
    presets: {
      warm: {
        sky: {
          zenith: [0.1, 0.3, 0.8],
          horizon: [0.7, 0.8, 0.9],
          below: [0.2, 0.2, 0.3],
          sunGlow: [1, 0.8, 0.6],
          cloudLit: [1, 1, 1],
          cloudShade: [0.5, 0.5, 0.6],
          night: 0,
        },
        light: [1, 0.9, 0.8],
        lightI: 2,
        hemiSky: [0.5, 0.6, 0.8],
        hemiGround: [0.3, 0.3, 0.2],
        hemiI: 0.5,
        lift: [0.1, 0.1, 0.1],
        rim: [0.2, 0.2, 0.2],
        fogNear: [0.6, 0.7, 0.9],
        fogSun: [0.9, 0.8, 0.7],
        disc: [1, 1, 0.9],
        cloudShadow: 0.3,
        dusk: 0,
      },
    },
  },
}

test('HA6: a keyed sky fills the empty world/days with one admitted row, and the step runs once', (): void => {
  const shard = shardOf(fixture.before.sections)
  expect(daySky.repairs?.(shard)).toBe(true)
  daySky.apply(shard)
  const days = daysOf(shard)
  expect(days).toHaveLength(1)
  expect(admitted(days)).toBe(true)
  expect(daySky.repairs?.(shard)).toBe(false)
  const once = structuredClone(days)
  daySky.apply(shard)
  expect(daysOf(shard)).toEqual(once)
  expect(shard.sections.has('look/keyed-sky')).toBe(true)
})

test('HA6: a toon sky fills the row with a toon dome and its cycle as the rate', (): void => {
  const shard = shardOf({
    'world/days': { rows: { days: [] } },
    'look/toon': { sky: toonSky },
  })
  daySky.apply(shard)
  const [row] = daysOf(shard) as {
    rate: number
    times: Record<string, number>
    sky: { dome: unknown; keys: { look: unknown }[] }
  }[]
  expect(row?.rate).toBe(0.5)
  expect(row?.sky.dome).toEqual({ kind: 'toon' })
  expect(row?.sky.keys[0]?.look).toMatchObject({
    dome: {
      zenith: [0.1, 0.3, 0.8],
      horizon: [0.7, 0.8, 0.9],
      below: [0.2, 0.2, 0.3],
      glow: [1, 0.8, 0.6],
    },
    clouds: { lit: [1, 1, 1], shade: [0.5, 0.5, 0.6] },
  })
  expect(admitted(daysOf(shard))).toBe(true)
})

test('HA6: a painted clock becomes the row as it is, its sun turn within a half turn', (): void => {
  const clock = {
    units: 'hour',
    start: 17.5,
    schedule: [{ phase: 'day', from: 0, to: 24, minutes: 1440 }],
    sun: { maxElevation: 20, azimuthOffset: 300 },
    fixed: { midday: 12, golden: 17.5, sunset: 18.5, night: 0 },
    presets: { dawn: 6, noon: 12, dusk: 17.5, night: 0 },
  }
  const shard = shardOf({
    'world/days': { rows: { days: [] } },
    'look/painted': { look: { clock } },
  })
  daySky.apply(shard)
  expect(daysOf(shard)).toEqual([
    { ...clock, id: 'day', sun: { maxElevation: 20, azimuthOffset: -60 } },
  ])
  expect(admitted(daysOf(shard))).toBe(true)
  // A held painted clock stands: the row is fixed (0.110).
  const held = shardOf({
    'world/days': { rows: { days: [] } },
    'look/painted': { look: { clock, hold: true } },
  })
  daySky.apply(held)
  expect(daysOf(held)).toEqual([
    {
      ...clock,
      id: 'day',
      sun: { maxElevation: 20, azimuthOffset: -60 },
      mode: 'fixed',
    },
  ])
  expect(admitted(daysOf(held))).toBe(true)
  // A clock's own mode stays when the look does not hold it.
  const moded = shardOf({
    'world/days': { rows: { days: [] } },
    'look/painted': { look: { clock: { ...clock, mode: 'fixed' } } },
  })
  daySky.apply(moded)
  expect(daysOf(moded)).toEqual([
    {
      ...clock,
      id: 'day',
      sun: { maxElevation: 20, azimuthOffset: -60 },
      mode: 'fixed',
    },
  ])
})

test('HA6: a keyed key shows its photo, and a packed photo keeps its texels and horizon', (): void => {
  const shard = shardOf(fixture.before.sections)
  daySky.apply(shard)
  const [row] = daysOf(shard) as {
    rate: number
    times: Record<string, number>
    sky: { dome: { photos: unknown[] }; keys: { photo?: string }[] }
  }[]
  expect(
    row?.sky.keys.map(
      (key: { photo?: string }): string | undefined => key.photo,
    ),
  ).toEqual(['day', 'night'])
  expect(row?.sky.dome.photos[0]).toMatchObject({
    file: 'look/sky/day.bin',
    width: 1024,
    height: 512,
    horizon: [0.4, 0.5, 0.6],
    gain: '/assets/sample/sample_day.gain.png',
  })
  expect(row?.rate).toBe(1)
  // The `?tod=` names come along as named times.
  expect(row?.times).toEqual({ sunrise: 0.01, noon: 0.42 })
})

test('HA6: a file that already has a day row, or no look clock, is left alone', (): void => {
  const declared = {
    id: 'own',
    units: 'hour',
    start: 9,
    schedule: [{ phase: 'day', from: 0, to: 24, minutes: 10 }],
    sun: { maxElevation: 60, azimuthOffset: 0 },
    fixed: { midday: 12, golden: 17, sunset: 19, night: 23 },
    presets: { dawn: 6, noon: 12, dusk: 19, night: 23 },
    mode: 'fixed',
  }
  const kept = shardOf({
    ...fixture.before.sections,
    'world/days': { rows: { days: [declared] } },
  })
  expect(daySky.repairs?.(kept)).toBe(false)
  daySky.apply(kept)
  expect(daysOf(kept)).toEqual([declared])
  expect(admitted([declared])).toBe(true)
  const plain = shardOf({ 'world/days': { rows: { days: [] } } })
  daySky.apply(plain)
  expect(daysOf(plain)).toEqual([])
})

test('HA6: the three look clocks are deprecated, mended by the step', (): void => {
  const sections = new Map<string, unknown>([
    ['look/keyed-sky', {}],
    ['look/toon', { sky: toonSky }],
    ['look/painted', { look: { clock: {} } }],
  ])
  // HA7 (lane ha7-5): the toon section itself is deprecated too, mended by ha7-toon
  const used = deprecationsUsed({ index: {}, sections }).filter(
    (row: { id: string }): boolean => row.id !== 'look.toon-section',
  )
  expect(used.map((row: { id: string }): string => row.id)).toEqual([
    'look.keyed-sky',
    'look.toon-day',
    'look.painted-clock',
  ])
  expect(
    used.every(
      (row: { migration: string | undefined }): boolean =>
        row.migration === 'ha6-day-sky',
    ),
  ).toBe(true)
})

test('HA6: the generic day row refuses a sky it cannot draw', (): void => {
  const base = {
    id: 'own',
    units: 'hour',
    start: 9,
    schedule: [{ phase: 'day', from: 0, to: 24, minutes: 10 }],
    sun: { maxElevation: 60, azimuthOffset: 0 },
    fixed: { midday: 12, golden: 17, sunset: 19, night: 23 },
    presets: { dawn: 6, noon: 12, dusk: 19, night: 23 },
  }
  const look = { sun: { colour: 16_777_215, intensity: 2 } }
  expect(
    admitted([
      {
        ...base,
        mode: 'scripted',
        rate: 0,
        ease: 4,
        night: ['dusk', 'night'],
        sky: {
          dome: { kind: 'gradient' },
          keys: [
            { at: 0, look },
            { at: 12, look },
          ],
          named: [
            {
              id: 'storm',
              from: 'weather',
              look: { fog: { colour: 0, distance: 80 } },
              ease: 8,
              weight: 0.8,
            },
          ],
          exposure: { kind: 'metered', min: -2, max: 2, speed: 1 },
          objects: [
            {
              id: 'cumulus',
              kind: 'mesh',
              model: 'cloud.a',
              count: 12,
              azimuth: [0, 360],
              elevation: [10, 40],
              size: [200, 600],
              drift: 0.5,
              lit: true,
              phases: ['day'],
            },
          ],
          cloudShadow: { strength: 0.4, scale: 300, speed: 4 },
          textures: ['clouds'],
        },
      },
    ]),
  ).toBe(true)
  const refused = [
    { ...base, mode: 'stopped' },
    { ...base, units: 'phase' },
    { ...base, units: 'phase', start: 0.5, dayFraction: 1 },
    { ...base, units: 'phase', start: 1 },
    {
      ...base,
      sky: {
        dome: {
          kind: 'photo',
          photos: [
            { id: 'noon', file: 'a.jpg', sunAzimuth: 0, sunElevation: 40 },
          ],
        },
        keys: [{ at: 0, look, photo: 'dusk' }],
      },
    },
    {
      ...base,
      sky: {
        dome: {
          kind: 'photo',
          photos: [
            { id: 'noon', file: 'a.jpg', sunAzimuth: 0, sunElevation: 40 },
          ],
        },
        keys: [{ at: 0, look }],
      },
    },
    {
      ...base,
      sky: {
        dome: { kind: 'gradient' },
        keys: [{ at: 0, look, photo: 'noon' }],
      },
    },
    { ...base, night: [] },
    { ...base, sky: { dome: { kind: 'gradient' }, keys: [] } },
    {
      ...base,
      sky: {
        dome: { kind: 'gradient' },
        keys: [
          { at: 12, look },
          { at: 6, look },
        ],
      },
    },
    {
      ...base,
      sky: {
        dome: { kind: 'gradient' },
        keys: [{ at: 0, look }],
        exposure: { kind: 'metered', min: 2, max: -2, speed: 1 },
      },
    },
    {
      ...base,
      sky: { dome: { kind: 'photo', photos: [] }, keys: [{ at: 0, look }] },
    },
    {
      ...base,
      sky: {
        dome: { kind: 'gradient' },
        keys: [{ at: 0, look: { sun: { colour: 16_777_216, intensity: 1 } } }],
      },
    },
  ]
  for (const row of refused) {
    expect(admitted([row])).toBe(false)
  }
})
