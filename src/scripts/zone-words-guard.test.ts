// HOST-AUDIT HA3 and HA5: the format's zone-words guard counts zone names in source and in paths.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  judge,
  zonePathOffenders,
  zoneWordCount,
  zoneWordOffenders,
} from './zone-words-guard.mjs'

test('a zone name counts split on case, kebab and snake; a longer word does not', (): void => {
  assert.equal(zoneWordCount('fooPineBar nine-dragon sky_reach'), 3)
  assert.equal(zoneWordCount('spine pines sky dragon reach'), 0)
  assert.equal(zoneWordCount('Signal Dunes and Mirror\n// Salt'), 2)
})

test('scope is source and docs: no tests, fixtures, locks or corpus data', (): void => {
  const text: Record<string, string> = {
    'src/format/a.ts': '// Pine and Nalati',
    'src/format/a.test.ts': 'pine',
    'src/format/a.golden.json': 'pine',
    'src/test/fixtures/e.json': 'pine',
    'src/format/lock/a.json': 'pine',
    'src/scripts/b.mjs': 'pine',
    'docs/f.md': 'Driftwood',
    'corpus/usage.json': 'pine',
    'packages/wire/src/d.ts': 'brasscap',
    'packages/wire/bench/g.md': 'brasscap',
  }
  assert.deepEqual(
    zoneWordOffenders({
      paths: Object.keys(text),
      read: (path: string): string => text[path] ?? '',
    }),
    {
      'docs/f.md': 1,
      'packages/wire/src/d.ts': 1,
      'src/format/a.ts': 2,
      'src/scripts/b.mjs': 1,
    },
  )
})

test('a path names a zone outside project/ and a product mount segment', (): void => {
  assert.deepEqual(
    zonePathOffenders([
      'corpus/exports/brasscap-mesa.pin.json',
      'project/journal/pine.md',
      'corpus/exports/mesa/mounts/shardfiles/brasscap-mesa/discovery.json',
      'src/test/fixtures/sail-rev4.json',
    ]),
    ['corpus/exports/brasscap-mesa.pin.json'],
  )
})

test('the baseline only shrinks', (): void => {
  assert.deepEqual(judge({ 'a.ts': 2 }, { 'a.ts': 1 }).added, [
    'a.ts (2, baseline 1)',
  ])
  assert.deepEqual(judge({}, { 'a.ts': 1 }).shrunk, ['a.ts'])
})
