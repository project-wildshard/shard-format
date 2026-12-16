// HOST-AUDIT HA21 (lane ha21, 0.118): a shard's saved records as a generic plan row. `state.adventure` named its policy by
// a fixed file (`quests/persistence.json`); `state.records` carries the same policy in the row. The records live in the
// shard's own `state/state` fields (each record's `key`), so the saved data does not move.
import { expect, test } from 'vitest'

import { parseClientPlan } from './clientPlan.ts'
import { clientFeatureSide } from './feature-sides.ts'

const nothing: unknown = JSON.parse('null')

const records = {
  bosses: { key: 'orchard.bosses', flagPrefix: 'dead:' },
  elites: { key: 'orchard.elites' },
  nonnegative: true,
  legacyNamespace: 'content',
  refuseWrites: true,
  bond: { key: 'orchard.bond', flags: [{ flag: 'tamed:pony' }] },
  counters: {
    key: 'orchard.counts',
    prefix: 'feat.',
    separator: '.',
    maximum: 25,
    feats: [{ id: 'first', count: 1, event: 'picked', fact: nothing }],
  },
}
const row = { kind: 'state.records', id: 'progress', progress: true, records }

test('a records row reads as written; its id and progress are optional', (): void => {
  expect(parseClientPlan({ version: 1, features: [row] }).features).toEqual([
    row,
  ])
  const plain = { kind: 'state.records', records }
  expect(parseClientPlan({ version: 1, features: [plain] }).features).toEqual([
    plain,
  ])
})

test('a records row refuses a file, an unknown record and a bad policy', (): void => {
  for (const input of [
    { ...row, file: 'quests/persistence.json' },
    { ...row, records: { ...records, quests: { key: 'orchard.quests' } } },
    { ...row, records: { ...records, bosses: { key: '' } } },
    { ...row, progress: false },
  ]) {
    expect((): unknown =>
      parseClientPlan({ version: 1, features: [input] }),
    ).toThrow()
  }
})

test('a records row is the saves host on both sides; state.adventure is deleted', (): void => {
  expect(clientFeatureSide('state.records')).toEqual({
    server: 'saves',
    side: 'both',
  })
  expect((): unknown =>
    parseClientPlan({
      version: 1,
      features: [{ kind: 'state.adventure', file: 'quests/persistence.json' }],
    }),
  ).toThrow()
})
