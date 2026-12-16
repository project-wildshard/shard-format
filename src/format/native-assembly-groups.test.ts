// HOST-AUDIT HA17 (lane ha17-6, 0.118): a native riding world names its group runner, the read of its native group rows
// that stands in the `riding.groups` host's place. A plan without one reads as before.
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

test('a plan names its group runner by any read', (): void => {
  for (const groups of [
    { file: 'server/groups.json' },
    { value: { id: 'nalati.groups' } },
  ]) {
    expect(safeParse(NativeAssemblySchema, plan({ groups })).success).toBe(true)
  }
})

test('a plan without a group runner is admitted as before, and a runner that is no read is refused', (): void => {
  expect(safeParse(NativeAssemblySchema, plan({})).success).toBe(true)
  expect(
    safeParse(NativeAssemblySchema, plan({ groups: 'server/groups.json' }))
      .success,
  ).toBe(false)
})

test('the server/world section carries the group runner', (): void => {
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
      groups: { file: 'server/groups.json' },
    }).success,
  ).toBe(true)
  expect(
    safeParse(ServerWorldSchema, { ...world, groups: 'server/groups.json' })
      .success,
  ).toBe(false)
})

test("HOST-AUDIT HA17 (lane ha17-6): riding.groups is no host; the groups are the plan's runner", (): void => {
  expect((): unknown =>
    parseNativeAssembly({
      ...plan({}),
      features: [
        { host: 'riding.groups', rows: { file: 'server/groups.json' } },
      ],
    }),
  ).toThrow(/riding\.groups/u)
})
