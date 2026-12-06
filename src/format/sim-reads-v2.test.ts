// WASM-HOST H18 (W18): a sim read is a project module the server runs over a species' bodies or a named slot; it reads
// only that target's fields and writes only the sim's outputs (a body's yOffset, a slot's cells) and its carries.
import { parse } from 'valibot'
import { expect, test } from 'vitest'

import { parsePlatformDataSection } from './platformDataSections.ts'
import { returnProjectionV2Layout } from './returnProjectionV2.ts'
import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'
import { simReadProblems, SimReadsV2Schema } from './sim-reads-v2.ts'

import type { SimReadV2Row } from './sim-reads-v2.ts'

interface Projection {
  readonly fields: readonly string[]
  readonly channels: readonly string[]
}
function projection(names: Projection): Record<string, unknown> {
  const { bytes } = returnProjectionV2Layout(
    names.fields.length,
    1,
    names.channels.length,
  )
  return {
    artifact: {
      abi: 2,
      admissionRevision: SCRIPT_V2_REVISIONS.admission,
      compilerRevision: SCRIPT_V2_REVISIONS.compiler,
      hash: 'a'.repeat(64),
      ioBytes: bytes,
      lane: 'project',
      minor: 0,
      pages: 1,
    },
    bytes: '',
    channels: names.channels,
    fields: names.fields,
    signals: ['step'],
  }
}
const heights = {
  carry: ['sink'],
  id: 'heights',
  projection: projection({
    channels: ['carry:sink', 'yOffset'],
    fields: ['alive', 'carry:sink', 'dt', 'ground', 'has:rise', 'mem:rise'],
  }),
  target: { count: 16, kind: 'species', species: 'balbal' },
  tick: 10,
}
const pose = {
  carry: [],
  id: 'pose',
  projection: projection({
    channels: ['cell:bend'],
    fields: ['dt', 'source:bend'],
  }),
  target: { kind: 'slot', slot: 'fight.frame' },
  tick: 30,
  tickReason: 'the pose eases at frame pace',
}
function problems(row: unknown): string[] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a broken row on purpose: the schema would refuse it before the names are read
  return simReadProblems(row as SimReadV2Row)
}

test('a species read and a slot read parse', (): void => {
  const [first, second] = parse(SimReadsV2Schema, [heights, pose])
  expect([first?.id, second?.target.kind]).toEqual(['heights', 'slot'])
})

test('a read is refused when it writes what the sim does not read, or reads another target', (): void => {
  expect(
    problems({
      ...heights,
      carry: [],
      projection: projection({ channels: ['glow'], fields: ['dt'] }),
    }),
  ).toEqual(['heights writes no output glow'])
  expect(
    problems({
      ...heights,
      carry: [],
      projection: projection({
        channels: ['yOffset'],
        fields: ['source:bend'],
      }),
    }),
  ).toEqual(['heights reads no field source:bend'])
  expect(
    problems({
      ...pose,
      projection: projection({ channels: ['yOffset'], fields: ['dt'] }),
    }),
  ).toEqual(['pose writes no output yOffset'])
  expect(problems({ ...heights, carry: ['sink', 'lift'] })).toEqual([
    'heights carries lift without its field and channel',
  ])
  expect(problems({ ...pose, tickReason: undefined })).toEqual([
    'pose needs a written reason exactly when it runs at 30 Hz',
  ])
  expect((): unknown =>
    parsePlatformDataSection('sim/reads', [
      heights,
      { ...heights, id: 'again' },
    ]),
  ).toThrow('one sim read per species or slot')
})
