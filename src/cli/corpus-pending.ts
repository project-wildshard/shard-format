import { array, object, optional, parse, string } from 'valibot'

import type { StoredRecord } from './corpus.ts'

// Lane final-sweep (meta HOST-AUDIT, 12-18), for corpus-live.ts: every shard's channel pointers, placed or not, and the
// uploads the last daily prune kept that a later upload superseded (pending, not drift: the next prune marks them).

/** Rollback copies kept before each named revision (api-server ZS2's `KEEP_BACK`). */
const KEEP_BACK = 3
/** The API's daily prune, `17 9 * * *` in api-server's wrangler.jsonc. */
const PRUNE_HOUR_UTC = 9
const PRUNE_MINUTE_UTC = 17
const DAY_MS = 86_400_000
const FETCH_TIMEOUT_MS = 60_000
const FIRST = 0
const NO_REVISION = 0
const HashSchema = object({ hash: optional(string()) })
const PointerSchema = optional(HashSchema)
const ShardPointersSchema = object({
  shards: array(object({ live: PointerSchema, preview: PointerSchema })),
})

/** The last daily prune at or before `now`. */
function lastPrune(now: Date): Date {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    PRUNE_HOUR_UTC,
    PRUNE_MINUTE_UTC,
  )
  return new Date(today <= now.getTime() ? today : today - DAY_MS)
}

function slugOf(record: StoredRecord): string | undefined {
  return record.revisions.at(FIRST)?.shard
}

function revisionOf(record: StoredRecord): number {
  return record.revisions.at(FIRST)?.revision ?? NO_REVISION
}

/** Whether the last prune kept `stored`: it was among its shard's newest `KEEP_BACK` + 1 listed uploads then. */
function isPending(
  stored: StoredRecord,
  listed: readonly StoredRecord[],
  prunedAt: Date | undefined,
): boolean {
  if (prunedAt === undefined) {
    return false
  }
  const before = (record: StoredRecord): boolean =>
    record.uploadedAt !== undefined &&
    Date.parse(record.uploadedAt) < prunedAt.getTime()
  if (!before(stored)) {
    return false
  }
  const newer = listed.filter(
    (other: StoredRecord): boolean =>
      slugOf(other) === slugOf(stored) &&
      before(other) &&
      revisionOf(other) > revisionOf(stored),
  )
  return newer.length <= KEEP_BACK
}

type Pointer = Readonly<{ hash?: string | undefined }> | undefined

/** The hashes these pointers name. */
function hashesOf(pointers: readonly Pointer[]): readonly string[] {
  return pointers.flatMap((pointer: Pointer): readonly string[] =>
    pointer?.hash === undefined ? [] : [pointer.hash],
  )
}

/** Every shard's production and preview pointer, placed or not (`/api/catalogue`). */
async function shardPointers(
  api: string,
  get: typeof fetch,
): Promise<readonly string[]> {
  const answer = await get(new URL('/api/catalogue', api), {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!answer.ok) {
    throw new Error(`catalogue: HTTP ${String(answer.status)}`)
  }
  const { shards } = parse(ShardPointersSchema, await answer.json())
  return shards.flatMap(
    (
      shard: Readonly<{ live?: Pointer; preview?: Pointer }>,
    ): readonly string[] => hashesOf([shard.live, shard.preview]),
  )
}

export { isPending, lastPrune, shardPointers }
