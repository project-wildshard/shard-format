// HOST-AUDIT HA22 (lane w2-generic): a scene and a director under any bounded id, by the contract their fixed names
// carry; a scene placement keeps its own, and an id with a folder in it names nothing. A row names the director it
// runs; one that names none reads `directors/main.json`.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ChapterDirectorSchema } from './chapterDirector.ts'
import { DEFAULT_DIRECTOR_FILE, namedDirectorErrors } from './director-file.ts'
import { NativeAssemblySchema } from './nativeAssembly.ts'
import {
  platformFileFamily,
  validatePlatformFile,
} from './platformFileFamilies.ts'
import { QuestServerSchema } from './quest-server.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

const DIRECTOR = '@wildshard/format/directorDocument#DirectorDocumentSchema'
const SCENE = '@wildshard/format/clientChannels#WorldSceneSchema'

test("HOST-AUDIT HA22: scenes/<id> and directors/<id> take the fixed names' contracts", (): void => {
  expect(registeredJsonContract('scenes/harbour.json')?.source).toBe(
    registeredJsonContract('scenes/cove.json').source,
  )
  expect(registeredJsonContract('directors/finale.json')?.source).toBe(
    registeredJsonContract('directors/main.json').source,
  )
  expect(registeredJsonContract('scenes/placements/reef.json').source).not.toBe(
    registeredJsonContract('scenes/cove.json').source,
  )
  expect(registeredJsonContract('scenes/a/b.json')).toBeUndefined()
  expect(registeredJsonContract('directors/.json')).toBeUndefined()
  expect(registeredJsonContract('directors/a/b.json')).toBeUndefined()
})

test('HOST-AUDIT HA22: a file under a fresh id is checked as under the fixed name', (): void => {
  for (const [fixed, fresh] of [
    ['scenes/cove.json', 'scenes/harbour.json'],
    ['directors/main.json', 'directors/finale.json'],
  ] as const) {
    expect((): void => {
      validateRegisteredJson(fixed, {})
    }).toThrow()
    expect((): void => {
      validateRegisteredJson(fresh, {})
    }).toThrow()
    expect((): void => {
      validateRegisteredJson(fresh.replace('.json', '/x.json'), {})
    }).toThrow('Unregistered JSON name')
  }
})

test('HOST-AUDIT HA22: the platform family admits a director and a scene under any bounded id', (): void => {
  expect(platformFileFamily('directors/finale.json', DIRECTOR)?.source).toBe(
    DIRECTOR,
  )
  expect(platformFileFamily(DEFAULT_DIRECTOR_FILE, DIRECTOR)?.source).toBe(
    DIRECTOR,
  )
  expect(platformFileFamily('directors/a/b.json', DIRECTOR)).toBeUndefined()
  expect(platformFileFamily('scenes/harbour.json', SCENE)?.source).toBe(SCENE)
})

const ROWS = { file: 'quests/rows.json' }
const composition = {
  host: 'quest.composition',
  rows: ROWS,
  spots: ROWS,
  counters: ROWS,
}
const plan = (feature: object): object => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  features: [feature],
})

test('HOST-AUDIT HA22: quest.composition names its director by file, or true for the default', (): void => {
  for (const director of [true, false, 'directors/finale.json']) {
    const row = { ...composition, director }
    expect(safeParse(NativeAssemblySchema, plan(row)).success).toBe(true)
    expect(
      safeParse(QuestServerSchema, { version: 1, hosts: [row] }).success,
    ).toBe(true)
  }
  for (const director of [
    'finale',
    'scenes/finale.json',
    'directors/a/b.json',
  ]) {
    const row = { ...composition, director }
    expect(safeParse(NativeAssemblySchema, plan(row)).success).toBe(false)
    expect(
      safeParse(QuestServerSchema, { version: 1, hosts: [row] }).success,
    ).toBe(false)
  }
})

const chapter = {
  version: 1,
  quest: 'quest',
  caption: { kicker: 'k', title: 't', subtitle: '' },
  observations: {},
  actions: {},
  source: 'matching',
  initialDt: 0,
  changes: [],
  requests: [],
}

