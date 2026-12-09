// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion, typescript/non-nullable-type-assertion-style, eslint/max-lines, eslint/max-lines-per-function -- a test: fixtures and copies, read as one table per row
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { questTableShardRules } from './quest-table.ts'
import {
  QuestDataSchema,
  QuestPresentationChapterSchema,
  questDataRules,
} from './quests.ts'

import type { QuestTableContext } from './quest-table.ts'
import type { QuestData } from './quests.ts'

type Json = Record<string, unknown>

const STEP: Json = {
  id: 'reach',
  objective: 'Reach the ford',
  done: { all: ['at-ford'], world: { night: true, mounted: true } },
  goal: {
    kind: 'kill',
    match: 'wolf',
    need: 3,
    where: ['camp'],
    sets: 'at-ford',
  },
  fail: {
    when: { world: { tide: { min: 2 } } },
    after: 600,
    sets: ['drowned'],
    retry: true,
  },
}

const TABLE: Json = {
  flags: [
    'at-ford',
    'drowned',
    'seen',
    'raid-won',
    'raid-lost',
    'scar',
    'shell-1',
    'shell-2',
    'perk',
  ],
  quests: [
    {
      id: 'ford',
      title: 'The Ford',
      completeFlag: 'at-ford',
      startWhen: { world: { level: { min: 3 }, phase: ['dawn', 'day'] } },
      steps: [STEP],
    },
    {
      id: 'bounty',
      title: 'Bounty',
      completeFlag: 'perk',
      steps: [{ id: 'kill', objective: 'Hunt', done: { all: ['perk'] } }],
    },
  ],
  triggers: [
    {
      id: 'spotted',
      kind: 'sense',
      sense: 'seen',
      flag: 'seen',
      species: 'wolf',
      when: { none: ['drowned'] },
    },
  ],
  dialogue: [],
  happenings: [
    {
      id: 'raid',
      title: 'The Raid',
      at: [0, 0, 0],
      radius: 40,
      every: 3600,
      jitter: 600,
      near: 60,
      when: { world: { night: true } },
      lasts: 300,
      queue: 'calls',
      scope: { fights: false, layers: ['surface'] },
      beacon: { seen: 2000, countdown: true, won: 'Held!', lost: 'Burned.' },
      won: { all: ['raid-won'] },
      lost: { world: { fighting: true } },
      outcome: { lost: { sets: ['scar'] }, won: { clears: ['scar'] } },
    },
  ],
  boards: [
    {
      id: 'posters',
      title: 'Posters',
      key: 'daily',
      pick: 1,
      offers: ['bounty', 'raid'],
    },
  ],
  chapters: [
    { id: 'one', title: 'One', quests: ['ford'] },
    { id: 'two', title: 'Two', quests: ['bounty'], after: 'one' },
  ],
  collections: [
    {
      id: 'shells',
      title: 'Shells',
      finds: ['shell-1', 'shell-2'],
      rewards: [
        { count: 1, coins: 5 },
        { count: 2, sets: ['perk'] },
      ],
    },
  ],
}

const CONTEXT: QuestTableContext = {
  channels: new Map([
    ['rain', [0, 1]],
    ['fog', [0, 1]],
  ]),
  days: true,
  water: true,
  layers: new Set(['surface', 'caves']),
  top: 20,
  tags: new Set(['camp']),
  volumeTags: new Set(['camp']),
  placedTags: new Set(['camp']),
  species: new Set(['wolf']),
}

function patched(patch: Json): Json {
  return { ...structuredClone(TABLE), ...patch }
}

function admits(table: Json): boolean {
  return safeParse(QuestDataSchema, table).success
}

test('HA19: the quest table takes world conditions, fails, sense triggers, happenings, boards, chapters, collections', (): void => {
  expect(admits(TABLE)).toBe(true)
  expect(questTableShardRules(TABLE, CONTEXT)).toEqual([])
  // A condition may read the world alone; old flag-only rows are unchanged
  expect(admits({ flags: [], quests: [], triggers: [], dialogue: [] })).toBe(
    true,
  )
})

