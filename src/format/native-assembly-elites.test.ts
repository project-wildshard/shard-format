// HOST-AUDIT HA17 (lane ha17-9, 0.119): a native riding world names its elite roster at the plan's top, the reads and
// settings the `riding.elites` host row held (the roster rows, the strikes, the condition words, the projected index).
// It stands in the host's place, and the roster's readiness (the `riding.elites-ready` row, which read nothing) stands
// with it. A plan without one reads as before.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeAssemblySchema, parseNativeAssembly } from './nativeAssembly.ts'
import { ServerWorldSchema } from './server-world.ts'

const plan = (extra: object): object => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  ...extra,
  features: [{ host: 'riding.roster' }],
})
const elites = {
  rows: { file: 'server/elites.json' },
  strikes: { file: 'server/elite-strikes.json' },
  conditions: {
    rules: { always: { rule: 0, phase: false, storm: false } },
    phases: { day: 0 },
    storm: { calm: 0, storm: 1 },
  },
  projected: 2,
}

test('a plan names its elites: the rows, strikes, conditions and projected index', (): void => {
  expect(safeParse(NativeAssemblySchema, plan({ elites })).success).toBe(true)
  expect(
    safeParse(
      NativeAssemblySchema,
      plan({ elites: { ...elites, rows: { value: {} } } }),
    ).success,
  ).toBe(true)
})

test('a plan without elites is admitted as before; elites short a field or with more are refused', (): void => {
  expect(safeParse(NativeAssemblySchema, plan({})).success).toBe(true)
  const { rows: _rows, ...noRows } = elites
  const { conditions: _conditions, ...noConditions } = elites
  for (const bad of [
    noRows,
    noConditions,
    { ...elites, projected: 'two' },
    { ...elites, ready: true },
    'server/elites.json',
  ]) {
    expect(safeParse(NativeAssemblySchema, plan({ elites: bad })).success).toBe(
      false,
    )
  }
})

test('server/world carries the elites', (): void => {
  const world = {
    version: 1,
    level: { speed: 1 },
    terrain: { kind: 'flat' },
    navigation: 'shard',
    entries: {},
  }
  expect(safeParse(ServerWorldSchema, { ...world, elites }).success).toBe(true)
  expect(
    safeParse(ServerWorldSchema, { ...world, elites: 'roster' }).success,
  ).toBe(false)
})

/** The plan with `row` as its one feature. */
const rows = (row: object): object => ({ ...plan({}), features: [row] })

test('HOST-AUDIT HA17 D (lane ha17-9): riding.elites and riding.elites-ready are no hosts; the plan names its elites', (): void => {
  expect((): unknown =>
    parseNativeAssembly(rows({ host: 'riding.elites', ...elites })),
  ).toThrow()
  expect((): unknown =>
    parseNativeAssembly(rows({ host: 'riding.elites-ready' })),
  ).toThrow()
})
