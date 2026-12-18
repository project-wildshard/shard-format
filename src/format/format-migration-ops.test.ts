// oxlint-disable typescript/prefer-readonly-parameter-types, max-lines-per-function -- a test over the corpus export: copies edited, one describe per op family
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import { beforeAll, describe, expect, test } from 'vitest'

import { migrateShardfile, validateMigrated } from './format-migrate.ts'
import {
  drop,
  fill,
  holds,
  map,
  moveSection,
  ops,
  rename,
  renameKind,
} from './format-migration-ops.ts'
import { FORMAT_MIGRATIONS, checkMigrations } from './format-migrations.ts'
import { prepareAssetDecoders } from './shardfile-assets.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

// SHARD-COMPAT FE8: the chain's ops and its registry check, on the made-up CLI product (lifted to 0.1.0.5, unprepared).

type Files = ReadonlyMap<string, Uint8Array>
type Json = Record<string, unknown>

// ZONE-SNAPSHOTS ZS5 (J507): the made-up CLI product (one terrain tile), as
// the chain carried it to 0.1.0.5 before 0.122.0 emptied it; no stored zone. The tests run their own steps only:
// the registry's HA29 repair (0.122.3) would also write this product's start post into every copy they compare.
const CORPUS = new URL('../test/fixtures/cli-fixture-0105/', import.meta.url)
  .pathname
const CURRENT = '0.1.0.6'

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function corpusFiles(): Files {
  const files = new Map<string, Uint8Array>()
  for (const entry of readdirSync(CORPUS, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isDirectory()) {
      const absolute = path.join(entry.parentPath, entry.name)
      files.set(
        path.relative(CORPUS, absolute).split(path.sep).join('/'),
        new Uint8Array(readFileSync(absolute)),
      )
    }
  }
  return files
}

function step(
  id: string,
  apply: (shard: MigratingShard) => void,
  extra: Partial<FormatMigration> = {},
): FormatMigration {
  return { id, to: CURRENT, touches: 'data', affects: [], apply, ...extra }
}

function shardOf(index: Json): MigratingShard {
  return { index, sections: new Map(), mounts: new Map() }
}

function noop(): void {
  // A step that changes nothing.
}

beforeAll(async (): Promise<void> => {
  await prepareAssetDecoders()
})

describe('the chain ops (FE8)', (): void => {
  test('renameKind round-trips to the same bytes, and the copy validates', (): void => {
    // The chain is empty (0.122.0): one step that edits nothing lifts the 0.1.0.5 fixture to the current format
    const plain = migrateShardfile(corpusFiles(), {
      hash: sha256,
      migrations: [
        step('test-lift', (): void => {
          // Edits nothing: the runner writes the version
        }),
      ],
    })
    const there = step(
      'test-hello-greeting',
      renameKind({ from: 'Hello', to: 'Greetings', keys: ['hello'] }),
    )
    const back = step(
      'test-greeting-hello',
      renameKind({ from: 'Greetings', to: 'Hello', keys: ['hello'] }),
    )
    const half = migrateShardfile(corpusFiles(), {
      hash: sha256,
      migrations: [there],
    })
    expect(
      new TextDecoder().decode(half.files.get('sections/ui/strings.json')),
    ).toContain('"Greetings"')
    const round = migrateShardfile(corpusFiles(), {
      hash: sha256,
      migrations: [there, back],
    })
    expect(round.digest).toBe(plain.digest)
    expect(
      validateMigrated(round.files, { hash: sha256, judged: 'stored' }).index
        .formatVersion,
    ).toBe(CURRENT)
  })

  test('moveSection moves payload, row and path together and back again', (): void => {
    // The chain is empty (0.122.0): one step that edits nothing lifts the 0.1.0.5 fixture to the current format
    const plain = migrateShardfile(corpusFiles(), {
      hash: sha256,
      migrations: [
        step('test-lift', (): void => {
          // Edits nothing: the runner writes the version
        }),
      ],
    })
    const away = moveSection({
      from: 'actors/crowds',
      to: 'actors/crowd',
      schema: 'wildshard:actors/crowd@1',
    })
    const home = moveSection({
      from: 'actors/crowd',
      to: 'actors/crowds',
      schema: 'wildshard:actors/crowds@1',
    })
    const shard: MigratingShard = {
      index: {
        sections: [
          {
            name: 'actors/crowds',
            path: 'sections/actors/crowds.json',
            schema: 'wildshard:actors/crowds@1',
          },
        ],
      },
      sections: new Map<string, unknown>([['actors/crowds', { rows: [] }]]),
      mounts: new Map(),
    }
    away(shard)
    expect([...shard.sections.keys()]).toEqual(['actors/crowd'])
    expect(shard.index['sections']).toEqual([
      {
        name: 'actors/crowd',
        path: 'sections/actors/crowd.json',
        schema: 'wildshard:actors/crowd@1',
      },
    ])
    const round = migrateShardfile(corpusFiles(), {
      hash: sha256,
      migrations: [step('test-move', ops(away, home))],
    })
    expect(round.digest).toBe(plain.digest)
  })

  test('rename keeps key order, drop, fill and map edit the addressed objects', (): void => {
    const shard = shardOf({ rows: [{ one: 1, old: 2, gone: 3 }, { two: 4 }] })
    ops(
      rename({ index: true }, ['rows', '*'], { from: 'old', to: 'now' }),
      fill({ index: true }, ['rows', '*'], { key: 'tags', value: [] }),
      drop({ index: true }, ['rows', '*'], 'gone'),
      map({ index: true }, ['rows', '*'], {
        key: 'two',
        change: (value: unknown): unknown => Number(value) * 2,
      }),
    )(shard)
    expect(JSON.stringify(shard.index)).toBe(
      JSON.stringify({
        rows: [
          { one: 1, now: 2, tags: [] },
          { two: 8, tags: [] },
        ],
      }),
    )
    expect(holds({ index: true }, ['rows', '*'], 'old')(shard)).toBe(false)
    expect((): void => {
      rename({ index: true }, [], { from: 'one', to: 'two' })(
        shardOf({ one: 1, two: 2 }),
      )
    }).toThrow('both are set')
  })

  test('a step that touches files leaves the author preparation stale', (): void => {
    const files = migrateShardfile(corpusFiles(), {
      hash: sha256,
      migrations: [step('test-files', noop, { touches: 'files' })],
    })
    expect(files.preparation).not.toBe('author')
  })
})

describe('the registry check (FE8)', (): void => {
  test('the shipped registry passes', (): void => {
    expect((): void => {
      checkMigrations(FORMAT_MIGRATIONS)
    }).not.toThrow()
  })

  test('refuses a repeat, an unknown version, a step out of order and a save step with no save migration', (): void => {
    const cases: readonly (readonly [readonly FormatMigration[], string])[] = [
      [[step('a', noop), step('a', noop)], 'registered twice'],
      [[step('a', noop, { to: '0.9.0.0' })], 'no format version'],
      [
        [
          step('a', noop, { to: '0.1.0.2' }),
          step('b', noop, { to: '0.1.0.1' }),
        ],
        'out of version order',
      ],
      [[step('a', noop, { affects: ['save'] })], 'without a save migration'],
    ]
    for (const [migrations, message] of cases) {
      expect((): void => {
        checkMigrations(migrations)
      }).toThrow(message)
    }
    expect((): unknown =>
      migrateShardfile(corpusFiles(), {
        hash: sha256,
        migrations: [step('a', noop), step('a', noop)],
      }),
    ).toThrow('registered twice')
  })
})
