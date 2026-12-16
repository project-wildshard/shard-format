// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion -- a test: fixtures and copies
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientFeatureSchema } from './clientPlan.ts'
import {
  QuestTableCarriedSchema,
  QuestTableChapterStorySchema,
  QuestTableChapterViewSchema,
} from './quest-page-parts.ts'
import { ChapterViewSchema } from './questPageComposition.ts'
import { QuestDataSchema } from './quests.ts'
import { CarriedQuestSchema } from './questSteps.ts'
import { ChapterStoryPresentationSchema } from './questStory.ts'

type Json = Record<string, unknown>

// HOST-AUDIT HA19 (lane nal-quests, 0.118): a chapter view's three files (its view, its chapters' presentation and its
// carried prop) as quest table rows, and the view row's entry as the owners its plan row named, so a zone with a chapter
// view ships no `quest.chapter-view` row and no `quests/content`, `chapters` or `carried` file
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
const VIEW: Json = {
  npcs: {},
  places: [],
  program: { version: 1 },
  view: {},
}
const ROW: Json = {
  id: 'plains',
  view: VIEW,
  entry: { arena: 'arena', fight: 'fight', taming: 'riding' },
}

test('nal-quests 0.118: each chapter part is admitted by its own file schema', (): void => {
  expect(entries(QuestTableChapterViewSchema)['view']).toBe(ChapterViewSchema)
  expect(entries(QuestTableChapterStorySchema)['story']).toBe(
    ChapterStoryPresentationSchema,
  )
  expect(entries(QuestTableCarriedSchema)['carried']).toBe(CarriedQuestSchema)
})

const bad = (row: Json): boolean =>
  safeParse(QuestTableChapterViewSchema, row).issues?.some(
    (issue): boolean => issue.path?.[0]?.key === 'entry',
  ) === true

test('nal-quests 0.118: a view row names the owners its plan row named', (): void => {
  const entry = entries(entries(QuestTableChapterViewSchema)['entry'])
  expect(Object.keys(entry).toSorted()).toEqual(['arena', 'fight', 'taming'])
  expect(bad({ ...ROW, entry: { arena: 'a', fight: 'f' } })).toBe(false)
  expect(bad({ ...ROW, entry: { arena: 'a' } })).toBe(true)
  expect(bad({ ...ROW, entry: { arena: 'a', fight: 'f', spin: 1 } })).toBe(true)
  expect(bad({ id: 'plains', view: VIEW })).toBe(true)
})

const STORY: Json = {
  chapters: ['tulpar'],
  talks: [],
  rewards: {},
  flagEvents: [],
  introTitle: 'i',
  chapterTitle: 'c',
  completedObjective: 'o',
  completedHint: 'h',
  rewardKicker: 'k',
  rewardSubtitle: 's',
  started: 's',
  objective: 'o',
  rewardMs: 0,
}

test('nal-quests 0.118: the quest table holds one row of each, by id', (): void => {
  const story = { id: 'plains', story: STORY }
  expect(admits({ chapterStories: [story] })).toBe(true)
  expect(admits({ chapterStories: [story, { ...story, id: 'b' }] })).toBe(false)
  expect(admits({ chapterStories: [{ ...story, spin: 1 }] })).toBe(false)
  expect(admits({ chapterViews: [{ ...ROW, view: {} }] })).toBe(false)
  expect(admits({ carriedProps: [{ id: 'goat', carried: {} }] })).toBe(false)
})

test('nal-quests 0.118: a chapter view plan row names its two files or its table row', (): void => {
  const owners = { kind: 'quest.chapter-view', arena: 'a', fight: 'f' }
  const plan = (row: Json): boolean =>
    safeParse(ClientFeatureSchema, { ...owners, ...row }).success
  expect(plan({ chapterView: 'c.json', story: 's.json' })).toBe(true)
  expect(plan({ table: 'plains' })).toBe(true)
  expect(plan({ chapterView: 'c.json' })).toBe(false)
  expect(plan({ table: 'plains', story: 's.json' })).toBe(false)
  expect(plan({})).toBe(false)
})
