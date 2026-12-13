// oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, max-lines-per-function, max-statements, import/max-dependencies, unicorn/consistent-function-scoping, max-lines -- a test over the CLI product: rows read from JSON, copies edited, its steps built beside the shard they pad
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import { expect, test } from 'vitest'

import { SHARDFILE_ADMISSION_LIMITS } from './admissionLimits.ts'
import { readJson, readSections, record } from './format-migrate-inventory.ts'
import { migrateShardfile } from './format-migrate.ts'
import { daySky } from './format-migration-day.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { spawnPosts } from './format-migration-places.ts'
import { seaSwell } from './format-migration-water.ts'
import { FORMAT_MIGRATIONS } from './format-migrations.ts'
import { validationSourceBytes } from './validationReceipt.ts'
import { SHARDFILE_VERSION } from './version.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

// The byte-cap fix: the fit gate measures the copy the chain will write, and the runner checks each repair on the
// shard as the steps before it left it, so one pass at the cap does what two would.

type Json = Record<string, unknown>

const CAP = SHARDFILE_ADMISSION_LIMITS.sourceBytes
const HASH = '0'.repeat(64)
const OLD_A = 'a'.repeat(64)

function bytesOf(value: unknown): number {
  return validationSourceBytes(value).length
}

const GROWN = { text: 'x'.repeat(100_000) }
const JOINED = { text: 'y' }

/** An index listing section `a` at its old one-byte size, in a pack, with `filler` to set its size. */
function oldIndex(filler: number): Json {
  return {
    filler: 'f'.repeat(filler),
    sections: [
      {
        name: 'a',
        path: 'sections/a.json',
        schema: 'wildshard:a@1',
        hash: OLD_A,
        bytes: 1,
      },
    ],
    packs: [
      {
        path: `blobs/pack/${'p'.repeat(64)}.pack`,
        hash: 'p'.repeat(64),
        bytes: 1,
        entries: [{ hash: OLD_A, offset: 0, bytes: 1 }],
      },
    ],
  }
}

/** The same index as the rebuild writes it once `a` grew and `b` joined. */
function rebuiltIndex(filler: number): Json {
  const grown = bytesOf(GROWN)
  return {
    filler: 'f'.repeat(filler),
    sections: [
      {
        name: 'a',
        path: 'sections/a.json',
        schema: 'wildshard:a@1',
        hash: HASH,
        bytes: grown,
      },
      {
        name: 'b',
        path: 'sections/b.json',
        schema: 'wildshard:b@1',
        hash: HASH,
        bytes: bytesOf(JOINED),
      },
    ],
    packs: [
      {
        path: `blobs/pack/${HASH}.pack`,
        hash: HASH,
        bytes: grown,
        entries: [{ hash: HASH, offset: 0, bytes: grown }],
      },
    ],
  }
}

test('a row an earlier step rewrote counts at its rebuilt width, packs too, and the index fits at the cap', (): void => {
  const atCap = CAP - bytesOf(rebuiltIndex(0))
  expect(bytesOf(rebuiltIndex(atCap))).toBe(CAP)
  const sections = new Map<string, unknown>([['a', GROWN]])
  expect(
    fitsSourceBytes({ index: oldIndex(atCap), sections }, 'b', JOINED),
  ).toBe(true)
  // One byte past: the old gate read `a` and its pack at one byte and let it through.
  expect(
    fitsSourceBytes({ index: oldIndex(atCap + 1), sections }, 'b', JOINED),
  ).toBe(false)
  // The shard it measured is left as it was.
  expect(sections.has('b')).toBe(false)
})

test('a field the chain mends away counts as it will be written', (): void => {
  const index = (filler: number, requires: Json): Json => ({
    filler: 'f'.repeat(filler),
    requires,
    sections: [],
  })
  const B_ROW = {
    name: 'b',
    path: 'sections/b.json',
    schema: 'wildshard:b@1',
    hash: HASH,
    bytes: bytesOf(JOINED),
  }
  const atCap =
    CAP - bytesOf({ ...index(0, { engine: '1' }), sections: [B_ROW] })
  const shard = {
    index: index(atCap, { engine: '1', sdk: '0.3' }),
    sections: new Map<string, unknown>(),
  }
  // As it stands the index is over the cap; `requires.sdk` is a deleted field the copy drops, so it fits.
  expect(bytesOf({ ...shard.index, sections: [B_ROW] })).toBeGreaterThan(CAP)
  expect(fitsSourceBytes(shard, 'b', JOINED)).toBe(true)
  expect((shard.index['requires'] as Json)['sdk']).toBe('0.3')
  // The old pointer is renamed shorter in sections: a total over the cap by its spelling fits too.
  const pointer = {
    index: { sections: [] },
    sections: new Map<string, unknown>([
      ['a', { gridShardfile: 'z'.repeat(CAP - 40) }],
    ]),
  }
  expect(bytesOf(pointer.sections.get('a'))).toBeGreaterThan(CAP - 40)
  expect(fitsSourceBytes(pointer, 'b', {})).toBe(true)
})

