// HOST-AUDIT HA22 (lane w2-generic): a scene and a director under any bounded id, by the contract their fixed names
// carry; a scene placement keeps its own, and an id with a folder in it names nothing. A row names the director it
// runs; one that names none reads `directors/main.json`.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ChapterDirectorSchema } from './chapterDirector.ts'
import { DEFAULT_DIRECTOR_FILE } from './director-file.ts'
import { NativeAssemblySchema } from './nativeAssembly.ts'
import { platformFileFamily } from './platformFileFamilies.ts'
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
