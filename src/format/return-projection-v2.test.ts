import { expect, test } from 'vitest'

import {
  parseReturnProjectionV2,
  RETURN_PROJECTION_V2_QUERIES,
  returnProjectionV2Layout,
} from './returnProjectionV2.ts'
import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'

import type { ReturnProjectionV2Batch } from './returnProjectionV2.ts'
import type { V2Layout } from './scriptWireV2.ts'

function capacities(
  layout: V2Layout,
  kinds: readonly number[],
): (number | undefined)[] {
  return kinds.map(
    (kind: number): number | undefined => layout.regions[kind - 1]?.capacity,
  )
}

// WASM-HOST H13: ground-height queries and batches are opt-in; a row without them keeps the frame it had.
function projection(
  queries?: readonly ['groundHeight'],
  batch?: ReturnProjectionV2Batch,
): Record<string, unknown> {
  const { bytes } = returnProjectionV2Layout(
    2,
    1,
    32,
    undefined,
    queries,
    batch,
  )
  const artifact = {
    abi: 2,
    admissionRevision: SCRIPT_V2_REVISIONS.admission,
    compilerRevision: SCRIPT_V2_REVISIONS.compiler,
    hash: 'a'.repeat(64),
    ioBytes: bytes,
    lane: 'project',
    minor: 0,
    pages: 1,
  }
  const extra = {
    ...(queries === undefined ? {} : { queries }),
    ...(batch === undefined ? {} : { batch }),
  }
  return {
    artifact,
    bytes: '',
    channels: ['height'],
    fields: ['x', 'z'],
    signals: ['step'],
    ...extra,
  }
}

test('a plain projection has no query banks', (): void => {
  const plain = returnProjectionV2Layout(2)
  expect(capacities(plain, [11, 12, 13])).toEqual([0, 0, 0])
  expect(parseReturnProjectionV2(projection()).queries).toBeUndefined()
})

test('a projection that asks for ground heights gets miss and reply banks', (): void => {
  const asked = returnProjectionV2Layout(2, 1, 32, undefined, ['groundHeight'])
  const { misses, replies } = RETURN_PROJECTION_V2_QUERIES
  expect(capacities(asked, [11, 12, 13])).toEqual([
    misses,
    replies,
    replies * 9,
  ])
  expect(parseReturnProjectionV2(projection(['groundHeight'])).queries).toEqual(
    ['groundHeight'],
  )
  expect((): unknown =>
    parseReturnProjectionV2({ ...projection(), queries: ['groundHeight'] }),
  ).toThrow('Invalid projection declaration')
  expect((): unknown =>
    parseReturnProjectionV2({
      ...projection(['groundHeight']),
      queries: ['path'],
    }),
  ).toThrow()
})

test('a batch projection sizes its banks for its requests', (): void => {
  const batch = returnProjectionV2Layout(3, 1, 8, undefined, ['groundHeight'], {
    requests: 4,
    rows: 100,
  })
  expect(capacities(batch, [4, 6, 10, 11])).toEqual([
    12,
    100,
    32,
    RETURN_PROJECTION_V2_QUERIES.misses * 4,
  ])
  expect(
    returnProjectionV2Layout(3, 1, 8, undefined, undefined, {
      requests: 2,
      rows: 1,
    }).regions[5]?.capacity,
  ).toBe(27)
  expect((): unknown =>
    returnProjectionV2Layout(3, 1, 8, undefined, undefined, {
      requests: 1,
      rows: 10,
    }),
  ).toThrow('Invalid projection batch')
})

test('a batch is part of the declaration its frame was sized for', (): void => {
  const declared = projection(undefined, { requests: 4, rows: 64 })
  expect(parseReturnProjectionV2(declared).batch).toEqual({
    requests: 4,
    rows: 64,
  })
  expect((): unknown =>
    parseReturnProjectionV2({ ...declared, batch: { requests: 5, rows: 64 } }),
  ).toThrow('Invalid projection declaration')
})
