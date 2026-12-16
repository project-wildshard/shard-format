// HOST-AUDIT HA17 (lane ha17-8, 0.118): a native riding world names its hunt, the read of its population config that
// the `riding.hunt` host held and the program row whose module answers the bodies' trample (`huntTrample`). It stands
// in the host's place. A plan without one reads as before.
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
const hunt = {
  config: { file: 'server/population.json' },
  trample: { value: { id: 'nalati.pasture-wind' } },
}

test('a plan names its hunt: the config and the trample brain, by any read', (): void => {
  expect(safeParse(NativeAssemblySchema, plan({ hunt })).success).toBe(true)
  expect(
    safeParse(
      NativeAssemblySchema,
      plan({ hunt: { ...hunt, config: { value: {} } } }),
    ).success,
  ).toBe(true)
})

test('a plan without a hunt is admitted as before; a hunt short a read or with more is refused', (): void => {
  expect(safeParse(NativeAssemblySchema, plan({})).success).toBe(true)
  for (const bad of [
    { config: hunt.config },
    { trample: hunt.trample },
    { ...hunt, extra: { file: 'x.json' } },
    'server/population.json',
  ]) {
    expect(safeParse(NativeAssemblySchema, plan({ hunt: bad })).success).toBe(
      false,
    )
  }
})

test('server/world carries the hunt', (): void => {
  const world = {
    version: 1,
    level: { speed: 1 },
    terrain: { kind: 'flat' },
    navigation: 'shard',
    entries: {},
  }
  expect(safeParse(ServerWorldSchema, { ...world, hunt }).success).toBe(true)
  expect(
    safeParse(ServerWorldSchema, { ...world, hunt: 'pasture' }).success,
  ).toBe(false)
})

test("HOST-AUDIT HA17 (lane ha17-8): riding.hunt is no host; the hunt is the plan's", (): void => {
  expect((): unknown =>
    parseNativeAssembly({
      ...plan({}),
      features: [{ host: 'riding.hunt', config: hunt.config }],
    }),
  ).toThrow(/riding\.hunt/u)
})
