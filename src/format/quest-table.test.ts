// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion, typescript/non-nullable-type-assertion-style, eslint/max-lines, eslint/max-lines-per-function -- a test: fixtures and copies, read as one table per row
import { toJsonSchema } from '@valibot/to-json-schema'
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import {
  collectablesOf,
  happeningBindingErrors,
  weatherNamesOf,
} from './quest-table-rules.ts'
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
  items: new Set(['shell']),
  interactions: new Set(['lever']),
  movers: new Set(['ferry']),
  weather: new Map([
    [
      'sky',
      {
        states: new Set(['clear', 'storm']),
        cells: new Map([['ridge', new Set(['storm'])]]),
        strikes: new Set(['bolt']),
      },
    ],
  ]),
  compendiums: new Set(['field-notes']),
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
  // A collection may pay nothing: a book of finds a panel draws
  const book = patched({
    collections: [
      { id: 'shells', title: 'Shells', finds: ['shell-1'], rewards: [] },
    ],
  })
  expect(admits(book)).toBe(true)
  expect(questTableShardRules(book, CONTEXT)).toEqual([])
})

test('HA19: a collection pays nothing or at most 32 times, its finds declared', (): void => {
  const shells = Array.from(
    { length: 33 },
    (_unused: unknown, index: number): string => `shell-${String(index + 1)}`,
  )
  const pays = (row: Json): Json => ({
    flags: shells,
    quests: [],
    triggers: [],
    dialogue: [],
    collections: [{ id: 'shells', title: 'Shells', ...row }],
  })
  const many = shells.map((_unused: string, index: number): Json => ({
    count: index + 1,
    coins: 1,
  }))
  const ceiling = many.slice(0, 32)
  // Codex HA19 r1: `rewards` is still required, and a find is a declared flag
  expect(admits(pays({ finds: shells }))).toBe(false)
  expect(admits(pays({ finds: ['shell-99'], rewards: [] }))).toBe(false)
  expect(admits(pays({ finds: shells, rewards: ceiling }))).toBe(true)
  expect(admits(pays({ finds: shells, rewards: many }))).toBe(false)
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
    items: new Set(),
    interactions: new Set(),
    movers: new Set(),
    weather: new Map(),
    compendiums: new Set(),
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
    'a step goal’s tags are on a placed point or volume',
    'a step goal names a declared species, item or interaction target for its kind',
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
    'a step goal’s tags are on a placed point or volume',
  ])
  // Codex HA19 r3: a declared tag no place carries is refused too
  expect(
    questTableShardRules(TABLE, { ...CONTEXT, placedTags: new Set() }),
  ).toEqual(['a step goal’s tags are on a placed point or volume'])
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

/** TABLE with one step goal in place of the ford's. */
function goalTable(goal: Json, patch: Json = {}): Json {
  const { where: _where, ...base } = STEP['goal'] as Json
  return patched({
    quests: [
      {
        ...(TABLE['quests'] as Json[])[0],
        steps: [{ ...STEP, goal: { ...base, ...goal } }],
      },
      (TABLE['quests'] as Json[])[1],
    ],
    ...patch,
  })
}

const GREETER: Json = {
  id: 'ferryman',
  name: 'Ferryman',
  start: 'hello',
  nodes: [{ id: 'hello', lines: ['Cross?'], choices: [] }],
}

test('HA19 follow-up: a giver and a talk goal name a declared dialogue, an event goal a declared quest event', (): void => {
  const given = patched({
    dialogue: [GREETER],
    quests: [
      { ...(TABLE['quests'] as Json[])[0], giver: 'ferryman' },
      (TABLE['quests'] as Json[])[1],
    ],
  })
  expect(admits(given)).toBe(true)
  // Codex r1: only the giver differs, so only it refuses
  expect(
    questDataRules({
      ...given,
      quests: [
        { ...(TABLE['quests'] as Json[])[0], giver: 'nobody' },
        (TABLE['quests'] as Json[])[1],
      ],
    } as unknown as QuestData),
  ).toEqual(['quest ford giver is a declared dialogue'])
  expect(
    questDataRules(
      goalTable({ kind: 'talk', match: 'ferryman' }) as unknown as QuestData,
    ),
  ).toEqual(['quest ford talk goal names a declared dialogue'])
  expect(
    admits(
      goalTable({ kind: 'talk', match: 'ferryman' }, { dialogue: [GREETER] }),
    ),
  ).toBe(true)
  expect(
    questDataRules(
      goalTable({ kind: 'event', match: 'bell' }) as unknown as QuestData,
    ),
  ).toEqual(['quest ford event goal names a declared quest event'])
  expect(
    admits(goalTable({ kind: 'event', match: 'bell' }, { events: ['bell'] })),
  ).toBe(true)
  // The registry lists each event once, each a decision reference a row's signals alias can name
  expect(admits(patched({ events: ['bell', 'bell'] }))).toBe(false)
  expect(admits(patched({ events: ['quest event'] }))).toBe(false)
  expect(admits(patched({ events: ['harbour.bell:2'] }))).toBe(true)
})

