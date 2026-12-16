// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion -- a test: fixtures and copies
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ChapterDirectorSchema } from './chapterDirector.ts'
import { QuestTraderSchema } from './namedJsonContracts.ts'
import {
  QuestTableDirectorSchema,
  QuestTablePageInteractionsSchema,
  QuestTablePageSchema,
  QuestTableServicesSchema,
  QuestTableStallSchema,
  QuestTableStorySchema,
} from './quest-page-parts.ts'
import { QuestPageInteractionsSchema } from './questInteractions.ts'
import { QuestPageCompositionSchema } from './questPageComposition.ts'
import { QuestDataSchema } from './quests.ts'
import { QuestServiceActionsSchema } from './questSteps.ts'
import { QuestStorySchema } from './questStory.ts'

type Json = Record<string, unknown>

// HOST-AUDIT HA19 (lane ha19-3, 0.117): a quest page's named files as quest table rows
const SERVICES: Json = {
  id: 'hollow',
  actions: {
    version: 1,
    actions: [{ id: 'keeper.pay', effects: [{ kind: 'toast', text: 'Paid' }] }],
  },
}
const PAGE: Json = {
  id: 'gate',
  page: {
    actions: [
      {
        id: 'keeper.gate',
        needs: [{ all: ['errand:done'], else: 'shut' }],
        denied: { shut: 'Shut' },
        after: [{ kind: 'call', target: 'open' }],
      },
    ],
    bindings: {
      calls: [{ target: 'open', owner: 'gate', path: ['use'] }],
      prompts: [
        {
          target: 'keeper.gate',
          owner: 'gate',
          path: ['prompt', 'onInteract'],
        },
      ],
    },
  },
}
const table = (rows: Json): Json => ({
  flags: [],
  dialogue: [],
  triggers: [],
  quests: [],
  ...rows,
})
const admits = (rows: Json): boolean =>
  safeParse(QuestDataSchema, table(rows)).success
const entries = (schema: unknown): Json => (schema as { entries: Json }).entries

test('HA19 0.117: each page part is admitted by its own file schema', (): void => {
  expect(entries(QuestTableStallSchema)['stall']).toBe(QuestTraderSchema)
  expect(entries(QuestTableServicesSchema)['actions']).toBe(
    QuestServiceActionsSchema,
  )
  expect(entries(QuestTableDirectorSchema)['director']).toBe(
    ChapterDirectorSchema,
  )
  expect(entries(QuestTableStorySchema)['story']).toBe(QuestStorySchema)
  expect(entries(QuestTablePageInteractionsSchema)['page']).toBe(
    QuestPageInteractionsSchema,
  )
  expect(entries(QuestTablePageSchema)['rows']).toBe(QuestPageCompositionSchema)
})

test('HA19 0.117: the quest table holds service actions and page programs, one row per id', (): void => {
  expect(
    admits({
      serviceActions: [SERVICES],
      pageInteractions: [PAGE, { ...PAGE, id: 'lamps' }],
    }),
  ).toBe(true)
  expect(
    admits({ serviceActions: [SERVICES, { ...SERVICES, id: 'other' }] }),
  ).toBe(false)
  expect(admits({ pageInteractions: [PAGE, PAGE] })).toBe(false)
  expect(admits({ pageInteractions: [{ ...PAGE, spin: 1 }] })).toBe(false)
  for (const member of ['stalls', 'directors', 'stories', 'pages']) {
    expect(admits({ [member]: [{ id: 'hollow' }] }), member).toBe(false)
  }
})
