import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
/* oxlint-disable max-lines, import/max-dependencies, eslint/id-length, max-params, unicorn/max-nested-calls, max-lines-per-function, max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- HA10 fixtures: made-up JSON, compared whole; the engine oracle keeps its x, z, t, k names */
import { validateEntrywayClearance } from './entryClearance.ts'
import { seaSwell } from './format-migration-water.ts'
import {
  fallRules,
  LAGOON_SWELL,
  shoreDamp,
  statesLevel,
  swellCrest,
  swellDisplace,
  swellHeight,
  swellTerms,
  tideLevel,
  waterDepth,
  WaterFallsSchema,
} from './water-motion.ts'
import { WaterSchema } from './water.ts'
import { WAVES } from './waterWaves.ts'

import type { ShardEntryways } from './entryways.ts'
import type { MigratingShard } from './format-migrations.ts'
import type { ShardWater } from './water.ts'

// HOST-AUDIT HA10 (G4): one water: a swell, a level driver, falls and a depth every reader shares.
const STEP = new URL(
  '../../corpus/format-steps/ha10-sea-swell.json',
  import.meta.url,
)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { sections: Record<string, unknown> }
}

/** The engine's Gerstner sum over `WAVES` (shared/engine/world/waves.ts), as it reads today. */
function engineDisplace(
  x: number,
  z: number,
  t: number,
  damp: number,
): { x: number; y: number; z: number } {
  let dx = 0
  let dy = 0
  let dz = 0
  for (const [wx, wz, amplitude, length, speed, q] of WAVES) {
    const k = (Math.PI * 2) / length
    const qa = (q / (k * amplitude * WAVES.length)) * amplitude
    const ph = k * (wx * x + wz * z - speed * t)
    dx += wx * qa * Math.cos(ph)
    dz += wz * qa * Math.cos(ph)
    dy += amplitude * Math.sin(ph)
  }
  return { x: dx * damp, y: dy * damp, z: dz * damp }
}

test('HA10: the lagoon swell is the engine swell, displacement for displacement', (): void => {
  for (const [x, z, t, damp] of [
    [0, 0, 0, 1],
    [12.5, -40, 3.2, 1],
    [-80, 66, 117, 0.6],
    [5, 5, 40, 0.35],
  ] as const) {
    const ours = swellDisplace(swellTerms(LAGOON_SWELL), { x, z }, { t, damp })
    expect(ours).toEqual(engineDisplace(x, z, t, damp))
  }
  expect(swellCrest(LAGOON_SWELL)).toBeCloseTo(0.42, 12)
  expect(
    Math.abs(
      swellHeight(swellTerms(LAGOON_SWELL), { x: 3, z: 4 }, { t: 9, damp: 1 }),
    ),
  ).toBeLessThanOrEqual(0.42)
  expect(shoreDamp(LAGOON_SWELL, 0)).toBeCloseTo(0.35, 12)
  expect(shoreDamp(LAGOON_SWELL, 5)).toBe(1)
})

test('HA10: a tide and a puzzle move the level; depth is the level over the ground', (): void => {
  const tide = {
    kind: 'tide',
    low: -1,
    high: 1,
    period: 60,
    per: 'seconds',
  } as const
  expect(tideLevel(tide, 0)).toBeCloseTo(-1, 12)
  expect(tideLevel(tide, 30)).toBeCloseTo(1, 12)
  const states = {
    kind: 'states' as const,
    states: [
      { id: 'full', level: 2 },
      { id: 'drained', level: 0 },
    ],
    start: 'full',
    ease: 8,
    exponent: 2,
  }
  expect(
    statesLevel(states, { from: 'full', to: 'drained', progress: 0.5 }),
  ).toBeCloseTo(0.5, 12)
  // Reversed halfway: the same move runs backward, so four seconds back stands at full again.
  expect(
    statesLevel(states, { from: 'full', to: 'drained', progress: 0 }),
  ).toBe(2)
  expect(
    statesLevel(states, { from: 'full', to: 'drained', progress: 2 }),
  ).toBe(0)
  expect(waterDepth(1.2, 0.2)).toBeCloseTo(1, 12)
  expect(waterDepth(0, 0.4)).toBe(0)
  expect(waterDepth(undefined, -3)).toBe(0)
})

test('HA10: bodies admit a swell and a driver, and refuse a broken one', (): void => {
  const pond = {
    id: 'pond',
    kind: 'pool',
    level: 0,
    shape: { kind: 'circle', x: 0, z: 0, radius: 4 },
  }
  const ok = [
    {
      ...pond,
      driver: {
        kind: 'states',
        states: [
          { id: 'full', level: 0 },
          { id: 'low', level: -1 },
        ],
        start: 'full',
        ease: 4,
      },
    },
    {
      id: 'sea',
      kind: 'sea',
      level: 0,
      waves: false,
      swell: {
        waves: [
          {
            direction: [1, 0],
            amplitude: 0.3,
            wavelength: 20,
            speed: 3,
            steepness: 0.5,
          },
        ],
        shoreDepth: 2,
      },
      driver: {
        kind: 'tide',
        low: -0.5,
        high: 0.5,
        period: 2,
        per: 'days',
        phase: 0.25,
      },
    },
  ]
  expect(safeParse(WaterSchema, ok).success).toBe(true)
  const refused = [
    {
      ...pond,
      driver: { kind: 'tide', low: 1, high: -1, period: 60, per: 'seconds' },
    },
    {
      ...pond,
      driver: {
        kind: 'states',
        states: [
          { id: 'full', level: 0 },
          { id: 'low', level: -1 },
        ],
        start: 'empty',
        ease: 4,
      },
    },
    {
      ...pond,
      driver: {
        kind: 'states',
        states: [
          { id: 'full', level: 0 },
          { id: 'full', level: -1 },
        ],
        start: 'full',
        ease: 4,
      },
    },
    { ...pond, swell: { waves: [] } },
    {
      ...pond,
      swell: {
        waves: [
          {
            direction: [0.5, 0],
            amplitude: 0.3,
            wavelength: 20,
            speed: 3,
            steepness: 0.5,
          },
        ],
      },
    },
  ]
  for (const row of refused) {
    expect(safeParse(WaterSchema, [row]).success).toBe(false)
  }
})

