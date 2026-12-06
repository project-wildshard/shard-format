import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { PageLifeSchema } from './pageLife.ts'
import { returnProjectionV2Layout } from './returnProjectionV2.ts'
import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'

/** A page life with no flocks, carrying `program`. */
function pageLife(program: unknown): unknown {
  return {
    // oxlint-disable-next-line unicorn/no-null -- the schema's draw is nullable: a page life with no draw
    draw: null,
    flocks: [],
    foragers: [],
    program,
    seed: 1,
    system: { after: [], before: [], id: 'life' },
    version: 1,
  }
}

/** A plain one-page v2 projection: two fields in, one channel out. */
function projection(): Record<string, unknown> {
  const { bytes } = returnProjectionV2Layout(2)
  const artifact = {
    abi: 2,
    admissionRevision: SCRIPT_V2_REVISIONS.admission,
    compilerRevision: SCRIPT_V2_REVISIONS.compiler,
    hash: 'b'.repeat(64),
    ioBytes: bytes,
    lane: 'project',
    minor: 0,
    pages: 1,
  }
  return {
    artifact,
    bytes: '',
    channels: ['eligible'],
    fields: ['night', 'combat'],
    signals: ['guide'],
  }
}

// WASM-HOST H13: a page-life programme may run as its v2 projection (Pine's ambient rules, a page-only view row)
test('a page-life programme admits its v2 projection', (): void => {
  const program = { bytes: '', script: {}, v2: projection() }
  expect(safeParse(PageLifeSchema, pageLife(program)).success).toBe(true)
})

test('a page-life programme refuses any other key beside its script', (): void => {
  const program = { bytes: '', other: 1, script: {} }
  expect(safeParse(PageLifeSchema, pageLife(program)).success).toBe(false)
})
