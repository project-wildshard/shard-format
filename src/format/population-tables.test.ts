// oxlint-disable typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- a test: fixture rows, null cases and inline callbacks
// HOST-AUDIT HA15 (lane ha15-6, 0.119): the population table. A shard's page wildlife rows (its packs, herds, flocks,
// mountables, foragers, relations and trample) live under `actors/populations/<id>`, and the habitat its population reads
// (the trees, their tops, the ledges, the foragers' continuation) under `world/habitats/<id>`, where a shard shipped them
// as `actors/wildlife.json` and `sim/population-metadata.json`. Rows name them as before: the camps' `herd.file`, an elite
// entry's `admission`, the bake's `owners`. The patrol host row's `actors` (the species book) is optional: a patrol whose
// species rows carry `directed` and whose look book carries `program` reads no species book.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeAssemblySchema } from './nativeAssembly.ts'
import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

const WILDLIFE = '@wildshard/format/wildlifePopulation#WildlifePopulationSchema'
const HABITAT =
  '@wildshard/format/populationEnvironment#PopulationHabitatSchema'
const family = (name: string): string | undefined =>
  PLATFORM_FILE_FAMILIES.find(row => row.pattern.test(name))?.source

test("HA15: actors/populations/<id> has the wildlife table's contract", () => {
  for (const name of [
    'actors/populations/grasslands.json',
    'actors/populations/any-1.json',
    'actors/wildlife.json',
  ]) {
    expect(registeredJsonContract(name)?.source, name).toBe(WILDLIFE)
    expect(family(name), name).toBe(WILDLIFE)
  }
  expect(() => {
    validateRegisteredJson('actors/populations/grasslands.json', {
      kinds: 'none',
    })
  }).toThrow()
  expect(() => registeredJsonContract('actors/populations/a/b.json')).toThrow(
    'Population table JSON requires one bounded platform id',
  )
  expect(family('actors/populations/.json')).toBeUndefined()
})

test("HA15: world/habitats/<id> has the population habitat's contract", () => {
  const habitat = {
    trees: [[1, 2, 0.5]],
    tops: [4],
    ledges: [],
    marmots: { cells: [] },
  }
  for (const name of [
    'world/habitats/grasslands.json',
    'world/habitats/any-1.json',
    'sim/population-metadata.json',
  ]) {
    expect(registeredJsonContract(name)?.source, name).toBe(HABITAT)
    expect(family(name), name).toBe(HABITAT)
  }
  expect(() => {
    validateRegisteredJson('world/habitats/grasslands.json', {
      ...habitat,
      tops: [],
    })
  }).toThrow()
  expect(() => registeredJsonContract('world/habitats/a/b.json')).toThrow(
    'Habitat JSON requires one bounded platform id',
  )
  expect(family('world/habitats/.json')).toBeUndefined()
})

const patrol = (extra: object): object => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  features: [
    {
      host: 'encounter.patrol',
      step: 'z.patrol',
      rows: 'combat/timed-encounters.json',
      looks: 'look/creature-books/z.json',
      herds: 'herds',
      external: { value: [] },
      ...extra,
    },
  ],
})

test('HA15: a patrol host row may name no species book', () => {
  const read = (extra: object): unknown =>
    safeParse(NativeAssemblySchema, patrol(extra)).output
  expect(read({ actors: 'actors/sheep.json' })).toMatchObject({
    features: [{ actors: 'actors/sheep.json' }],
  })
  expect(safeParse(NativeAssemblySchema, patrol({})).success).toBe(true)
  expect(read({})).toMatchObject({ features: [{ host: 'encounter.patrol' }] })
  expect((read({}) as { features: object[] }).features[0]).not.toHaveProperty(
    'actors',
  )
})
