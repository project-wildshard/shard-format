// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion, eslint/id-length -- a test: fixtures and copies; x, y, z, w and h are the wire's own keys
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeAssemblySchema } from './nativeAssembly.ts'
import { QuestDataSchema } from './quests.ts'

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

// HOST-AUDIT HA19 (lane ha19-2, 0.117): the runtime document's executable parts as quest table rows
const RULES: Json = {
  id: 'hollow',
  rules: {
    version: 1,
    guards: [],
    steps: [
      {
        id: 'meet',
        kind: 'talk',
        target: 'ranger',
        effects: [{ kind: 'flag', flag: 'met:ranger' }],
      },
    ],
  },
}
const DEATHS: Json = {
  id: 'hollow',
  rows: [
    { effects: [{ kind: 'kill' }] },
    {
      when: [{ variant: 'thrall' }],
      effects: [{ kind: 'event', event: 'thrall' }],
    },
  ],
}
const READINGS: Json = {
  id: 'hollow',
  speakers: {
    ranger: { id: 'ranger', name: 'Ranger', dialogue: [{ lines: ['Hello'] }] },
  },
  continuation: { bare: 'ranger', wrapped: [] },
}
const INTERACTIONS: Json = {
  id: 'hollow',
  external: ['dead:king'],
  rows: [
    {
      id: 'gate-lever',
      kind: 'lever',
      label: 'Pull',
      latch: true,
      at: { poi: 'world', x: 1, y: 0, z: 2, yaw: 0 },
    },
    {
      id: 'gate',
      kind: 'door',
      look: 'sluice',
      w: 2,
      h: 3,
      latch: true,
      opensWhen: { all: ['lever:gate-lever'] },
      at: { poi: 'world', x: 3, y: 0, z: 2, yaw: 1 },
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
const admits = (rows: Json): boolean =>
  safeParse(QuestDataSchema, table(rows)).success

test('HA19 0.117: the quest table holds step rules, deaths, readings and interactables', (): void => {
  expect(
    admits({
      stepRules: [RULES],
      deaths: [DEATHS],
      readings: [READINGS],
      interactions: [INTERACTIONS],
    }),
  ).toBe(true)
  expect(admits({ stepRules: [RULES, { ...RULES, id: 'other' }] })).toBe(false)
  expect(admits({ deaths: [{ id: 'hollow', rows: [{ effects: [] }] }] })).toBe(
    false,
  )
})

test('HA19 0.117: an interactable names a kit word, once per id', (): void => {
  const rows = INTERACTIONS['rows'] as Json[]
  const [first] = rows
  expect(
    admits({ interactions: [{ ...INTERACTIONS, rows: [first, first] }] }),
  ).toBe(false)
  expect(
    admits({
      interactions: [{ ...INTERACTIONS, rows: [{ ...first, kind: 'Lever!' }] }],
    }),
  ).toBe(false)
  expect(
    admits({
      interactions: [{ ...INTERACTIONS, rows: [{ ...first, spin: 1 }] }],
    }),
  ).toBe(false)
})

test('HA19 0.117: the generic table names no zone word', (): void => {
  for (const file of ['quest-table.ts', 'quest-runtime-parts.ts']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    expect(source).not.toMatch(/'lever'|'sluice'|'bench'|'door'/u)
  }
})

const at = (part: string): Json => ({
  section: 'quests/quests',
  path: ['quests', part, '0'],
})
test('HA19 0.117: the server quest row reads each runtime part from the table', (): void => {
  const row = {
    host: 'quest.composition',
    rows: {
      section: 'quests/quests',
      path: ['quests', 'servers', '0', 'frame'],
    },
    spots: at('spots'),
    counters: { file: 'quests/achievements.json' },
    table: at('interactions'),
    steps: at('stepRules'),
    deaths: at('deaths'),
    readings: at('readings'),
    lead: at('leads'),
  }
  expect(safeParse(NativeAssemblySchema, plan(row)).success).toBe(true)
})