test('HA10: a fall drops to its foot and feeds a declared body', (): void => {
  const fall = {
    id: 'spout',
    kind: 'fall',
    from: [0, 8, 0],
    to: [0, 0, 1],
    width: 2,
    speed: 3,
    feeds: 'pond',
  }
  expect(safeParse(WaterFallsSchema, [fall]).success).toBe(true)
  expect(
    safeParse(WaterFallsSchema, [{ ...fall, to: [0, 9, 1] }]).success,
  ).toBe(false)
  expect(safeParse(WaterFallsSchema, [fall, fall]).success).toBe(false)
  expect(fallRules([fall as never], [{ id: 'pond' }])).toEqual([])
  expect(fallRules([fall as never], [{ id: 'pond' }, { id: 'spout' }])).toEqual(
    ['fall spout shares its id with a water body'],
  )
  expect(fallRules([fall as never], [{ id: 'sea' }])).toEqual([
    'fall spout feeds pond, which world/water does not declare',
  ])
})

test('HA10: a sea that says waves gains the lagoon swell once, and the flag is deprecated', (): void => {
  const shard: MigratingShard = {
    index: {},
    sections: new Map(Object.entries(structuredClone(fixture.before.sections))),
    mounts: new Map(),
  }
  expect(seaSwell.repairs?.(shard)).toBe(true)
  seaSwell.apply(shard)
  expect(seaSwell.repairs?.(shard)).toBe(false)
  const rows = (shard.sections.get('world/water') as { water: unknown[] }).water
  expect(safeParse(WaterSchema, rows).success).toBe(true)
  expect(rows[1]).toMatchObject({ waves: true, swell: LAGOON_SWELL })
  expect(rows[0]).not.toHaveProperty('swell')
  const used = deprecationsUsed({ index: {}, sections: shard.sections })
  expect(used.map((row: { id: string }): string => row.id)).toContain(
    'water.sea-waves',
  )
})

const EDGES = {
  north: [0, 0, 250],
  south: [0, 0, -250],
  east: [250, 0, 0],
  west: [-250, 0, 0],
} as const

/** A creek across the north entry, its points below the road, flooded to `rest`. */
function creek(rest: number): ShardWater {
  return [
    {
      id: 'creek',
      kind: 'stream',
      width: 10,
      levels: { flood: rest },
      points: [
        { x: -40, z: 245, level: -1, under: 'flood' },
        { x: 40, z: 245, level: -1, under: 'flood' },
      ],
    },
  ]
}

/** Clearance of the four ground entries against a creek flooded to `rest` (or the given water). */
function clear(rest: number, water: ShardWater = creek(rest)): void {
  const entryways = (['north', 'east', 'south', 'west'] as const).map(
    (edge: 'north' | 'east' | 'south' | 'west'): ShardEntryways[number] => ({
      edge,
      at: [...EDGES[edge]] as [number, number, number],
      kind: 'ground' as const,
      width: 8 as const,
    }),
  )
  validateEntrywayClearance(
    // oxlint-disable-next-line unicorn/no-null -- the clearance reads `props: null` for a shard without props
    { entryways, props: null, water },
    new Map(),
  )
}

test('HA10: a stream its live level floods above road height is wet at a ground entry', (): void => {
  expect((): void => {
    clear(-2)
  }).not.toThrow()
  expect((): void => {
    clear(2)
  }).toThrow('must be dry')
  // A point under a level the stream does not declare (an inherited name too) is refused.
  const inherited = creek(0)
  for (const row of inherited) {
    if (row.kind === 'stream') {
      row.levels = {}
      for (const point of row.points) {
        point.under = 'constructor'
      }
    }
  }
  expect(safeParse(WaterSchema, creek(0)).success).toBe(true)
  expect(safeParse(WaterSchema, inherited).success).toBe(false)
})

/** The creek with its flood level driven: low at -2, `high` while `opened` holds. */
function driven(high: number): ShardWater {
  const water = creek(-2)
  for (const row of water) {
    if (row.kind === 'stream') {
      row.drivers = {
        flood: {
          kind: 'states',
          states: [
            { id: 'low', level: -2 },
            { id: 'high', level: high, when: { all: ['opened'] } },
          ],
          start: 'low',
          ease: 4,
        },
      }
    }
  }
  return water
}

test("HA16: a stream's driven live level floods a ground entry as high as its driver lifts it", (): void => {
  expect(safeParse(WaterSchema, driven(2)).success).toBe(true)
  expect((): void => {
    clear(-2, driven(-1))
  }).not.toThrow()
  expect((): void => {
    clear(-2, driven(2))
  }).toThrow('must be dry')
})
