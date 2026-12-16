import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeQuestFrameSchema } from './nativeQuestComposition.ts'
import { QuestTableServerSchema } from './quest-runtime-parts.ts'

type Json = Readonly<Record<string, unknown>>

// HOST-AUDIT HA19 (lane quest-wasm-3, 0.118): the composition's frame and the quest secret on the quest table's
// `servers` row, so no zone ships a composition rows file or reads its secret from the page's views
const FRAME: Json = {
  step: 'hollow.quest',
  cable: 'hollow.cable',
  eye: 1.6,
  counts: 'all',
  phases: ['commands', 'reading', 'cable', 'transitions', 'chapter', 'lead'],
  saved: {
    names: { quest: 'hollow.quest' },
    snapshot: ['lead', 'clock'],
    restore: ['clock', 'lead'],
    optional: [],
  },
  transitions: {
    ids: ['touch-1'],
    rowLimit: 2,
    flagLimit: 16,
    touch: 'direct',
    pickup: 'walk-in',
  },
  effects: { pack: 'pack' },
  pickup: { flag: 'found' },
  boss: { id: 'king' },
}
const SECRET: Json = {
  story: 'page',
  signal: 'secret',
  at: [1, 2, 3],
  floorY: 0.5,
}
const admits = (row: Json): boolean =>
  safeParse(QuestTableServerSchema, { id: 'hollow', ...row }).success

test('quest-wasm-3: a server row carries the composition frame and the secret', (): void => {
  expect(admits({ frame: FRAME })).toBe(true)
  expect(admits({ secret: SECRET })).toBe(true)
  expect(admits({ frame: FRAME, secret: SECRET, director: true })).toBe(true)
})

test('quest-wasm-3: the frame holds no owner row, the secret its place', (): void => {
  expect(safeParse(NativeQuestFrameSchema, FRAME).success).toBe(true)
  for (const part of ['reading', 'board', 'trade', 'lead', 'chapter']) {
    expect(admits({ frame: { ...FRAME, [part]: {} } }), part).toBe(false)
  }
  const { step: _step, ...noStep } = FRAME
  expect(admits({ frame: noStep })).toBe(false)
  expect(admits({ secret: { ...SECRET, at: [1, 2] } })).toBe(false)
  const { story: _story, ...noStory } = SECRET
  expect(admits({ secret: noStory })).toBe(false)
  expect(admits({ secret: { ...SECRET, program: {} } })).toBe(false)
})