// The made-up CLI product (format 0.1.0.1, packed): the chain's own original.
const CORPUS = new URL('../test/fixtures/cli-fixture/', import.meta.url)
  .pathname

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function corpusFiles(): Map<string, Uint8Array> {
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

const EXTRA = {
  models: Array.from({ length: 30 }, (_row: unknown, at: number): Json => ({
    id: `model-${String(at)}`,
    file: `models/model-${String(at)}.glb`,
  })),
}
const SHRINK = 1000

const CHUNK = 4000

/** The fixture's string table with `pad.<n>` strings of `length` in all (a string holds at most 4,096). */
function padded(
  sections: ReadonlyMap<string, unknown>,
  length: number,
): Map<string, unknown> {
  const table = Object.fromEntries(
    Object.entries(sections.get('ui/strings') as Json).filter(
      ([key]: readonly [string, unknown]): boolean => !key.startsWith('pad.'),
    ),
  )
  for (let at = 0; at < length; at += CHUNK) {
    table[`pad.${String(at / CHUNK)}`] = 'p'.repeat(
      Math.min(CHUNK, length - at),
    )
  }
  return new Map([...sections, ['ui/strings', table]])
}

/** How long the string table's pad is. */
function padLength(shard: Readonly<MigratingShard>): number {
  return Object.entries(shard.sections.get('ui/strings') as Json)
    .filter(([key]: readonly [string, unknown]): boolean =>
      key.startsWith('pad.'),
    )
    .reduce(
      (total: number, [, text]: readonly [string, unknown]): number =>
        total + String(text).length,
      0,
    )
}

test('one pass at the cap: a repair that fits only after an earlier one shrank runs in the same pass', (): void => {
  // The fixture carried to the current format, then padded to just past where `extra` fits.
  const base = migrateShardfile(corpusFiles(), { hash: sha256 })
  const index = record(readJson(base.files, 'shard.json'), 'shard.json')
  const sections = readSections(base.files, index)
  let low = 0
  let high = CAP
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (
      fitsSourceBytes(
        { index, sections: padded(sections, mid) },
        'models/library',
        EXTRA,
      )
    ) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  const pad = low + SHRINK / 2
  const resize =
    (length: number): ((shard: MigratingShard) => void) =>
    (shard: MigratingShard): void => {
      for (const [name, value] of padded(shard.sections, length)) {
        shard.sections.set(name, value)
      }
    }
  const step = (
    id: string,
  ): Pick<FormatMigration, 'id' | 'to' | 'touches' | 'affects'> => ({
    id,
    to: SHARDFILE_VERSION,
    touches: 'data',
    affects: [],
  })
  const padStep: FormatMigration = {
    ...step('test-pad'),
    apply: resize(pad),
    repairs: (shard: Readonly<MigratingShard>): boolean =>
      padLength(shard) === 0,
  }
  const near = migrateShardfile(base.files, {
    hash: sha256,
    migrations: [...FORMAT_MIGRATIONS, padStep],
  })
  expect(near.applied).toEqual(['test-pad'])
  const shrink: FormatMigration = {
    ...step('test-shrink'),
    apply: resize(pad - SHRINK),
    repairs: (shard: Readonly<MigratingShard>): boolean =>
      padLength(shard) === pad,
  }
  const fits = (shard: Readonly<MigratingShard>): boolean =>
    !shard.sections.has('models/library') &&
    fitsSourceBytes(shard, 'models/library', EXTRA)
  const fill: FormatMigration = {
    ...step('test-fill'),
    apply: (shard: MigratingShard): void => {
      if (fits(shard)) {
        shard.sections.set('models/library', EXTRA)
        ;(shard.index['sections'] as Json[]).push({
          name: 'models/library',
          path: 'sections/models/library.json',
          schema: 'wildshard:models/library@1',
          hash: '',
          bytes: 0,
        })
      }
    },
    repairs: fits,
  }
  const chain = [...FORMAT_MIGRATIONS, shrink, fill]
  // Before the shrink, `extra` does not fit; after it, it does: both land in one pass.
  const nearIndex = record(readJson(near.files, 'shard.json'), 'shard.json')
  expect(
    fits({
      index: nearIndex,
      sections: readSections(near.files, nearIndex),
      mounts: new Map(),
    }),
  ).toBe(false)
  const once = migrateShardfile(near.files, { hash: sha256, migrations: chain })
  expect(once.applied).toEqual(['test-shrink', 'test-fill'])
  expect((once.files.get('shard.json') ?? []).length).toBeLessThanOrEqual(CAP)
  const twice = migrateShardfile(once.files, {
    hash: sha256,
    migrations: chain,
  })
  expect(twice.applied).toEqual([])
  expect(twice.files).toBe(once.files)
  // Codex fit r1: the repair that needs the bytes listed before the step that frees them still lands in the same pass
  // (a second sweep at the version reached), and the rebuilt sections stay within the cap.
  const reversed = [...FORMAT_MIGRATIONS, fill, shrink]
  const swept = migrateShardfile(near.files, {
    hash: sha256,
    migrations: reversed,
  })
  expect(swept.applied).toEqual(['test-shrink', 'test-fill'])
  const sweptIndex = record(readJson(swept.files, 'shard.json'), 'shard.json')
  const sweptSections = readSections(swept.files, sweptIndex)
  expect(
    [...sweptSections.values()].reduce(
      (total: number, value: unknown): number => total + bytesOf(value),
      0,
    ),
  ).toBeLessThanOrEqual(CAP)
  expect(
    migrateShardfile(swept.files, { hash: sha256, migrations: reversed })
      .applied,
  ).toEqual([])
  // Codex fit r2: a repair whose own check misjudges (here, none) and pushes the copy past the cap is dropped by the
  // runner, which measures the copy itself; the original comes back unchanged, and so does a second pass.
  const greedy: FormatMigration = {
    ...fill,
    id: 'test-greedy',
    apply: (shard: MigratingShard): void => {
      shard.sections.set('models/library', EXTRA)
      ;(shard.index['sections'] as Json[]).push({
        name: 'models/library',
        path: 'sections/models/library.json',
        schema: 'wildshard:models/library@1',
        hash: '',
        bytes: 0,
      })
    },
    repairs: (shard: Readonly<MigratingShard>): boolean =>
      !shard.sections.has('models/library'),
  }
  const held = migrateShardfile(near.files, {
    hash: sha256,
    migrations: [...FORMAT_MIGRATIONS, greedy],
  })
  expect(held.applied).toEqual([])
  expect(held.files).toBe(near.files)
  // Codex fit r3: the oversized repair is dropped, not the small one after it, and a second pass changes nothing
  const small: FormatMigration = {
    ...step('test-small'),
    apply: (shard: MigratingShard): void => {
      const table = shard.sections.get('ui/strings') as Json
      shard.sections.set('ui/strings', { ...table, 'small.note': 'ok' })
    },
    repairs: (shard: Readonly<MigratingShard>): boolean =>
      !Object.hasOwn(shard.sections.get('ui/strings') as Json, 'small.note'),
  }
  const both = [...FORMAT_MIGRATIONS, greedy, small]
  const kept = migrateShardfile(near.files, { hash: sha256, migrations: both })
  expect(kept.applied).toEqual(['test-small'])
  const again = migrateShardfile(kept.files, { hash: sha256, migrations: both })
  expect(again.applied).toEqual([])
  expect(again.files).toBe(kept.files)
})

test.each([
  ['ha6-day-sky', daySky],
  ['ha10-sea-swell', seaSwell],
])(
  '%s writes nothing when its growth would pass the cap (Codex fit r1)',
  (id: string, step: FormatMigration): void => {
    const fixture = JSON.parse(
      readFileSync(
        new URL(`../../corpus/format-steps/${id}.json`, import.meta.url),
        'utf8',
      ),
    ) as { before: { index: Json; sections: Json } }
    const shard = (room: number): MigratingShard => {
      const used =
        bytesOf({ text: '' }) +
        Object.values(fixture.before.sections).reduce(
          (sum: number, value: unknown): number => sum + bytesOf(value),
          0,
        )
      return {
        index: structuredClone(fixture.before.index),
        sections: new Map(
          Object.entries({
            ...structuredClone(fixture.before.sections),
            filler: { text: 'x'.repeat(CAP - used - room) },
          }),
        ),
        mounts: new Map(),
      }
    }
    expect(step.repairs?.(shard(100_000))).toBe(true)
    const full = shard(0)
    expect(step.repairs?.(full)).toBe(false)
    const before = structuredClone([...full.sections])
    step.apply(full)
    expect([...full.sections]).toEqual(before)
  },
)

// HA29 D: past the cap the posts are not written, but the encounter rows still lose their `respawn` (the format no
// longer admits it), which only shrinks the file
test('ha29-spawn-posts writes no posts past the cap, and still drops each encounter respawn', (): void => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        '../../corpus/format-steps/ha29-spawn-posts.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ) as { before: { index: Json; sections: Json } }
  const used =
    bytesOf({ text: '' }) +
    Object.values(fixture.before.sections).reduce(
      (sum: number, value: unknown): number => sum + bytesOf(value),
      0,
    )
  const full: MigratingShard = {
    index: structuredClone(fixture.before.index),
    sections: new Map(
      Object.entries({
        ...structuredClone(fixture.before.sections),
        filler: { text: 'x'.repeat(CAP - used) },
      }),
    ),
    mounts: new Map(),
  }
  expect(spawnPosts.repairs?.(full)).toBe(true)
  spawnPosts.apply(full)
  expect(full.sections.has('world/waypoints')).toBe(false)
  expect(JSON.stringify(full.sections.get('combat/encounters'))).not.toContain(
    '"respawn"',
  )
  expect(spawnPosts.repairs?.(full)).toBe(false)
})
