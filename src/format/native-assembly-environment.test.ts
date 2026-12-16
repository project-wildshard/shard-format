// HOST-AUDIT HA17 (lane ha17-5, 0.118): a native riding world's field names its environment brain, the program row
// that stands in the `riding.environment` host's place. A field without one reads as before.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeAssemblySchema } from './nativeAssembly.ts'

const plan = (field: object): object => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  field,
  features: [{ host: 'riding.roster' }],
})
const rows = { file: 'server/field.json' }

test('a field names its environment brain by any read', (): void => {
  for (const environment of [
    { value: { id: 'pasture' } },
    { file: 'server/groups.json', path: ['program'] },
  ]) {
    expect(
      safeParse(
        NativeAssemblySchema,
        plan({ rows, pond: 'pond.bin', environment }),
      ).success,
    ).toBe(true)
  }
})

test('a field without an environment brain is admitted as before', (): void => {
  expect(
    safeParse(NativeAssemblySchema, plan({ rows, pond: 'pond.bin' })).success,
  ).toBe(true)
})

test('an environment that is no read is refused', (): void => {
  expect(
    safeParse(
      NativeAssemblySchema,
      plan({ rows, pond: 'pond.bin', environment: 'pasture' }),
    ).success,
  ).toBe(false)
})