test('HA19: rows hold together inside the section', (): void => {
  const quests = TABLE['quests'] as Json[]
  const happening = (TABLE['happenings'] as Json[])[0] as Json
  const refused: Json[] = [
    // A done that reads nothing, a world condition that reads nothing, night beside phases
    patched({ quests: [{ ...quests[0], steps: [{ ...STEP, done: {} }] }] }),
    patched({
      quests: [{ ...quests[0], steps: [{ ...STEP, done: { world: {} } }] }],
    }),
    patched({
      quests: [
        { ...quests[0], startWhen: { world: { night: true, phase: ['day'] } } },
      ],
    }),
    // A fail with neither a condition nor a time limit; one that sets an undeclared flag
    patched({
      quests: [{ ...quests[0], steps: [{ ...STEP, fail: { retry: false } }] }],
    }),
    patched({
      quests: [
        {
          ...quests[0],
          steps: [
            { ...STEP, fail: { after: 5, sets: ['lost-flag'], retry: false } },
          ],
        },
      ],
    }),
    patched({
      triggers: [{ id: 'x', kind: 'sense', sense: 'smelled', flag: 'seen' }],
    }),
    // A happening on a disc and tags, lasting past its period, with an undeclared outcome flag, named as a quest
    patched({ happenings: [{ ...happening, tags: ['camp'] }] }),
    patched({ happenings: [{ ...happening, lasts: 7200 }] }),
    patched({
      happenings: [{ ...happening, outcome: { lost: { sets: ['ash'] } } }],
    }),
    patched({ happenings: [{ ...happening, id: 'ford' }] }),
    patched({
      boards: [
        {
          id: 'posters',
          title: 'Posters',
          key: 'daily',
          pick: 3,
          offers: ['bounty', 'raid'],
        },
      ],
    }),
    patched({
      boards: [
        {
          id: 'posters',
          title: 'Posters',
          key: 'daily',
          pick: 1,
          offers: ['nothing'],
        },
      ],
    }),
    patched({
      chapters: [{ id: 'one', title: 'One', quests: ['ford', 'gone'] }],
    }),
    patched({
      chapters: [
        { id: 'one', title: 'One', quests: ['ford'] },
        { id: 'two', title: 'Two', quests: ['ford'] },
      ],
    }),
    patched({
      chapters: [
        { id: 'one', title: 'One', quests: ['ford'], after: 'two' },
        { id: 'two', title: 'Two', quests: ['bounty'], after: 'one' },
      ],
    }),
    patched({
      collections: [
        {
          id: 'shells',
          title: 'Shells',
          finds: ['shell-1'],
          rewards: [{ count: 2, coins: 5 }],
        },
      ],
    }),
    patched({
      collections: [
        {
          id: 'shells',
          title: 'Shells',
          finds: ['shell-1', 'shell-2'],
          rewards: [
            { count: 2, coins: 5 },
            { count: 1, coins: 1 },
          ],
        },
      ],
    }),
    // Codex HA19 r1: the new conditions and goals read and raise declared flags
    patched({
      quests: [
        {
          ...quests[0],
          steps: [{ ...STEP, fail: { when: { all: ['ghost'] }, retry: true } }],
        },
      ],
    }),
    patched({ happenings: [{ ...happening, won: { any: ['ghost'] } }] }),
    patched({
      quests: [
        {
          ...quests[0],
          steps: [
            {
              ...STEP,
              goal: { kind: 'talk', match: 'elder', need: 1, sets: 'ghost' },
            },
          ],
        },
      ],
    }),
    patched({
      quests: [
        {
          ...quests[0],
          steps: [
            {
              ...STEP,
              goal: { kind: 'bribe', match: 'elder', need: 1, sets: 'seen' },
            },
          ],
        },
      ],
    }),
    // Codex HA19 r2: a goal finishes its step; a happening's active flag is declared
    patched({
      quests: [{ ...quests[0], steps: [{ ...STEP, done: { all: ['seen'] } }] }],
    }),
    patched({ happenings: [{ ...happening, active: 'ghost' }] }),
    // Codex HA19 r3: a goal flag in `none`, or beside a shortcut in `any`, finishes nothing
    patched({
      quests: [
        { ...quests[0], steps: [{ ...STEP, done: { none: ['at-ford'] } }] },
      ],
    }),
    patched({
      quests: [
        {
          ...quests[0],
          steps: [{ ...STEP, done: { any: ['at-ford', 'seen'] } }],
        },
      ],
    }),
    // Codex HA19 r3: a goal or active flag another row writes, or two happenings share
    patched({
      quests: [
        {
          ...quests[0],
          steps: [{ ...STEP, fail: { sets: ['at-ford'], retry: true } }],
        },
      ],
    }),
    patched({
      happenings: [
        { ...happening, active: 'seen' },
        { ...happening, id: 'raid-2', active: 'seen' },
      ],
    }),
  ]
  for (const table of refused) {
    expect(admits(table)).toBe(false)
  }
  expect(questDataRules(TABLE as unknown as QuestData)).toEqual([])
})

