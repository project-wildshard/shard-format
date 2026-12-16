// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion -- a test: fixtures and copies, the rules read raw rows
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientPlanSchema } from './clientPlan.ts'
import { QuestDataSchema } from './quests.ts'

type Json = Record<string, unknown>

// HOST-AUDIT HA19 (lane ha19, 0.117): a quest composition's spawns and contract board as quest table rows
const SPAWN: Json = {
  id: 'night',
  quest: 'wardens-hollow',
  script: 'pine.night',
  channel: 1,
  limit: { phone: 3, desktop: 4 },
  complete: [
    {
      flag: 'errand:done',
      effects: [
        { kind: 'flag', flag: 'errand:done' },
        { kind: 'toast', text: 'The wheel turns' },
        { kind: 'sting', name: 'chunk' },
      ],
    },
  ],
  cues: [
    { id: 1, sound: 'thrall_call' },
    { id: 2, sound: 'thrall_groan' },
    { id: 4 },
  ],
}
const target = { kind: 'species', target: 'deer' }
const CONTRACTS: Json = {
  id: 'lodge',
  store: 'lodge',
  slots: 3,
  attempts: 8,
  initial: [target],
  fallback: target,
  draws: [{ below: 1, kind: 'species', targets: ['deer'] }],
  ranks: { common: 0 },
  defaultRank: 'common',
  matches: [
    {
      kind: 'species',
      match: 'species',
      excludeTags: [],
      excludeElite: false,
    },
  ],
  milestones: [],
  species: [{ id: 'deer', plural: 'deer', need: 3, title: 'Venison' }],
  rarity: [],
  elites: {},
  eliteIds: [],
  rows: [
    {
      id: 'contract.deer',
      kind: 'species',
      target: 'deer',
      need: 3,
      title: 'Venison',
      goal: 'Take 3 deer',
      reward: { items: [], bolts: 10 },
    },
  ],
}
const table = (rows: Json): Json => ({
  flags: [],
  dialogue: [],
  triggers: [],
  quests: [],
  ...rows,
})
const plan = (feature: Json): boolean =>
  safeParse(ClientPlanSchema, { version: 1, features: [feature] }).success
const admits = (rows: Json): boolean =>
  safeParse(QuestDataSchema, table(rows)).success

test('HA19 0.117: the quest table holds spawns and a contract board', (): void => {
  expect(admits({ spawns: [SPAWN], contracts: [CONTRACTS] })).toBe(true)
})

test('HA19 0.117: a spawn names each cue and each complete flag once, and only a page sting', (): void => {
  const cues = SPAWN['cues'] as Json[]
  const complete = SPAWN['complete'] as Json[]
  expect(admits({ spawns: [{ ...SPAWN, cues: [...cues, cues[0]] }] })).toBe(
    false,
  )
  expect(
    admits({ spawns: [{ ...SPAWN, complete: [...complete, complete[0]] }] }),
  ).toBe(false)
  expect(
    admits({
      spawns: [
        {
          ...SPAWN,
          complete: [{ flag: 'x', effects: [{ kind: 'sting', name: 'boom' }] }],
        },
      ],
    }),
  ).toBe(false)
  expect(admits({ spawns: [SPAWN, SPAWN] })).toBe(false)
  // The puff look had no home and is dropped (coordinator); a soundless cue is a page moment
  expect(
    admits({ spawns: [{ ...SPAWN, cues: [{ id: 4, kind: 'puff' }] }] }),
  ).toBe(false)
})

test('HA19 0.117: the contract board keeps its own catalogue rules', (): void => {
  expect(admits({ contracts: [CONTRACTS, { ...CONTRACTS, id: 'two' }] })).toBe(
    false,
  )
  expect(admits({ contracts: [{ ...CONTRACTS, rows: [] }] })).toBe(false)
  expect(admits({ contracts: [{ ...CONTRACTS, slots: 9 }] })).toBe(false)
})

test('HA19 delete: a quest.spawns row is refused, table spawn or runtime file', (): void => {
  const row = {
    kind: 'quest.spawns',
    id: 'pine.quest-spawns',
    quest: 'pine.quest-page',
    animals: 'pine.animals',
    sounds: 'pine.quest-sounds',
  }
  // HOST-AUDIT HA19 (lane quest-wasm-3 delete): the kind is gone; the page row's entry names the spawn
  expect(plan({ ...row, spawn: 'night' })).toBe(false)
  expect(plan({ ...row, source: 'quests/runtime.json' })).toBe(false)
})
