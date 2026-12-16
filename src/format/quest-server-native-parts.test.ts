import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { QuestTableServerSchema } from './quest-runtime-parts.ts'

type Json = Readonly<Record<string, unknown>>

// HOST-AUDIT HA19 (lane dw-quests-2, 0.118): the rest of a server quest's files on the quest table's `servers` row, so
// a zone whose quest counts its kills and stands its own spots and props ships no `server/quest` section either
const FRAME: Json = {
  step: 'isle.quest',
  cable: 'isle.cable',
  eye: 0,
  counts: 'declared',
  phases: ['props', 'transitions', 'reward'],
  saved: {
    names: {},
    snapshot: ['key', 'pack', 'zipline', 'counts'],
    restore: ['zipline', 'pack', 'key', 'counts'],
    optional: [],
  },
  transitions: {
    ids: ['gate'],
    rowLimit: 4,
    flagLimit: 4,
    touch: 'graph',
    pickup: 'walk-in',
  },
  reward: {
    director: 'isle.finale',
    channels: 'isle.channels',
    field: 'done',
    complete: 'complete',
    seen: 'seen',
  },
}
const KILLS: Json = {
  step: 'isle.kills',
  prefix: 'isle.',
  runner: {
    version: 1,
    guards: [],
    steps: [
      {
        id: 'first',
        kind: 'kill',
        target: 'raider',
        effects: [{ kind: 'flag', flag: 'dead:raider' }],
      },
    ],
  },
}
const SPOTS: Json = { version: 1, rows: [{ id: 'gate', at: [1, 0, 2] }] }
const PROPS: Json = { barrels: [{ id: 'b', at: [0, 0, 0] }] }
const NATIVE: Json = {
  frame: FRAME,
  spots: SPOTS,
  props: PROPS,
  kills: KILLS,
  nativeFeats: true,
  restoring: true,
}
const admits = (row: Json): boolean =>
  safeParse(QuestTableServerSchema, { id: 'isle', ...row }).success

test('dw-quests-2: a server row carries its spots, props, kill steps and switches', (): void => {
  expect(admits(NATIVE)).toBe(true)
  expect(admits({ frame: FRAME, kills: KILLS })).toBe(true)
})

test('dw-quests-2: each needs the frame, and the kill steps are kill rows', (): void => {
  for (const part of ['spots', 'props', 'kills', 'nativeFeats', 'restoring']) {
    const { frame: _frame, ...rest } = NATIVE
    expect(admits({ [part]: rest[part] }), part).toBe(false)
  }
  expect(admits({ frame: FRAME, kills: { ...KILLS, runner: {} } })).toBe(false)
  expect(admits({ frame: FRAME, nativeFeats: false })).toBe(false)
  expect(admits({ frame: FRAME, spots: { at: Number.NaN } })).toBe(false)
})