test('HA19 follow-up: collect and interact goals name declared items and targets; quest events stay apart from movers', (): void => {
  const kinds: readonly (readonly [string, string, boolean])[] = [
    ['collect', 'shell', true],
    ['collect', 'pearl', false],
    ['interact', 'lever', true],
    ['interact', 'wheel', false],
    ['kill', 'bear', false],
    ['reach', 'camp', true],
  ]
  for (const [kind, match, holds] of kinds) {
    expect(
      questTableShardRules(goalTable({ kind, match }), CONTEXT),
      `${kind} ${match}`,
    ).toEqual(
      holds
        ? []
        : [
            'a step goal names a declared species, item or interaction target for its kind',
          ],
    )
  }
  expect(questTableShardRules(patched({ events: ['ferry'] }), CONTEXT)).toEqual(
    ['a quest event id apart from every mover id (one signals catalogue)'],
  )
  expect(questTableShardRules(patched({ events: ['bell'] }), CONTEXT)).toEqual(
    [],
  )
})

test('HA19 leftover: the presentation chapter is its own flag-only schema', (): void => {
  const chapter = (TABLE['quests'] as Json[])[1] as Json
  const fail = {
    ...chapter,
    steps: [{ ...(chapter['steps'] as Json[])[0], fail: STEP['fail'] }],
  }
  expect(safeParse(QuestPresentationChapterSchema, fail).success).toBe(false)
  expect(
    safeParse(QuestPresentationChapterSchema, { ...chapter, giver: 'ferryman' })
      .success,
  ).toBe(false)
  const schema = JSON.stringify(
    toJsonSchema(QuestPresentationChapterSchema, { errorMode: 'ignore' }),
  )
  for (const field of ['"world":', '"fail":', '"goal":', '"giver":']) {
    expect(schema, field).not.toContain(field)
  }
  expect(schema).toContain('"hideWhen"')
})

test('Codex r1: a collect goal counts item rows, catalogue families and kept items', (): void => {
  const items = {
    rows: [{ id: 'weapon.sword' }],
    catalogue: [{ id: 'berry' }],
    kept: [{ id: 'charm' }],
  }
  expect(collectablesOf(items as never)).toEqual(
    new Set(['weapon.sword', 'berry', 'charm']),
  )
  expect(collectablesOf({ rows: [] })).toEqual(new Set())
})

// HOST-AUDIT HA9: the weather events as quest triggers, as HA20's senses events are
test('HA9: a weather trigger names a weather row with a climate and its own state, cell or strike', (): void => {
  const base = TABLE['triggers'] as Json[]
  const weather = {
    id: 'storm-up',
    kind: 'weather',
    weather: 'sky',
    state: 'storm',
    flag: 'saw-storm',
  }
  const strike = {
    id: 'struck',
    kind: 'weather.strike',
    weather: 'sky',
    strike: 'bolt',
    flag: 'saw-storm',
  }
  const table = patched({
    flags: [...(TABLE['flags'] as string[]), 'saw-storm'],
    triggers: [
      ...base,
      weather,
      { ...weather, id: 'ridge-storm', cell: 'ridge' },
      strike,
    ],
  })
  expect(admits(table)).toBe(true)
  expect(questTableShardRules(table, CONTEXT)).toEqual([])
  expect(
    admits(patched({ triggers: [...base, { ...strike, state: 'storm' }] })),
  ).toBe(false)
  expect(
    admits(patched({ triggers: [...base, { ...weather, state: undefined }] })),
  ).toBe(false)
  for (const stray of [
    { ...weather, weather: 'fog' },
    { ...weather, state: 'snow' },
    { ...weather, cell: 'valley' },
    { ...strike, strike: 'hail' },
    // Codex HA9 r2: a cell that only ever holds storm never turns clear
    { ...weather, cell: 'ridge', state: 'clear' },
  ]) {
    expect(
      questTableShardRules(patched({ triggers: [...base, stray] }), CONTEXT),
    ).toEqual([
      'a weather trigger names a weather row with a climate and its own state, cell or strike',
    ])
  }
})

// HOST-AUDIT HA19: a decision row bound to a happening names one the table declares
/** A `sim/scripts` section with a quest-bound row and a row bound to `happening`. */
function boundScripts(happening: string): Map<string, unknown> {
  return new Map([
    [
      'sim/scripts',
      [
        { id: 'a', binding: { quest: 'q' } },
        { id: 'b', binding: { happening } },
      ],
    ],
  ])
}

test('HA19: a happening binding names a declared happening', (): void => {
  const shard = {
    quests: { happenings: [{ id: 'raid' }] },
  } as unknown as Parameters<typeof happeningBindingErrors>[0]
  expect(happeningBindingErrors(shard, boundScripts('raid'))).toEqual([])
  expect(happeningBindingErrors(shard, boundScripts('fair'))).toEqual([
    'a decision row bound to a happening names a declared quests/quests happening',
  ])
  expect(happeningBindingErrors(shard, new Map())).toEqual([])
})

/** Rows named by these ids. */
function named(ids: readonly string[]): { id: string }[] {
  return ids.map((id: string): { id: string } => ({ id }))
}

