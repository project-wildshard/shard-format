// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion -- a test: fixtures and copies, the rules read raw rows
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeAssemblySchema } from './nativeAssembly.ts'
import { questTableShardRules } from './quest-table.ts'
import { QuestDataSchema, questDataRules } from './quests.ts'

import type { NativeAssemblyFeature } from './nativeAssembly.ts'
import type { QuestTableContext } from './quest-table.ts'
import type { QuestData } from './quests.ts'

// HOST-AUDIT HA19 (lane quest-wasm-3 delete): no `server/quest` section; the quest host row is a native assembly row,
// as the engine stands it from the quest table's servers row
const plan = (feature: object): object => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  features: [feature],
})

type Json = Record<string, unknown>

// HOST-AUDIT HA19 (lane pine-ship): a quest composition's spots as quest table rows standing at `world/tags` points
const SPOTS: Json[] = [
  {
    id: 'gate-lever',
    role: 'row',
    kind: 'lever',
    place: 'gate-lever',
    prompt: 'gate-lever.prompt',
  },
  { id: 'token-1', role: 'row', kind: 'pickup', place: 'token-1' },
  {
    id: 'ranger',
    role: 'person',
    kind: 'ranger',
    place: 'ranger',
    prompt: 'ranger.prompt',
  },
  { id: 'board', role: 'board', place: 'board' },
  { id: 'pickup', role: 'pickup', place: 'rifle' },
  { id: 'pond', role: 'signal', place: 'pond' },
  { id: 'talk', role: 'talk', place: 'ranger.prompt', label: 'Talk' },
  { id: 'cable.prompt', role: 'cable.prompt', place: 'zip' },
  { id: 'cable.top', role: 'cable.top', place: 'zip.top' },
  { id: 'cable.bottom', role: 'cable.bottom', place: 'zip.bottom' },
  { id: 'cable.landing', role: 'cable.landing', place: 'zip.landing' },
]
const TABLE: Json = {
  flags: [],
  dialogue: [],
  triggers: [],
  quests: [],
  spots: SPOTS,
}
const RADIUS = 2.8
const POINTS: ReadonlyMap<string, number | undefined> = new Map([
  ['gate-lever', undefined],
  ['gate-lever.prompt', undefined],
  ['token-1', undefined],
  ['ranger', undefined],
  ['ranger.prompt', RADIUS],
  ['board', RADIUS],
  ['rifle', RADIUS],
  ['pond', RADIUS],
  ['zip', RADIUS],
  ['zip.top', undefined],
  ['zip.bottom', undefined],
  ['zip.landing', undefined],
])
const CONTEXT: QuestTableContext = {
  channels: new Map(),
  days: false,
  water: false,
  layers: new Set(),
  top: undefined,
  tags: new Set(),
  volumeTags: new Set(),
  placedTags: new Set(),
  points: POINTS,
  species: new Set(),
  items: new Set(),
  interactions: new Set(),
  movers: new Set(),
  weather: new Map(),
  compendiums: new Set(),
}

function withSpots(spots: Json[]): Json {
  return { ...TABLE, spots }
}
function rulesOf(table: Json): string[] {
  // The schema folds every rule into one refusal, so the rules read the rows themselves
  return questDataRules(table as unknown as QuestData)
}
function admits(table: Json): boolean {
  return safeParse(QuestDataSchema, table).success
}

test('HA19 spots: the table takes a composition’s spots at world/tags points', (): void => {
  expect(admits(TABLE)).toBe(true)
  expect(rulesOf(TABLE)).toEqual([])
  expect(questTableShardRules(TABLE, CONTEXT)).toEqual([])
})

test('HA19 spots: a row and a person name a kind, prompts only theirs, one board, ids once', (): void => {
  const [row, , person, board] = SPOTS as [Json, Json, Json, Json]
  const { kind: _kind, ...kindless } = row
  expect(rulesOf(withSpots([kindless]))).toContain(
    'a quest spot row or person names its kind',
  )
  expect(rulesOf(withSpots([{ ...board, prompt: 'zip' }]))).toContain(
    'only a quest spot row or person has a prompt',
  )
  expect(rulesOf(withSpots([board, { ...board, id: 'board-2' }]))).toContain(
    'a quest spot role other than a row, person or signal stands once',
  )
  expect(rulesOf(withSpots([person, person]))).toContain(
    'quest spot ids are unique',
  )
  expect(admits(withSpots([{ ...board, role: 'door' }]))).toBe(false)
  expect(admits(withSpots([board, board]))).toBe(false)
})

test('HA19 spots: each spot stands at a declared point, a prompt with its radius', (): void => {
  const bare = new Map(
    [...POINTS].filter(
      ([id]: [string, number | undefined]): boolean => id !== 'token-1',
    ),
  )
  expect(questTableShardRules(TABLE, { ...CONTEXT, points: bare })).toEqual([
    'a quest spot stands at a declared world/tags point',
  ])
  const flat = new Map([...POINTS, ['ranger.prompt', undefined]])
  expect(questTableShardRules(TABLE, { ...CONTEXT, points: flat })).toEqual([
    'a quest spot’s prompt point has a radius',
  ])
  // No sections to read: the rule waits for the full check
  expect(
    questTableShardRules(TABLE, { ...CONTEXT, points: undefined }),
  ).toEqual([])
})

test('HA19 spots: a composition reads its spots placed, from the table', (): void => {
  const host: NativeAssemblyFeature = {
    host: 'quest.composition',
    rows: {
      section: 'quests/quests',
      path: ['quests', 'servers', '0', 'frame'],
    },
    spots: { section: 'quests/quests', path: ['spots'] },
    counters: { file: 'quests/achievements.json' },
    placed: true,
  }
  expect(safeParse(NativeAssemblySchema, plan(host)).success).toBe(true)
})
