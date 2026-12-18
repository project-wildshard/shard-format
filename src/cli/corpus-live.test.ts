import assert from 'node:assert/strict'
import { test } from 'node:test'

import { classifyKept, keptLines } from './corpus-live.ts'
import { lastPrune } from './corpus-pending.ts'

import type { Pin } from './corpus-pins.ts'
import type { StoredRecord } from './corpus.ts'

// ZONE-SNAPSHOTS ZS3 (J507): only live originals count; the rest of the API's list is rollback copies, a channel's
// stale pointer, or drift, and drift reds the corpus.

function stored(shard: string, revision: number): StoredRecord {
  return {
    hash: `${shard}-${String(revision)}`.padEnd(64, '0'),
    storedBytes: 1,
    revisions: [{ shard, revision }],
  }
}

function at(record: StoredRecord, uploadedAt: string): StoredRecord {
  return { ...record, uploadedAt }
}

function pin(record: StoredRecord): Pin {
  const [named = { shard: '', revision: 0 }] = record.revisions
  return {
    slug: named.shard,
    revision: named.revision,
    hash: record.hash,
    bytes: 1,
  }
}

const p1 = stored('pine', 1)
const p4 = stored('pine', 4)
const p5 = stored('pine', 5)
const p6 = stored('pine', 6)
const p7 = stored('pine', 7)
const p8 = stored('pine', 8)
const pine = [p1, p4, p5, p6, p7, p8]
const retired = stored('ink', 1)

test('the live pins, their 3 listed revisions back, a pointed one, and drift', (): void => {
  const kept = classifyKept([...pine, retired], {
    live: new Set([p8.hash]),
    pins: [pin(p8)],
    pointed: new Set([retired.hash]),
  })

  assert.deepEqual(kept.live, [p8])
  assert.deepEqual(kept.rollback, [p5, p6, p7])
  assert.deepEqual(kept.pointed, [retired])
  assert.deepEqual(kept.drift, [p1, p4])
  assert.match(keptLines(kept).join('\n'), /store drift pine r1 /u)
})

test('a revision between staging and production is a rollback copy', (): void => {
  const kept = classifyKept(pine, {
    live: new Set([p4.hash, p8.hash]),
    pins: [pin(p8)],
    pointed: new Set(),
  })

  assert.deepEqual(kept.live, [p4, p8])
  assert.deepEqual(kept.rollback, [p1, p5, p6, p7])
  assert.deepEqual(kept.drift, [])
})

test('a pointed head off the grid keeps its 3 revisions back, as the API prune does', (): void => {
  const demo = [2, 3, 4, 5].map((revision: number): StoredRecord =>
    stored('script-demo', revision),
  )
  const [d2, d3, d4, d5] = demo
  const kept = classifyKept(demo, {
    live: new Set(),
    pins: [],
    pointed: new Set([d5?.hash ?? '']),
  })

  assert.deepEqual(kept.rollback, [d2, d3, d4])
  assert.deepEqual(kept.pointed, [d5])
  assert.deepEqual(kept.drift, [])
})

test('an upload the last prune kept and a newer one superseded is pending, an older one is drift', (): void => {
  const prunedAt = new Date('2026-12-18T09:17:00Z')
  const nalati = [
    at(stored('nalati', 27), '2026-12-17T10:00:00Z'),
    at(stored('nalati', 28), '2026-12-17T11:05:00Z'),
    at(stored('nalati', 29), '2026-12-17T12:23:00Z'),
    at(stored('nalati', 30), '2026-12-17T13:56:00Z'),
    at(stored('nalati', 31), '2026-12-17T15:25:00Z'),
    at(stored('nalati', 32), '2026-12-18T10:43:00Z'),
    at(stored('nalati', 33), '2026-12-18T11:55:00Z'),
  ]
  const [n27, n28, n29, n30, n31, n32, n33] = nalati
  const kept = classifyKept(nalati, {
    live: new Set([n33?.hash ?? '']),
    pins: [],
    pointed: new Set(),
    prunedAt,
  })

  assert.deepEqual(kept.rollback, [n30, n31, n32])
  assert.deepEqual(kept.pending, [n28, n29])
  assert.deepEqual(kept.drift, [n27])
  assert.match(keptLines(kept).join('\n'), /2 pending the next prune/u)
})

test('the last prune is 09:17 UTC today once it has passed, else yesterday', (): void => {
  assert.equal(
    lastPrune(new Date('2026-12-18T19:00:00Z')).toISOString(),
    '2026-12-18T09:17:00.000Z',
  )
  assert.equal(
    lastPrune(new Date('2026-12-18T08:00:00Z')).toISOString(),
    '2026-12-17T09:17:00.000Z',
  )
})