test('HA19: world conditions and happenings read what the file declares', (): void => {
  const bare: QuestTableContext = {
    channels: new Map(),
    days: false,
    water: false,
    layers: new Set(),
    top: 2,
    tags: new Set(),
    volumeTags: new Set(),
    placedTags: new Set(),
    species: new Set(),
  }
  const table = patched({
    happenings: [
      {
        ...((TABLE['happenings'] as Json[])[0] as Json),
        at: undefined,
        radius: undefined,
        tags: ['camp'],
      },
    ],
    quests: [
      {
        ...(TABLE['quests'] as Json[])[0],
        startWhen: {
          world: {
            weather: [{ channel: 'rain', min: 0.5 }],
            level: { min: 3 },
          },
        },
      },
    ],
  })
  expect(questTableShardRules(structuredClone(table), bare)).toEqual([
    'a quest condition reads declared weather channels, each band inside its range',
    'a quest condition’s level band starts at or below the top level',
    'a quest condition reads night or phases of a declared day clock',
    'a quest condition reads tide or depth of declared water',
    'a happening stands on declared tags',
    'a happening stands on tags a declared volume carries',
    'a happening scope names declared page layers',
    'a step goal names declared species and tags a placed point or volume carries',
    'a sense trigger names a declared species',
  ])
  // Codex HA19 r1: a band past its channel's range
  const wet = patched({
    quests: [
      {
        ...(TABLE['quests'] as Json[])[0],
        startWhen: { world: { weather: [{ channel: 'rain', min: 2 }] } },
      },
    ],
  })
  expect(questTableShardRules(wet, CONTEXT)).toEqual([
    'a quest condition reads declared weather channels, each band inside its range',
  ])
  // Codex HA19 r2: a goal counts a declared species in declared places
  const stray = patched({
    quests: [
      {
        ...(TABLE['quests'] as Json[])[0],
        steps: [
          { ...STEP, goal: { ...(STEP['goal'] as Json), where: ['moor'] } },
        ],
      },
    ],
  })
  expect(questTableShardRules(stray, CONTEXT)).toEqual([
    'a step goal names declared species and tags a placed point or volume carries',
  ])
  // Codex HA19 r3: a declared tag no place carries is refused too
  expect(
    questTableShardRules(TABLE, { ...CONTEXT, placedTags: new Set() }),
  ).toEqual([
    'a step goal names declared species and tags a placed point or volume carries',
  ])
  // A worker with no sections checks no tags or layers
  expect(
    questTableShardRules(TABLE, {
      ...CONTEXT,
      layers: undefined,
      tags: undefined,
      volumeTags: undefined,
      placedTags: undefined,
    }),
  ).toEqual([])
})

/** The deprecation ids a file of these sections and index uses. */
function used(sections: Json, index: Json = {}): string[] {
  return deprecationsUsed({
    index,
    sections: new Map(Object.entries(sections)),
  }).map((row: Readonly<{ id: string }>): string => row.id)
}

test('HA19 deprecations: the one-zone quest kinds, hosts and files', (): void => {
  expect(
    used({ 'client/plan': { features: [{ kind: 'bag.finds' }] } }),
  ).toEqual(['quests.zone-kinds'])
  expect(
    used({
      'server/quest': { version: 1, hosts: [{ host: 'quest.kill-steps' }] },
    }),
  ).toEqual(['quests.zone-kinds'])
  expect(
    used({}, { files: [{ name: 'quests/chapter-director.json' }] }),
  ).toEqual(['quests.zone-files'])
  expect(used({ 'quests/quests': TABLE })).toEqual([])
})

// Codex HA19 r2: the legacy chapter reader reads flags only, so a chapter refuses HA19 world, fail and goal fields
test('HA19: a presentation chapter stays flag-only', (): void => {
  const chapter = (TABLE['quests'] as Json[])[1] as Json
  expect(safeParse(QuestPresentationChapterSchema, chapter).success).toBe(true)
  const steps = chapter['steps'] as Json[]
  const night = { ...chapter, startWhen: { world: { night: true } } }
  const goal = { ...chapter, steps: [{ ...steps[0], goal: STEP['goal'] }] }
  expect(safeParse(QuestPresentationChapterSchema, night).success).toBe(false)
  expect(safeParse(QuestPresentationChapterSchema, goal).success).toBe(false)
})
