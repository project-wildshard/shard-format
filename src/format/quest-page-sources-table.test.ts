// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion -- a test: fixtures and copies
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientFeatureSchema } from './clientPlan.ts'
import {
  QuestTableDiscoverySchema,
  QuestTableHintsSchema,
  QuestTableInteractionSourceSchema,
} from './quest-page-parts.ts'
import { QuestContinuationSchema } from './questContinuation.ts'
import { QuestInteractionSourceSchema } from './questInteractionSource.ts'
import { QuestDataSchema } from './quests.ts'
import { QuestHintRowsSchema } from './questSteps.ts'
import { AdventureContentSchema } from './questStory.ts'

type Json = Record<string, unknown>

// HOST-AUDIT HA19 (lane dw-quests, 0.118): the rest of a quest page's named files as quest table rows, so a page with
// an interaction source, a discovery list, hints or a trader program ships no quest page file
const DISCOVERY: Json = {
  id: 'isle',
  discovery: { places: [], glassCount: 0, shardFlags: [] },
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
const CONTINUATION: Json = {
  quest: 'q',
  collection: 'c',
  collections: 'models/displays',
  cosmetics: { file: 'models/world-scenes.json', models: {} },
  loot: { id: 'bag', minimap: true, before: [] },
}

test('dw-quests 0.118: each new page part is admitted by its own file schema', (): void => {
  expect(entries(QuestTableInteractionSourceSchema)['source']).toBe(
    QuestInteractionSourceSchema,
  )
  expect(entries(QuestTableDiscoverySchema)['discovery']).toBe(
    AdventureContentSchema,
  )
  expect(entries(QuestTableHintsSchema)['hints']).toBe(QuestHintRowsSchema)
})

test('dw-quests 0.118: the quest table holds one row of each, by id', (): void => {
  expect(admits({ discoveries: [DISCOVERY] })).toBe(true)
  expect(
    admits({ discoveries: [DISCOVERY, { ...DISCOVERY, id: 'other' }] }),
  ).toBe(false)
  expect(admits({ discoveries: [{ ...DISCOVERY, spin: 1 }] })).toBe(false)
  for (const member of ['interactionSources', 'hintSets']) {
    expect(admits({ [member]: [{ id: 'isle' }] }), member).toBe(false)
  }
})

test('dw-quests 0.118: a continuation names its shop by file or by the table stall row, once', (): void => {
  const loot = CONTINUATION['loot'] as Json
  expect(
    safeParse(QuestContinuationSchema, {
      ...CONTINUATION,
      loot: { ...loot, shop: 'quests/stall.json' },
    }).success,
  ).toBe(true)
  expect(
    safeParse(QuestContinuationSchema, {
      ...CONTINUATION,
      loot: { ...loot, stall: 'isle' },
    }).success,
  ).toBe(true)
  expect(safeParse(QuestContinuationSchema, CONTINUATION).success).toBe(false)
  expect(
    safeParse(QuestContinuationSchema, {
      ...CONTINUATION,
      loot: { ...loot, shop: 'quests/stall.json', stall: 'isle' },
    }).success,
  ).toBe(false)
})

test('dw-quests 0.118: the generic page parts name no zone word', (): void => {
  for (const file of [
    'quest-page-parts.ts',
    'quest-table.ts',
    'questContinuation.ts',
  ]) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    expect(source).not.toMatch(
      /\b(?<word>driftwood|castaway|captain|zipline|sailor|barrel|gulls?|wreck|isle)\b/iu,
    )
  }
})

const plan = (row: Json): boolean => safeParse(ClientFeatureSchema, row).success

test('dw-quests 0.118: the entry rows that read a page name its table row in place of its file', (): void => {
  for (const kind of ['quest.continuation', 'quest.world']) {
    expect(plan({ kind, table: 'isle.page' }), kind).toBe(true)
    expect(plan({ kind, file: 'quests/page-composition.json' }), kind).toBe(
      true,
    )
    expect(plan({ kind }), kind).toBe(false)
    expect(
      plan({ kind, file: 'quests/page-composition.json', table: 'isle.page' }),
      kind,
    ).toBe(false)
  }
  // The kind is gone (quest-wasm-3 delete): the page row's entry holds it
  expect(
    plan({
      kind: 'quest.composition',
      id: 'isle.page',
      table: 'isle.page',
      figures: { draws: 'draws' },
    }),
  ).toBe(false)
})