// Codex HA9 r2 and r3: a cell turns to its own state, a hold's on it, and the global state it goes on (outside its gate)
test('HA9: a climate cell turns to its own state, its holds’ and the states outside its gate', (): void => {
  const row = {
    id: 'sky',
    states: named(['clear', 'storm', 'fog']),
    climate: {
      cells: [
        { id: 'ridge', state: 'storm' },
        { id: 'gate', state: 'storm', states: ['clear', 'storm'] },
      ],
      holds: [{ id: 'hush', cell: 'ridge', state: 'clear' }],
    },
  }
  const names = weatherNamesOf([row] as unknown as Parameters<
    typeof weatherNamesOf
  >[0])
  const cells = names.get('sky')?.cells
  expect([...(cells?.get('ridge') ?? [])]).toEqual(['storm', 'clear'])
  expect([...(cells?.get('gate') ?? [])]).toEqual(['storm', 'fog'])
})

/** A guide that leads the ford's step at night, raising flags as it appears and at the end. */
const GUIDE: Json = {
  id: 'stag',
  quest: 'ford',
  step: 'reach',
  when: { world: { night: true } },
  species: 'wolf',
  variant: 'pale',
  path: [
    [30, -2],
    [58, 12],
    [86, 16],
  ],
  first: 70,
  near: 16,
  past: 4,
  trot: 1.3,
  gone: 1.1,
  motion: { trotSpeed: 4.5, trotTurn: 4, faceTurn: 3, stopTurn: 1 },
  sound: 'call',
  appear: { toast: 'Something pale stands on the road' },
  done: { sets: ['scar'], toast: 'It is gone' },
}

/** A display achievement counted once when the compendium is filled. */
const FILLED: Json = {
  id: 'notes',
  name: 'Field Notes',
  goal: 'Fill every page',
  count: 1,
  event: 'notes',
  title: 'Naturalist',
  icon: 'laurel',
  compendium: { id: 'field-notes', reached: 'seen' },
}

test('HA19 Wave 2: a guide leads a declared quest step; an achievement counts a filled compendium', (): void => {
  const table = patched({ guides: [GUIDE], achievements: [FILLED] })
  const { event: _event, ...withoutEvent } = FILLED
  expect(admits(table)).toBe(true)
  expect(questTableShardRules(table, CONTEXT)).toEqual([])
  const refused: Json[] = [
    // A step the quest does not have, an undeclared quest
    patched({ guides: [{ ...GUIDE, step: 'swim' }] }),
    patched({ guides: [{ ...GUIDE, quest: 'moor' }] }),
    // An undeclared flag in its condition or its moments; a moment that does nothing
    patched({ guides: [{ ...GUIDE, when: { all: ['moon'] } }] }),
    patched({ guides: [{ ...GUIDE, done: { sets: ['moon'] } }] }),
    patched({ guides: [{ ...GUIDE, appear: {} }] }),
    // A goal's flag is its own: a guide never raises it
    patched({ guides: [{ ...GUIDE, done: { sets: ['at-ford'] } }] }),
    // No path, a path off the cell, a condition that reads nothing, two guides of one id
    patched({ guides: [{ ...GUIDE, path: [] }] }),
    patched({ guides: [{ ...GUIDE, path: [[300, 0]] }] }),
    patched({ guides: [{ ...GUIDE, when: {} }] }),
    patched({ guides: [GUIDE, GUIDE] }),
    // A world part a page cannot read for its guide (it reads only the night)
    patched({
      guides: [{ ...GUIDE, when: { world: { night: true, fighting: false } } }],
    }),
    patched({ guides: [{ ...GUIDE, when: { world: { tide: { min: 0 } } } }] }),
    // A compendium achievement with no event, or counting more than once
    patched({ achievements: [withoutEvent] }),
    patched({ achievements: [{ ...FILLED, count: 2 }] }),
    patched({
      achievements: [
        { ...FILLED, compendium: { id: 'field-notes', reached: 'found' } },
      ],
    }),
  ]
  for (const row of refused) {
    expect(admits(row)).toBe(false)
  }
  // Across sections: a declared species, a declared compendium
  expect(
    questTableShardRules(table, {
      ...CONTEXT,
      species: new Set(),
      compendiums: new Set(),
    }),
  ).toEqual([
    'a step goal names a declared species, item or interaction target for its kind',
    'a sense trigger names a declared species',
    'a guide is a declared species',
    'an achievement counts a declared compendium',
  ])
})

test("HA19 Wave 2: a guide reads its page's night with no day clock", (): void => {
  const night = { world: { night: true } }
  const dayless = { ...CONTEXT, days: false }
  // A table whose only night is the guide's asks no day clock; a step's night still does
  expect(questTableShardRules({ guides: [GUIDE] }, dayless)).toEqual([])
  expect(
    questTableShardRules(
      { guides: [GUIDE], quests: [{ steps: [{ done: night }] }] },
      dayless,
    ),
  ).toEqual(['a quest condition reads night or phases of a declared day clock'])
})
