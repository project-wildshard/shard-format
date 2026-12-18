// oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- fixture rows read from JSON; the step edits the shard it is handed
import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { SHARDFILE_ADMISSION_LIMITS } from './admissionLimits.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { spawnPosts } from './format-migration-places.ts'
import { validationSourceBytes } from './validationReceipt.ts'

import type { MigratingShard } from './format-migrations.ts'

// The byte-cap fix: the fit gate measures the copy the chain will write, and the runner checks each repair on the
// shard as the steps before it left it, so one pass at the cap does what two would. Format 0.122.3 keeps the cases
// that need no deleted step: the gate's own two and HA29's.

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

// HA29 D: past the cap the posts are not written, but the encounter rows still lose their `respawn` (the format no
// longer admits it), which only shrinks the file
test('ha29-spawn-posts writes no posts past the cap, and still drops each encounter respawn', (): void => {
  const fixture = JSON.parse(
    readFileSync(
      new URL('fixtures/step-ha29-spawn-posts.json', import.meta.url),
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
