// oxlint-disable eslint/id-length, typescript/no-unsafe-type-assertion -- x and z are the world axes a stream's points stand on; a whole-file rule reads only its water and flags here
// HOST-AUDIT HA16: a states driver may move itself on quest flags, and a stream's live level may have a driver
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { waterFlagErrors } from './quest-table-rules.ts'
import {
  statesHeading,
  statesSelfMoving,
  WaterDriverSchema,
} from './water-motion.ts'
import { WaterSchema } from './water.ts'

import type { Shardfile } from './shardSchema.ts'
import type { WaterStates } from './water-motion.ts'

const FULL = -3
const LOWERED = -3.68
const EASE = 8
const STATES: WaterStates = {
  kind: 'states',
  states: [
    { id: 'full', level: FULL },
    { id: 'lowered', level: LOWERED, when: { all: ['open:sluice'] } },
    { id: 'dry', level: -5, when: { all: ['open:sluice', 'broken:dam'] } },
  ],
  start: 'full',
  ease: EASE,
  exponent: 2,
}
const MOST = 8

function stream(extra: Readonly<Record<string, unknown>>): unknown {
  return [
    {
      id: 'creek',
      kind: 'stream',
      width: 4,
      points: [
        { x: 0, z: 0, level: -4, under: 'pond' },
        { x: 10, z: 0, level: -4.2, under: 'pond' },
      ],
      levels: { pond: FULL },
      ...extra,
    },
  ]
}

test('a state may name the flags it stands on; an empty condition is refused', (): void => {
  expect(safeParse(WaterDriverSchema, STATES).success).toBe(true)
  const empty = {
    ...STATES,
    states: [STATES.states[0], { id: 'lowered', level: LOWERED, when: {} }],
  }
  expect(safeParse(WaterDriverSchema, empty).success).toBe(false)
  const none = {
    ...STATES,
    states: [
      STATES.states[0],
      { id: 'lowered', level: LOWERED, when: { any: [] } },
    ],
  }
  expect(safeParse(WaterDriverSchema, none).success).toBe(false)
})

test('a self-moving driver heads for the last state whose flags hold, else its start', (): void => {
  const held = (flags: readonly string[]): string =>
    statesHeading(STATES, (flag: string): boolean => flags.includes(flag))
  expect(statesSelfMoving(STATES)).toBe(true)
  expect(held([])).toBe('full')
  expect(held(['open:sluice'])).toBe('lowered')
  expect(held(['open:sluice', 'broken:dam'])).toBe('dry')
  expect(held(['broken:dam'])).toBe('full')
})

test('a driver whose states name no flags is moved by its owner only', (): void => {
  const moved = {
    ...STATES,
    states: STATES.states.map(
      (
        state: Readonly<{ id: string; level: number }>,
      ): { id: string; level: number } => ({
        id: state.id,
        level: state.level,
      }),
    ),
  }
  expect(statesSelfMoving(moved)).toBe(false)
})

test("a state's any and none read as a quest condition's", (): void => {
  const exclusive: WaterStates = {
    ...STATES,
    states: [
      { id: 'full', level: FULL },
      { id: 'lowered', level: LOWERED, when: { any: ['a', 'b'], none: ['c'] } },
    ],
  }
  expect(
    statesHeading(exclusive, (flag: string): boolean => flag === 'b'),
  ).toBe('lowered')
  expect(
    statesHeading(exclusive, (flag: string): boolean => flag !== 'a'),
  ).toBe('full')
})

test('a stream drives its own declared live levels, at most eight', (): void => {
  expect(
    safeParse(WaterSchema, stream({ drivers: { pond: STATES } })).success,
  ).toBe(true)
  expect(
    safeParse(WaterSchema, stream({ drivers: { other: STATES } })).success,
  ).toBe(false)
  const many = Object.fromEntries(
    Array.from(
      { length: MOST + 1 },
      (_: unknown, at: number): [string, WaterStates] => [
        `l${String(at)}`,
        STATES,
      ],
    ),
  )
  const levels = Object.fromEntries(
    Object.keys(many).map((name: string): [string, number] => [name, FULL]),
  )
  expect(
    safeParse(WaterSchema, stream({ levels, drivers: many })).success,
  ).toBe(false)
  const tide = { kind: 'tide', low: -4, high: -3, period: 60, per: 'seconds' }
  expect(
    safeParse(WaterSchema, stream({ drivers: { pond: tide } })).success,
  ).toBe(true)
})

test('a water state stands on declared quest flags', (): void => {
  const shard = (flags: readonly string[]): Shardfile =>
    ({
      quests: { flags },
      water: [
        {
          id: 'pond',
          kind: 'pool',
          level: FULL,
          shape: { kind: 'circle', x: 0, z: 0, radius: 6 },
          driver: STATES,
        },
      ],
    }) as unknown as Shardfile
  expect(waterFlagErrors(shard(['open:sluice', 'broken:dam']))).toEqual([])
  expect(waterFlagErrors(shard(['open:sluice']))).toEqual([
    'water state flag broken:dam is not a declared quest flag',
  ])
  const streams = {
    quests: { flags: [] },
    water: stream({ drivers: { pond: STATES } }),
  } as unknown as Shardfile
  expect(waterFlagErrors(streams)).toHaveLength(2)
})
