import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { QuestTableServerSchema } from './quest-runtime-parts.ts'
import { QuestDataSchema } from './quests.ts'

type Json = Readonly<Record<string, unknown>>

// HOST-AUDIT HA19 (lane quest-wasm-2, 0.118): the server owners' rows (a reading's pace, the board's finish, the
// trader's counter, the lead's follow, the page's director run on the server) on one quest table row, so no zone
// ships them in a composition rows file
const SERVER: Json = {
  id: 'hollow',
  reading: { primary: 'keeper', delay: 0.4 },
  board: { finish: 'cloak', claims: 3, ids: ['cloak', 'hood'] },
  trade: { pack: 'pack', finish: 'cloak', speaker: 'trader' },
  lead: { step: 'follow-stag', target: 'stag' },
  director: true,
}
const admits = (row: Json): boolean =>
  safeParse(QuestTableServerSchema, row).success

test('a server row carries the owners its zone has, each optional', (): void => {
  expect(admits(SERVER)).toBe(true)
  expect(admits({ id: 'hollow' })).toBe(true)
  expect(admits({ id: 'hollow', reading: SERVER['reading'] })).toBe(true)
})

test('a server row refuses an owner without what it needs, or a finish it does not list', (): void => {
  const { board: _board, ...noBoard } = SERVER
  expect(admits(noBoard)).toBe(false)
  expect(
    admits({ ...SERVER, board: { finish: 'cape', claims: 3, ids: ['cloak'] } }),
  ).toBe(false)
  expect(
    admits({
      ...SERVER,
      board: { finish: 'cloak', claims: 3, ids: ['cloak', 'cloak'] },
    }),
  ).toBe(false)
  expect(admits({ ...SERVER, reading: { primary: 'keeper', delay: -1 } })).toBe(
    false,
  )
  expect(admits({ ...SERVER, lead: { step: 'follow-stag' } })).toBe(false)
  expect(admits({ ...SERVER, chapter: {} })).toBe(false)
  expect(admits({ ...SERVER, director: false })).toBe(false)
})

const table = (servers: readonly unknown[]): boolean =>
  safeParse(QuestDataSchema, {
    flags: [],
    dialogue: [],
    triggers: [],
    quests: [],
    servers,
  }).success
test('the quest table admits one server row', (): void => {
  expect(table([{ id: 'hollow', reading: SERVER['reading'] }])).toBe(true)
  expect(table([{ id: 'a' }, { id: 'b' }])).toBe(false)
  expect(table([{ id: 'a', spin: 1 }])).toBe(false)
})
