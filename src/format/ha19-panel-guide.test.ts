// HOST-AUDIT HA19: a boss panel may carry no card lines, no captions, no intro hold and its fight's two moments; a
// page's place guide is a quest table row (a chapter with no wake row waits on engine main reading it loosely).
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { QuestDataSchema } from './quests.ts'
import { AdventureContentSchema } from './questStory.ts'
import { UiSchema } from './ui.ts'

const PANEL = {
  kind: 'bossPanel',
  id: 'captain.bar',
  encounter: 'boss.captain',
  name: 'The Drowned Captain',
  title: 'Of the Sealed Ring',
  retry: 'Again',
}

test('HA19: a boss panel may say no card lines, no captions, no intro hold, and its moments', (): void => {
  expect(safeParse(UiSchema, [PANEL]).success).toBe(true)
  const quiet = {
    ...PANEL,
    title: '',
    retry: '',
    captions: false,
    lock: false,
    on: {
      summoned: { toast: 'The pool boils', combat: 1 },
      won: { toast: 'He sinks', sting: 'chunk' },
    },
  }
  expect(safeParse(UiSchema, [quiet]).success).toBe(true)
  expect(safeParse(UiSchema, [{ ...quiet, name: '' }]).success).toBe(false)
  expect(safeParse(UiSchema, [{ ...quiet, on: { won: {} } }]).success).toBe(
    false,
  )
  expect(
    safeParse(UiSchema, [{ ...quiet, on: { won: { combat: 2 } } }]).success,
  ).toBe(false)
  expect(
    safeParse(UiSchema, [{ ...quiet, on: { won: { sting: 'fanfare' } } }])
      .success,
  ).toBe(false)
  expect(
    safeParse(UiSchema, [{ ...quiet, on: { lost: { toast: 'x' } } }]).success,
  ).toBe(false)
})

const PIER: unknown = JSON.parse(
  '{"id":"pier","label":"THE PIER","completeLabel":"The Pier","at":{"poi":"world","x":0,"z":-215},"r":40}',
)
const CONTENT = {
  places: [PIER],
  guide: { wander: 50, idle: 10, idleSpeed: 0.4, cooldown: 90, retry: 8 },
  glassCount: 15,
  shardFlags: [],
}

test('HA19: discovery may name no guide', (): void => {
  expect(safeParse(AdventureContentSchema, CONTENT).success).toBe(true)
  const { guide: _guide, ...bare } = CONTENT
  expect(safeParse(AdventureContentSchema, bare).success).toBe(true)
})

const TABLE = {
  achievements: [],
  dialogue: [],
  flags: [],
  quests: [],
  triggers: [],
}
const GULLS = {
  id: 'gulls',
  wander: 50,
  idle: 10,
  idleSpeed: 0.4,
  cooldown: 90,
  retry: 8,
  below: 300,
}

function admits(table: object): boolean {
  return safeParse(QuestDataSchema, table).success
}

test('HA19: a place guide is a quest table row', (): void => {
  expect(admits(TABLE)).toBe(true)
  expect(admits({ ...TABLE, placeGuides: [GULLS] })).toBe(true)
  const { below: _below, ...anyHeight } = GULLS
  expect(admits({ ...TABLE, placeGuides: [anyHeight] })).toBe(true)
  expect(admits({ ...TABLE, placeGuides: [{ ...GULLS, idle: -1 }] })).toBe(
    false,
  )
  expect(admits({ ...TABLE, placeGuides: [{ ...GULLS, view: 'x' }] })).toBe(
    false,
  )
  expect(admits({ ...TABLE, placeGuides: [GULLS, GULLS] })).toBe(false)
})
