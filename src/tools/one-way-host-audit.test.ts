import assert from 'node:assert/strict'
import { test } from 'node:test'

import { countRises } from './one-way-counts.ts'
import { productCounts, productFacts } from './one-way-products.ts'
import { zoneNounCount, zoneNounNames } from './one-way-zone-nouns.ts'

import type { ProductFacts } from './one-way-products.ts'
import type { SourceFile } from './one-way-source.ts'

// HOST-AUDIT HA1: the five one-user counters. A planted one-user name raises only its own counter, which is what turns
// format CI red (one-way.test.ts compares today's pins with the baseline through countRises).

function json(path: string, data: unknown): SourceFile {
  return { path, text: JSON.stringify(data) }
}
const MEADOW = {
  kind: 'json',
  name: 'world/population-fields/grasslands.json',
  jsonSchema: {
    $comment: '@wildshard/format/populationEnvironment#PopulationFieldSchema',
  },
}
// HOST-AUDIT HA13 (lane ha13): the meadow's field is world/population-fields/<id> (its exact name is deleted)
const MEADOW_FAMILY = String.raw`^world\/population-fields\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$`
const SERVER_FAMILY = String.raw`^server\/[a-z0-9][a-z0-9.-]*\.json$`
const SERVER_ROWS = {
  kind: 'json',
  name: 'server/habitat.json',
  schema: '@wildshard/format/nativeAssembly#NativeAssemblyDataSchema',
}
function shard(
  slug: string,
  extra: readonly SourceFile[],
  named: readonly unknown[] = [],
): ProductFacts {
  // A product's first file of a name is the one read, so a planted file shadows the shared one.
  return productFacts(slug, [
    ...extra,
    json('shard.json', {
      identity: { slug, name: `${slug} name` },
      files: [{ kind: 'glb', name: 'models/a.glb' }, ...named],
      admission: { server: [SERVER_ROWS] },
    }),
    json('sections/world/terrain.json', {}),
    json('sections/client/plan.json', {
      features: [{ kind: 'world.scenes' }, { kind: 'audio.cues' }],
    }),
  ])
}
const shared = [shard('one', []), shard('two', [])]
const before = productCounts(shared)

test('two shards that share every name have no one-user name', (): void => {
  assert.equal(before['products.single-shard-page-features'], 0)
  assert.equal(before['products.single-shard-sections'], 0)
  assert.equal(before['products.single-shard-file-families'], 0)
})

test('a planted one-user kind turns the ceiling red, world.* and view.* included (S54)', (): void => {
  for (const kind of ['world.forest-page', 'view.rig', 'page.life']) {
    const planted = productCounts([
      ...shared,
      shard('three', [
        json('sections/client/plan.json', { features: [{ kind }] }),
      ]),
    ])
    assert.deepEqual(countRises(before, planted), [
      'products.single-shard-page-features: 0 -> 1',
    ])
  }
})

test('a planted one-user section turns only its counter red', (): void => {
  const planted = productCounts([
    shard('one', [json('sections/look/keyed-sky.json', {})]),
    shard('two', []),
  ])
  assert.deepEqual(countRises(before, planted), [
    'products.single-shard-sections: 0 -> 1',
  ])
  const second = productCounts([
    shard('one', [json('sections/look/keyed-sky.json', {})]),
    shard('two', [json('sections/look/keyed-sky.json', {})]),
  ])
  assert.deepEqual(countRises(before, second), [])
})

test('a planted one-user named-file family turns only its counter red', (): void => {
  const one = shard('one', [], [MEADOW])
  assert.deepEqual(one.families.toSorted(), [SERVER_FAMILY, MEADOW_FAMILY])
  const planted = productCounts([one, shard('two', [])])
  assert.deepEqual(countRises(before, planted), [
    'products.single-shard-file-families: 0 -> 1',
  ])
  const unregistered = shard(
    'one',
    [],
    [{ ...MEADOW, jsonSchema: { $comment: 'some/other#Schema' } }],
  )
  assert.deepEqual(unregistered.families, [SERVER_FAMILY])
})

const names = ['pine-hollow', 'Pine Hollow', 'far-reach', 'Sky Reach']
const format = [
  {
    path: 'src/format/farTiles.ts',
    text: 'export const FarImpostorSchema = 1\nexport const SKY_PRESET = 2\n',
  },
  {
    path: 'src/format/families.ts',
    text: String.raw`{ pattern: /^world\/weather\.json$/u, schema }`,
  },
  { path: 'src/format/hollow.test.ts', text: 'export const PineTest = 1' },
]

test('a generic word of a zone name counts only beside another of its words', (): void => {
  assert.deepEqual(zoneNounNames(format, names), [])
  const reach = [
    ...format,
    { path: 'src/format/b.ts', text: 'export { thing as FarReachRows }' },
  ]
  assert.deepEqual(zoneNounNames(reach, names), ['export FarReachRows'])
})

test('a planted zone noun in a module, export or file pattern turns the counter red', (): void => {
  const baseline = { 'format.zone-noun-names': zoneNounCount(format, names) }
  const plants = [
    { path: 'src/format/pineCabins.ts', text: 'const a = 1' },
    { path: 'src/format/a.ts', text: 'export interface HollowRows {}' },
    {
      path: 'src/format/a.ts',
      text: String.raw`{ pattern: /^world\/kurgan\.json$/u }`,
    },
  ]
  for (const plant of plants) {
    assert.deepEqual(
      countRises(baseline, {
        'format.zone-noun-names': zoneNounCount([...format, plant], names),
      }),
      ['format.zone-noun-names: 0 -> 1'],
    )
  }
})
