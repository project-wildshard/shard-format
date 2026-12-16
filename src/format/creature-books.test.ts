// oxlint-disable eslint/id-length, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping, unicorn/no-null -- a test: fixture rows, null cases and inline callbacks
// HOST-AUDIT HA15 (lane ha15-4, 0.119): a packed creature look book carries its rows' skeleton bones, lives under
// `look/creature-books/<id>`, and a species row names it (`book`), so a world poses a kind's contact joints from the
// look book alone, where a shard shipped them in its own species book (`actors/sheep.json`) and `actors/species-looks`.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'
import { parseRows } from './rows.ts'
import { PackedCreatureLooksSchema } from './speciesLooks.ts'

const LOOKS = '@wildshard/format/speciesLooks#PackedCreatureLooksSchema'
const bones = [
  { name: 'body', parent: null, pos: [0, 1.1, -0.05] },
  { name: 'head', parent: 'body', pos: [0, 1.74, 1.1] },
]
const book = (skeletons?: unknown): Record<string, unknown> => ({
  poses: {},
  rows: [
    {
      id: 'look.fixture.horse',
      species: 'species.fixture.horse',
      kind: 'horse',
      skeleton: 'horse.v1',
      sockets: [],
      clips: [],
    },
  ],
  ...(skeletons === undefined ? {} : { skeletons }),
})
const many = Array.from({ length: 33 }, (_, i) => ({
  name: `b${i}`,
  parent: null,
  pos: [0, 0, 0],
}))

test("HA15: a look book carries its skeletons' bones", () => {
  expect(
    safeParse(PackedCreatureLooksSchema, book({ 'horse.v1': bones })).output,
  ).toMatchObject({ skeletons: { 'horse.v1': bones } })
  expect(
    safeParse(PackedCreatureLooksSchema, book()).output,
  ).not.toHaveProperty('skeletons')
  expect(
    safeParse(
      PackedCreatureLooksSchema,
      book({ 'horse.v1': [{ name: 'body', parent: null, pos: [0, 1] }] }),
    ).success,
  ).toBe(false)
  expect(
    safeParse(PackedCreatureLooksSchema, book({ 'horse.v1': [] })).success,
  ).toBe(false)
  expect(
    safeParse(PackedCreatureLooksSchema, book({ 'horse.v1': many })).success,
  ).toBe(false)
})

test("HA15: look/creature-books/<id> has the look book's contract", () => {
  const family = (name: string): string | undefined =>
    PLATFORM_FILE_FAMILIES.find(row => row.pattern.test(name))?.source
  for (const name of [
    'look/creature-books/grasslands.json',
    'look/creature-books/any-1.json',
  ]) {
    expect(registeredJsonContract(name)?.source, name).toBe(LOOKS)
    expect(family(name), name).toBe(LOOKS)
  }
  expect(() => {
    validateRegisteredJson(
      'look/creature-books/grasslands.json',
      book({ 'horse.v1': bones }),
    )
  }).not.toThrow()
  expect(() => {
    validateRegisteredJson('look/creature-books/grasslands.json', {
      rows: 'none',
    })
  }).toThrow()
  expect(() => registeredJsonContract('look/creature-books/a/b.json')).toThrow(
    'Creature look book JSON requires one bounded platform id',
  )
  expect(family('look/creature-books/.json')).toBeUndefined()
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
      id: 'fixture.horse',
      kind: 'horse',
      label: 'Horse',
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
          id: 'bay',
          label: 'Bay',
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

test('HA15: a species row names its look book', () => {
  expect(
    parseRows(rows({ book: 'look/creature-books/grasslands.json' })).species[0]
      ?.book,
  ).toBe('look/creature-books/grasslands.json')
  expect(parseRows(rows({})).species[0]).not.toHaveProperty('book')
  expect(() => parseRows(rows({ book: 'actors/species-looks.json' }))).toThrow()
})
