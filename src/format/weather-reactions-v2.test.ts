import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { returnProjectionV2Layout } from './returnProjectionV2.ts'
import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'
import { WeatherReactionsSchema } from './weatherProgram.ts'

const FIELDS = 2

function candidate(): Record<string, unknown> {
  const { bytes } = returnProjectionV2Layout(FIELDS)
  return {
    artifact: {
      abi: 2,
      admissionRevision: SCRIPT_V2_REVISIONS.admission,
      compilerRevision: SCRIPT_V2_REVISIONS.compiler,
      hash: 'b'.repeat(64),
      ioBytes: bytes,
      lane: 'project',
      minor: 0,
      pages: 1,
    },
    bytes: '',
    channels: ['flash'],
    fields: ['dt', 'x'],
    signals: ['tick'],
  }
}

function reactions(program?: unknown): Record<string, unknown> {
  return {
    active: [],
    bytes: '',
    flash: 'flash',
    hz: 10,
    points: [],
    script: {},
    shelter: { circles: [], margin: 0 },
    steps: [{ emit: [], observe: [['dt', 'dt']], signal: 'tick', write: [] }],
    version: 1,
    ...(program === undefined ? {} : { v2: program }),
  }
}

// WASM-HOST H13: a weather program may carry its ABI-2 candidate beside its
// ABI-1 witness, and a malformed candidate is refused.
test('weather reactions keep a v2 candidate', (): void => {
  const plain = reactions()
  const ported = reactions(candidate())
  expect(safeParse(WeatherReactionsSchema, plain).success).toBe(true)
  expect(parse(WeatherReactionsSchema, ported).v2?.fields).toEqual(['dt', 'x'])
  const broken = { ...ported, v2: { ...candidate(), bytes: 1 } }
  expect(safeParse(WeatherReactionsSchema, broken).success).toBe(false)
})
