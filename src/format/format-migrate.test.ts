// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion, import/max-dependencies, max-lines-per-function, unicorn/max-nested-calls -- a test over the corpus export: its rows read from JSON, copies edited
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import { beforeAll, describe, expect, test } from 'vitest'

import { migrateShardfile, validateMigrated } from './format-migrate.ts'
import { versionBelow } from './format-migrations.ts'
import { assembleOutputShardfile, parseOutputIndex } from './outputIndex.ts'
import { preparationSpecOf } from './preparation-spec.ts'
import { asWrittenIdentity } from './save-revision.ts'
import { prepareAssetDecoders } from './shardfile-assets.ts'
import { readCanonicalJson } from './shardfileValidation.ts'
import { parseOutputLineageIndex } from './stateLineage.ts'
import { validationSourceBytes } from './validationReceipt.ts'
import { SHARDFILE_VERSION } from './version.ts'

import type { FormatMigration } from './format-migrations.ts'

// SHARD-COMPAT CP1: the chain on the made-up CLI product (format `0.1.0.1`, the floor since FORMAT-PRUNE FP24, unprepared).

type Files = ReadonlyMap<string, Uint8Array>
type Json = Record<string, unknown>

// ZONE-SNAPSHOTS ZS5 (J507): the made-up CLI product (format 0.1.0.1, one terrain
// tile) is the old original this chain carries forward; no stored zone.
const CORPUS = new URL('../test/fixtures/cli-fixture/', import.meta.url)
  .pathname
// The same product as the chain carried it to 0.1.0.5 before 0.122.0 emptied it: a step to the current format runs on it.
const LIFTED = new URL('../test/fixtures/cli-fixture-0105/', import.meta.url)
  .pathname

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function corpusFiles(root: string = CORPUS): Files {
  const files = new Map<string, Uint8Array>()
  for (const entry of readdirSync(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isDirectory()) {
      const absolute = path.join(entry.parentPath, entry.name)
      files.set(
        path.relative(root, absolute).split(path.sep).join('/'),
        new Uint8Array(readFileSync(absolute)),
      )
    }
  }
  return files
}

function json(files: Files, name: string): Json {
  return readCanonicalJson(files.get(name) ?? new Uint8Array()) as Json
}

beforeAll(async (): Promise<void> => {
  await prepareAssetDecoders()
})

describe('the migration chain', (): void => {
  test('the declared source hash is what the runner recomputes', (): void => {
    const files = corpusFiles(),
      index = json(files, 'shard.json'),
      sections = new Map<string, unknown>()
    for (const row of index['sections'] as Json[]) {
      sections.set(String(row['name']), json(files, String(row['path'])))
    }
    expect(
      sha256(
        validationSourceBytes(
          asWrittenIdentity(
            assembleOutputShardfile(index, sections),
            index['formatVersion'],
          ),
        ),
      ),
    ).toBe((index['build'] as Json)['sourceHash'])
  })

  test('FP24: the chain starts at the floor, and a two-part original is below it', (): void => {
    const original = corpusFiles()
    const twoPart = new Map(original).set(
      'shard.json',
      new TextEncoder().encode(
        new TextDecoder()
          .decode(original.get('shard.json'))
          .replace('"version":"0.1.0.1"', '"version":"0.1"'),
      ),
    )
    expect((): unknown => migrateShardfile(twoPart, { hash: sha256 })).toThrow(
      'below the floor 0.1.0.1',
    )
  })

  // The runner's own behaviour, on no steps: the registry's one repair (HA29, 0.122.3) would write this made-up
  // product's start post.
  test('twice equals once, and the chain is deterministic', (): void => {
    const none = { hash: sha256, migrations: [] }
    const once = migrateShardfile(corpusFiles(), none)
    const again = migrateShardfile(corpusFiles(), none)
    const twice = migrateShardfile(once.files, none)
    expect(twice.applied).toEqual([])
    expect(twice.files).toBe(once.files)
    expect(twice.digest).toBe(once.digest)
    expect(again.digest).toBe(once.digest)
    expect(again.chainId).toBe(once.chainId)
  })

  test('a corrupt section is refused before any step runs', (): void => {
    const files = new Map(corpusFiles())
    const [section] = json(files, 'shard.json')['sections'] as Json[]
    const file = String(section?.['path'])
    files.set(file, new TextEncoder().encode('{}\n'))
    let ran = false
    const spy: FormatMigration = {
      id: 'spy',
      to: SHARDFILE_VERSION,
      touches: 'data',
      affects: [],
      apply: (): void => {
        ran = true
      },
    }
    expect((): unknown =>
      migrateShardfile(files, { hash: sha256, migrations: [spy] }),
    ).toThrow(`Original hash or size mismatch: ${file}`)
    expect(ran).toBe(false)
  })

  test('an unlisted file, a newer format and a below-floor format are refused', (): void => {
    const extra = new Map(corpusFiles()).set('stray.json', new Uint8Array())
    expect((): unknown => migrateShardfile(extra, { hash: sha256 })).toThrow(
      'Unlisted original file: stray.json',
    )
    expect((): unknown =>
      migrateShardfile(corpusFiles(), { hash: sha256, to: '0.0' }),
    ).toThrow('newer than the reader')
  })

  test('a section edit rebuilds the inventory and the source hash', (): void => {
    const edit: FormatMigration = {
      id: 'test-edit',
      to: SHARDFILE_VERSION,
      touches: 'data',
      affects: [],
      apply: (shard): void => {
        const [name] = shard.sections.keys()
        shard.sections.set(name ?? '', shard.sections.get(name ?? ''))
      },
    }
    const migrated = migrateShardfile(corpusFiles(LIFTED), {
      hash: sha256,
      migrations: [edit],
    })
    expect(migrated.applied).toEqual(['test-edit'])
    expect(migrated.to).toBe(SHARDFILE_VERSION)
    const { index } = validateMigrated(migrated.files, {
      hash: sha256,
      judged: 'stored',
    })
    // CP14 (FP25): the copy names its format in formatVersion, with no version and no layout marker.
    expect(index.formatVersion).toBe(SHARDFILE_VERSION)
    expect(index.version).toBeUndefined()
    expect(index.schemas).toBeUndefined()
    // FP4: the last always-empty index field goes too.
    expect(index.requires.capabilities).toBeUndefined()
  })

  test('a step runs on every file below its version and on none at it', (): void => {
    expect(versionBelow('0.1.0.1', '0.1.0.1')).toBe(false)
    expect(versionBelow('0.1.0.2', '0.1.0.1')).toBe(false)
    expect(versionBelow('0.1.0.1', '0.1.0.2')).toBe(true)
  })

  test('a prepared lineage index parses (stateLineage takes 0.3)', (): void => {
    const index = json(corpusFiles(), 'shard.json')
    expect(
      parseOutputLineageIndex({ ...index, sdk: '0.3' }).identity.slug,
    ).toBe('cli-fixture')
  })
})

