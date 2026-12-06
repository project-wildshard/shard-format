import { expect, test } from 'vitest'

import {
  parseReturnProjectionV2,
  returnProjectionV2Layout,
  RETURN_PROJECTION_V2_QUERIES,
} from './returnProjectionV2.ts'
import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'

// WASM-HOST H13: ground-height queries are opt-in; a row without them keeps the frame it had.
const row = (queries?: readonly ['groundHeight']) => {
  const layout = returnProjectionV2Layout(2, 1, 32, undefined, queries)
  return {
    artifact: {
      abi: 2,
      minor: 0,
      compilerRevision: SCRIPT_V2_REVISIONS.compiler,
      admissionRevision: SCRIPT_V2_REVISIONS.admission,
      hash: 'a'.repeat(64),
      lane: 'project',
      pages: 1,
      ioBytes: layout.bytes,
    },
    fields: ['x', 'z'],
    signals: ['step'],
    channels: ['height'],
    bytes: '',
    ...(queries === undefined ? {} : { queries }),
  }
}

test('a projection that asks for ground heights gets miss and reply banks; others keep their frame', () => {
  const plain = returnProjectionV2Layout(2),
    asked = returnProjectionV2Layout(2, 1, 32, undefined, ['groundHeight'])
  for (const kind of [11, 12, 13])
    expect(plain.regions[kind - 1]?.capacity).toBe(0)
  expect(asked.regions[10]?.capacity).toBe(RETURN_PROJECTION_V2_QUERIES.misses)
  expect(asked.regions[11]?.capacity).toBe(RETURN_PROJECTION_V2_QUERIES.replies)
  expect(asked.regions[12]?.capacity).toBe(
    RETURN_PROJECTION_V2_QUERIES.replies * 9,
  )
  expect(parseReturnProjectionV2(row(['groundHeight'])).queries).toEqual([
    'groundHeight',
  ])
  expect(parseReturnProjectionV2(row()).queries).toBeUndefined()
  expect(() =>
    parseReturnProjectionV2({ ...row(), queries: ['groundHeight'] }),
  ).toThrow('Invalid projection declaration')
  expect(() =>
    parseReturnProjectionV2({ ...row(['groundHeight']), queries: ['path'] }),
  ).toThrow()
})

test('a batch projection sizes its banks for its requests; a plain one keeps its frame', () => {
  const plain = returnProjectionV2Layout(3),
    batch = returnProjectionV2Layout(3, 1, 8, undefined, ['groundHeight'], {
      requests: 4,
      rows: 100,
    })
  expect(plain.regions[3]?.capacity).toBe(1)
  expect(batch.regions[3]?.capacity).toBe(12)
  expect(batch.regions[5]?.capacity).toBe(100)
  expect(batch.regions[9]?.capacity).toBe(32)
  expect(batch.regions[10]?.capacity).toBe(
    RETURN_PROJECTION_V2_QUERIES.misses * 4,
  )
  expect(
    returnProjectionV2Layout(3, 1, 8, undefined, undefined, {
      requests: 2,
      rows: 1,
    }).regions[5]?.capacity,
  ).toBe(27)
  expect(() =>
    returnProjectionV2Layout(3, 1, 8, undefined, undefined, {
      requests: 1,
      rows: 10,
    }),
  ).toThrow('Invalid projection batch')
  const layout = returnProjectionV2Layout(2, 1, 32, undefined, undefined, {
    requests: 4,
    rows: 64,
  })
  const row = {
    artifact: {
      abi: 2,
      minor: 0,
      compilerRevision: SCRIPT_V2_REVISIONS.compiler,
      admissionRevision: SCRIPT_V2_REVISIONS.admission,
      hash: 'a'.repeat(64),
      lane: 'project',
      pages: 1,
      ioBytes: layout.bytes,
    },
    fields: ['x', 'z'],
    signals: ['step'],
    channels: ['height'],
    bytes: '',
    batch: { requests: 4, rows: 64 },
  }
  expect(parseReturnProjectionV2(row).batch).toEqual({ requests: 4, rows: 64 })
  expect(() =>
    parseReturnProjectionV2({ ...row, batch: { requests: 5, rows: 64 } }),
  ).toThrow('Invalid projection declaration')
})
