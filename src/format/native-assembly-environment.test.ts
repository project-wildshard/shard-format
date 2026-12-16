// HOST-AUDIT HA17 (lane ha17-5, 0.118): a native riding world names its environment brain, the program row that stands
// in the `riding.environment` host's place. A plan without one reads as before.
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
const rows = { file: 'server/field.json' }

test('a plan names its environment brain by any read', (): void => {
  for (const environment of [
    { value: { id: 'pasture' } },
    { file: 'server/groups.json', path: ['program'] },
  ]) {
    expect(safeParse(NativeAssemblySchema, plan({ environment })).success).toBe(
      true,
    )
  }
})

test('a plan without an environment brain is admitted as before', (): void => {
  expect(
    safeParse(NativeAssemblySchema, plan({ field: { rows, pond: 'pond.bin' } }))
      .success,
  ).toBe(true)
})

test('an environment that is no read is refused', (): void => {
  expect(
    safeParse(NativeAssemblySchema, plan({ environment: 'pasture' })).success,
  ).toBe(false)
})

test('the server/world section carries the environment brain', (): void => {
  const world = {
    version: 1,
    level: { speed: 1 },
    terrain: { kind: 'flat' },
    navigation: 'shard',
    entries: {},
  }
  expect(
    safeParse(ServerWorldSchema, {
      ...world,
      environment: { value: { id: 'pasture' } },
    }).success,
  ).toBe(true)
  expect(
    safeParse(ServerWorldSchema, { ...world, environment: 'pasture' }).success,
  ).toBe(false)
})

test("HOST-AUDIT HA17 (lane ha17-5): riding.environment is no host; the environment is the plan's brain", (): void => {
  expect((): unknown =>
    parseNativeAssembly({
      ...plan({}),
      features: [
        {
          host: 'riding.environment',
          wind: Object.fromEntries([
            ['x', -0.8],
            ['z', 0.6],
            ['strength', 0.5],
          ]),
          flatten: 0.85,
        },
      ],
    }),
  ).toThrow(/riding\.environment/u)
})
