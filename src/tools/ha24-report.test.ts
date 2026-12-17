import assert from 'node:assert/strict'
import { test } from 'node:test'

import { done, ha24Report, reportLines } from './ha24-report.ts'
import { rowOf } from './ha24-rows.ts'
import { productFacts } from './one-way-products.ts'

import type { ProductFacts } from './one-way-products.ts'
import type { SourceFile } from './one-way-source.ts'

// HOST-AUDIT HA24: the done-when report. A one-user name is listed with the row that removes it; the template may use
// no name of its own; a fresh product may add no name the pins lack.

function json(path: string, data: unknown): SourceFile {
  return { path, text: JSON.stringify(data) }
}
interface Names {
  readonly kinds?: readonly string[]
  readonly sections?: readonly string[]
  readonly files?: readonly unknown[]
}
function shard(slug: string, names: Readonly<Names> = {}): ProductFacts {
  const { kinds = [], sections = [], files = [] } = names
  return productFacts(slug, [
    json('shard.json', { identity: { slug, name: slug }, files }),
    json('sections/world/terrain.json', {}),
    ...sections.map((name: string): SourceFile =>
      json(`sections/${name}.json`, {}),
    ),
    json('sections/client/plan.json', {
      features: [
        { kind: 'world.scenes' },
        ...kinds.map((kind: string): unknown => ({ kind })),
      ],
    }),
  ])
}
const WATER = {
  kind: 'json',
  name: 'world/waters/main.json',
  jsonSchema: {
    $comment: '@wildshard/format/waterWorld#WaterWorldSchema',
  },
}

test('names the row that removes each one-user name', (): void => {
  assert.equal(rowOf('kinds', 'world.forest-page'), 'HA12')
  assert.equal(rowOf('sections', 'models/island-library'), 'HA11')
  assert.equal(rowOf('hosts', 'riding.hunt'), 'HA17')
  assert.equal(
    rowOf(
      'families',
      String.raw`^world\/island\/plan-(?:phone|desktop)\.json$`,
    ),
    'HA13',
  )
  assert.equal(rowOf('kinds', 'portal.ride'), 'KEEP?')
  assert.equal(rowOf('kinds', 'world.scenes'), 'no row')
})

test('shared names close it; a one-user name keeps it open', (): void => {
  const shared = [shard('mossgate'), shard('two')]
  assert.ok(done(ha24Report('e', shared, { template: 'mossgate' })))
  const open = ha24Report(
    'e',
    [
      ...shared,
      shard('pine-hollow', {
        kinds: ['world.forest-page'],
        sections: ['world/physics'],
      }),
    ],
    { template: 'mossgate' },
  )
  assert.ok(!done(open))
  assert.deepEqual(
    open.left.map((row): string => `${row.row} ${row.name} ${row.user}`),
    ['HA12 world/physics pine-hollow', 'HA12 world.forest-page pine-hollow'],
  )
  assert.match(reportLines(open).at(-1) ?? '', /2 names left/u)
})

test('a KEEP candidate is listed apart and does not hold it open', (): void => {
  const report = ha24Report(
    'e',
    [
      shard('mossgate'),
      shard('two'),
      shard('nine', { kinds: ['portal.ride'] }),
    ],
    { template: 'mossgate' },
  )
  assert.equal(report.left.length, 0)
  assert.deepEqual(
    report.keep.map((row): string => row.name),
    ['portal.ride'],
  )
  assert.ok(done(report))
})

test('the template may use no name of its own', (): void => {
  const report = ha24Report(
    'e',
    [shard('mossgate', { kinds: ['world.forest-page'] }), shard('two')],
    { template: 'mossgate' },
  )
  assert.deepEqual(
    report.template.alone.map((row): string => row.name),
    ['world.forest-page'],
  )
  assert.ok(!done(report))
})

test('a fresh product may add no name the pins lack, families included', (): void => {
  const pins = [shard('mossgate'), shard('two')]
  const clean = ha24Report('e', pins, {
    template: 'mossgate',
    fresh: shard('fresh'),
  })
  assert.ok(done(clean))
  const added = ha24Report('e', pins, {
    template: 'mossgate',
    fresh: shard('fresh', {
      kinds: ['view.new'],
      sections: ['world/new'],
      files: [WATER],
    }),
  })
  assert.deepEqual(
    added.fresh?.added.map((row): string => `${row.field} ${row.name}`),
    [
      'sections world/new',
      'kinds view.new',
      // HOST-AUDIT HA13 (lane gaps-2): the world/waters/<id> family; its exact world/water.json went at the delete
      String.raw`families ^world\/waters\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$`,
    ],
  )
  assert.ok(!done(added))
})
