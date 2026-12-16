// oxlint-disable eslint/capitalized-comments, eslint/curly, typescript/explicit-function-return-type, typescript/no-unnecessary-condition, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping, unicorn/no-null -- a test: fixture rows, null cases and inline callbacks
// HOST-AUDIT HA15 (lane ha15-5, 0.119): the page herd is the camps' (`actors/creatures` `herd`): its wildlife rows, its
// crowd body under `look/crowd-bodies/<id>` and the frame it draws in, where a shard declared a `population.wildlife`
// plan row over `actors/sheep.json` and `.bin`. A species row carries its `directed` row and a look book its species
// `program`, the last two things the patrol read from `actors/sheep.json`.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { CreaturesSchema } from './creatures.ts'
import { namedJsonSchema } from './json-schema.ts'
import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'
import { parseRows } from './rows.ts'
import { CrowdBodySchema } from './speciesActorsFile.ts'
import { PackedCreatureLooksSchema } from './speciesLooks.ts'

const CROWD = '@wildshard/format/speciesActorsFile#CrowdBodySchema'
const herd = {
  file: 'actors/wildlife.json',
  crowd: {
    json: 'look/crowd-bodies/sheep.json',
    binary: 'look/crowd-bodies/sheep.bin',
  },
  navSteer: true,
  publish: 'wildlife',
  frame: {
    id: 'engine.population.wildlife',
    after: [],
    before: ['engine.creatures.update'],
  },
}
const creatures = (
  extra: Record<string, unknown>,
): Record<string, unknown> => ({ brains: [], spawns: [], ...extra })

test('HA15: the camps declare their page herd', () => {
  expect(safeParse(CreaturesSchema, creatures({ herd })).output).toMatchObject({
    herd,
  })
  expect(safeParse(CreaturesSchema, creatures({})).output).not.toHaveProperty(
    'herd',
  )
  for (const crowd of [
    { json: 'actors/sheep.json', binary: 'actors/sheep.bin' },
    {
      json: 'look/crowd-bodies/sheep.bin',
      binary: 'look/crowd-bodies/sheep.json',
    },
  ])
    expect(
      safeParse(CreaturesSchema, creatures({ herd: { ...herd, crowd } }))
        .success,
    ).toBe(false)
  expect(
    safeParse(
      CreaturesSchema,
      creatures({ herd: { ...herd, kind: 'population.wildlife' } }),
    ).success,
  ).toBe(false)
})

const page = { slug: 'sheep', hull: null, view: {}, flocks: [] }
const body = {
  page: { world: page, specimen: page },
  draws: [{ file: 'look/crowd-bodies/sheep.bin' }],
  pivots: [[0, 1, 0]],
  parts: ['body'],
  radius: 1.5,
}

test('HA15: look/crowd-bodies/<id> has the crowd body contract', () => {
  const family = (name: string): string | undefined =>
    PLATFORM_FILE_FAMILIES.find(row => row.pattern.test(name))?.source
  expect(registeredJsonContract('look/crowd-bodies/sheep.json')?.source).toBe(
    CROWD,
  )
  expect(family('look/crowd-bodies/sheep.json')).toBe(CROWD)
  expect(() => {
    validateRegisteredJson('look/crowd-bodies/sheep.json', {
      ...body,
      species: {},
    })
  }).toThrow()
  expect(() => registeredJsonContract('look/crowd-bodies/a/b.json')).toThrow(
    'Crowd body JSON requires one bounded platform id',
  )
  expect(family('look/crowd-bodies/.json')).toBeUndefined()
  // a producer's named JSON carries its defining root
  expect(() =>
    namedJsonSchema(CrowdBodySchema, { provenance: true }),
  ).not.toThrow()
})

const mods = {
  speed: 1,
  chargeDist: 1,
  damageTaken: 1,
  chargeDamage: 20,
  relentless: false,
}
const rows = (extra: Record<string, unknown>): Record<string, unknown> => ({
  strikes: [],
  weather: [],
  days: [],
  looks: [],
  compendiums: [],
  loot: [],
  species: [
    {
      id: 'fixture.ghost',
      kind: 'ghost',
      label: 'Ghost',
      aggressive: false,
      lockable: true,
      dims: {
        bodyY: 1.1,
        bodyHalfLen: 0.78,
        bodyRadius: 0.3,
        headRadius: 0.2,
        legLen: 1.08,
        feet: [],
        halfWidth: 0.27,
      },
      variants: [
        {
          id: 'grey',
          label: 'Grey',
          rarity: 'common',
          weight: 1,
          scale: [1, 1],
          hp: 60,
          mods,
        },
      ],
      ...extra,
    },
  ],
})

test('HA15: a species row carries its directed row, a look book its program', () => {
  const directed = {
    signal: 'patrolMotion',
    clock: 'night',
    every: 1,
    target: ['tx', 'tz'],
    motion: ['mx', 'mz'],
    speed: 3,
    turn: 2,
    threshold: 0.5,
    stopDistance: 1,
    look: 4,
    states: ['ride'],
  }
  expect(parseRows(rows({ directed })).species[0]?.directed).toEqual(directed)
  expect(parseRows(rows({})).species[0]).not.toHaveProperty('directed')
  expect(() =>
    parseRows(rows({ directed: { ...directed, extra: 1 } })),
  ).toThrow()
  const book = { poses: {}, rows: [], program: { module: 'species.wasm' } }
  expect(safeParse(PackedCreatureLooksSchema, book).output).toMatchObject({
    program: { module: 'species.wasm' },
  })
  expect(
    safeParse(PackedCreatureLooksSchema, { poses: {}, rows: [] }).output,
  ).not.toHaveProperty('program')
})