test('HOST-AUDIT HA22: chapter rows may name their director file', (): void => {
  expect(safeParse(ChapterDirectorSchema, chapter).success).toBe(true)
  expect(
    safeParse(ChapterDirectorSchema, {
      ...chapter,
      director: 'directors/finale.json',
    }).success,
  ).toBe(true)
  expect(
    safeParse(ChapterDirectorSchema, { ...chapter, director: 'finale' })
      .success,
  ).toBe(false)
})

const MODULE = 'a'.repeat(64)
const DIRECTOR_DOCUMENT = {
  // oxlint-disable-next-line unicorn/no-null -- a director document's bindings are null by its schema
  bindings: null,
  declaration: {
    entity: 9000,
    events: [
      {
        direction: 'output',
        id: 9001,
        key: 'gate.open',
        max: 0,
        min: 0,
        type: 'none',
      },
    ],
    id: 'chapter.end',
    inputs: [{ key: 'seen', max: 1, min: 0 }],
    module: MODULE,
    parameters: [1, 1],
    subscriptions: [],
  },
  module: { bytes: '', file: 'behaviour/director.wasm', module: MODULE },
  seed: 1,
  stages: {
    id: 'chapter.end.stages',
    inputs: { opened: 'event:gate.open' },
    script: MODULE,
    stages: [
      { id: 'ready', next: [{ target: 'opened', when: 'opened' }] },
      { do: [{ emit: 'gate.open' }], id: 'opened' },
    ],
    version: 2,
  },
}
const SCENE_DOCUMENT = {
  imports: [],
  scene: {
    materials: [{ id: 'kit', kind: 'port', source: 'kit' }],
    nodes: [
      { children: ['path'], id: 'root', kind: 'group' },
      {
        geometry: 'path',
        id: 'path',
        kind: 'mesh',
        material: 'kit',
        missing: 'empty',
      },
    ],
    root: 'root',
    version: 1,
  },
}

test('HOST-AUDIT HA22 (Codex r1): a whole scene and director admit under fresh ids as under the fixed names', (): void => {
  for (const [name, source, value] of [
    ['directors/main.json', DIRECTOR, DIRECTOR_DOCUMENT],
    ['directors/finale.json', DIRECTOR, DIRECTOR_DOCUMENT],
    ['scenes/cove.json', SCENE, SCENE_DOCUMENT],
    ['scenes/harbour.json', SCENE, SCENE_DOCUMENT],
  ] as const) {
    expect(validatePlatformFile(name, source, value)?.source).toBe(source)
  }
})

test('HOST-AUDIT HA22 (Codex r1, r2): quest and native assembly rows name only a director the folder carries', (): void => {
  const named = { director: 'directors/chapter.json' }
  const payloads = new Map<string, unknown>([
    [
      'server/quest',
      {
        version: 1,
        hosts: [
          { ...composition, director: 'directors/finale.json' },
          { host: 'quest.chapter', input: named },
        ],
      },
    ],
    [
      'server/native-assembly',
      {
        features: [
          { kind: 'quest.composition', director: 'directors/plan.json' },
          {
            kind: 'quest.composition',
            rows: { chapter: named, director: true },
          },
        ],
      },
    ],
    ['server/other', { director: 'directors/elsewhere.json' }],
  ])
  const carried = [
    'directors/finale.json',
    'directors/chapter.json',
    'directors/plan.json',
  ].map((name: string): { name: string } => ({ name }))
  expect(namedDirectorErrors(payloads, carried)).toEqual([])
  // A director that is a key (a quest host's summons, a reward's) is no file
  expect(
    namedDirectorErrors(
      new Map([['server/quest', { summons: [{ director: 'gate.keeper' }] }]]),
      [],
    ),
  ).toEqual([])
  expect(
    namedDirectorErrors(payloads, [{ name: DEFAULT_DIRECTOR_FILE }]),
  ).toEqual([
    'server/quest names director directors/finale.json, which the folder does not carry',
    'server/quest names director directors/chapter.json, which the folder does not carry',
    'server/native-assembly names director directors/plan.json, which the folder does not carry',
    'server/native-assembly names director directors/chapter.json, which the folder does not carry',
  ])
})
