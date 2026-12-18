// oxlint-disable eslint/curly, eslint/id-length, import/no-namespace, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, typescript/strict-boolean-expressions, unicorn/no-null -- lane enc-home's stand row cases (HA18), cut by f114 in 0.120.0 as the lane wrote them; null is a row value the schema refuses

import * as v from 'valibot'
import { expect, test } from 'vitest'

import { EncountersSchema } from './encounters.ts'
import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

// HOST-AUDIT HA18 (lane enc-home, 0.120): an encounter row's `stand` holds what its old fight host row held, and each
// fight file has a folder home with the old exact name's contract; the exact names went in D32.
const fight = {
  id: 'golden-king',
  entity: 'king',
  kind: 'boss',
  panel: null,
  name: 'King',
  title: 'The King',
  retry: 'Again',
  arena: { at: [0, 0, 0], radius: 10, kind: 'room' },
  intro: 4,
  introShort: 1,
  phases: [
    { at: 1, name: 'I', caption: 'I', speed: 1, stopDistance: 1, turnRate: 1 },
  ],
}
const STANDS = [
  {
    kind: 'arena',
    id: 'nalati.king',
    file: 'combat/rooms/king.json',
    body: { kind: 'golden-king', variant: 'king' },
    reward: 'goldenBow',
    entrance: [1, 0, 2, 0.5],
    page: { claims: 'nalati.arsenal', reward: 'goldenBow', publish: 'arena' },
  },
  {
    kind: 'open-arena',
    id: 'nalati.titan',
    fight: 'combat/fights/titan.json',
    geometry: 'combat/fight-geometry/titan.json',
    view: 'titan-view',
    groups: 'server/groups.json',
    input: { use: 'u', skip: 's' },
    target: 'encounter:storm-titan:heart',
    grants: [{ item: 'naizagai', count: 1 }],
    page: {
      claims: 'nalati.arsenal',
      reward: 'naizagai',
      publish: 'fight',
      equipment: 'held-finishes',
    },
  },
  {
    kind: 'ground',
    encounter: {
      file: 'combat/roaming/king.json',
      path: ['projection', 'encounter'],
    },
    binding: { any: 1 },
  },
  {
    kind: 'patrol',
    step: 'nalati.patrol',
    rows: 'combat/schedules/night.json',
    looks: 'look/creature-books/a.json',
    herds: 'h',
    external: { value: [] },
  },
]

function admits(stand: unknown): boolean {
  const row = { ...fight, stand }
  return (
    v
      .safeParse(EncountersSchema, [row])
      .issues?.every(
        issue => !issue.path?.some(item => item.key === 'stand'),
      ) ?? true
  )
}

test('each stand kind is admitted on an encounter row', (): void => {
  for (const stand of STANDS) expect(admits(stand), stand.kind).toBe(true)
})

test('a stand refuses an unknown kind or a stray field', (): void => {
  expect(admits({ kind: 'room' })).toBe(false)
  expect(admits({ ...STANDS[2], extra: 1 })).toBe(false)
  expect(admits({ ...STANDS[0], page: { claims: 'c', reward: 'r' } })).toBe(
    false,
  )
})

// HOST-AUDIT HA18 (0.122.2): a patrol's page holds what its `timed.encounters` row held, and its elites what the
// `elite.construct` and `elite.entry` rows held.
const PAGE = {
  owner: 'night',
  draws: 'shapes',
  guest: 'guest',
  weather: 'weather',
  sites: 'sites',
  figures: { rider: 'rider', captain: 'captain', storm: 'rider' },
}
const ELITES = {
  owner: 'elites',
  rows: {},
  admission: 'actors/wildlife.json',
  models: 'trophies',
  program: 'elite.rules',
  ledges: { part: 'crags', anchor: 'ledges' },
  adventure: 'progress',
  body: 'animals',
  rock: { x: 1, z: 2, top: 3 },
  taming: 'riding',
}

test('a patrol stands its page; a page refuses a stray field, a stray storm or bad elite rows', (): void => {
  expect(admits({ ...STANDS[3], page: PAGE })).toBe(true)
  expect(admits({ ...STANDS[3], page: { ...PAGE, extra: 1 } })).toBe(false)
  expect(
    admits({
      ...STANDS[3],
      page: { ...PAGE, figures: { ...PAGE.figures, storm: 'guest' } },
    }),
  ).toBe(false)
  expect(admits({ ...STANDS[3], page: { ...PAGE, elites: ELITES } })).toBe(
    false,
  )
  expect(
    admits({
      ...STANDS[3],
      page: { ...PAGE, elites: { ...ELITES, fight: 'f' } },
    }),
  ).toBe(false)
  expect(admits({ ...STANDS[0], page: PAGE })).toBe(false)
})

const FOLDERS: readonly (readonly [string, string, string])[] = [
  [
    'combat/rooms/any.json',
    'combat/room-entry.json',
    '@wildshard/format/arenaRoomDocument#ArenaRoomDocumentSchema',
  ],
  [
    'combat/fights/any.json',
    'combat/titan-fight.json',
    '@wildshard/format/arenaScriptRows#ArenaScriptFightFileSchema',
  ],
  [
    'combat/fight-geometry/any.json',
    'combat/titan-geometry.json',
    '@wildshard/format/arenaScriptRows#ArenaScriptGeometrySchema',
  ],
  [
    'combat/schedules/any.json',
    'combat/timed-encounters.json',
    '@wildshard/format/encounterRows#TimedEncountersSchema',
  ],
  [
    'combat/roaming/any.json',
    'combat/roaming.json',
    '@wildshard/format/roamingCombat#RoamingCombatSchema',
  ],
]

test('each fight folder takes the old exact name contract, one id deep; the old name went (D32)', (): void => {
  for (const [folder, old, source] of FOLDERS) {
    expect(registeredJsonContract(folder)?.source, folder).toBe(source)
    expect(registeredJsonContract(old), old).toBeUndefined()
    expect(
      PLATFORM_FILE_FAMILIES.find(family => family.pattern.test(folder))
        ?.source,
      folder,
    ).toBe(source)
    expect(
      registeredJsonContract(folder.replace('any.json', 'a/b.json')),
    ).toBeUndefined()
    expect((): void => {
      validateRegisteredJson(folder, { nope: true })
    }).toThrow()
  }
})