describe('the preparation marker (PR4)', (): void => {
  test('older formats keep sdk, and the spec reads back through the format', (): void => {
    const original = json(corpusFiles(), 'shard.json')
    expect((): unknown =>
      parseOutputIndex({ ...original, preparation: 3 }),
    ).toThrow('has no preparation field')
    expect(preparationSpecOf({ sdk: '0.3' })).toBe(3)
    expect(preparationSpecOf({ sdk: '0.2' })).toBeUndefined()
    expect(preparationSpecOf({ preparation: 4 })).toBe(4)
  })
})

describe('requires.engine (FP47b)', (): void => {
  test('0.1.0.6 admits an engine floor and an older format refuses it', (): void => {
    const lift: FormatMigration = {
      id: 'test-lift',
      to: SHARDFILE_VERSION,
      touches: 'data',
      affects: [],
      apply: (): void => {
        // Edits nothing: the runner writes the version
      },
    }
    const copy = migrateShardfile(corpusFiles(LIFTED), {
      hash: sha256,
      migrations: [lift],
    })
    const index = json(copy.files, 'shard.json')
    const requires = { ...(index['requires'] as Json), engine: '0.1.83' }
    expect(index['formatVersion']).toBe(SHARDFILE_VERSION)
    expect(parseOutputIndex({ ...index, requires }).requires.engine).toBe(
      '0.1.83',
    )
    expect((): unknown =>
      parseOutputIndex({ ...index, formatVersion: '0.1.0.5', requires }),
    ).toThrow('Format 0.1.0.5 carries no requires.engine')
  })
})

// Format 0.122.3: an in-place repair runs where its `repairs` finds the old shape, on a file at or below its `to`, and
// leaves the version as it was; where nothing needs it, it does not run.
test('an in-place repair mends a file below it without moving its version', (): void => {
  let runs = 0
  const repair = (needed: boolean): FormatMigration => ({
    id: needed ? 'test-in-place' : 'test-in-place-idle',
    to: '0.1.0.6',
    touches: 'data',
    affects: [],
    inPlace: true,
    repairs: (): boolean => needed,
    apply: (): void => {
      runs += 1
    },
  })
  const lifted = corpusFiles(LIFTED)
  const mended = migrateShardfile(lifted, {
    hash: sha256,
    migrations: [repair(true)],
  })
  expect([runs, mended.applied, mended.to]).toEqual([
    1,
    ['test-in-place'],
    '0.1.0.5',
  ])
  const idle = migrateShardfile(lifted, {
    hash: sha256,
    migrations: [repair(false)],
  })
  expect([runs, idle.applied, idle.to]).toEqual([1, [], '0.1.0.5'])
})
