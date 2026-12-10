// HOST-AUDIT HA16: a view program may own posed draws (a posed library each) and a batch may write two attributes
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ViewProgramSchema } from './viewProgram.ts'

type Row = Readonly<Record<string, unknown>>

const POSE = { name: 'aAnim', itemSize: 4 }
const KIND = { name: 'aAnim2', itemSize: 3 }
const BASE: Row = {
  system: 'wildlife',
  budget: { pages: 2, ioBytes: 65_536, fuel: 1_000_000, targetMs: 2 },
  samples: [{ kind: 'clock' }],
  channels: [],
  transforms: [],
  bounds: { translation: 600, scale: [0, 4], shear: 0.2 },
}
const DRAW = { id: 'wildlife', library: 'look/posed-draw.json', capacity: 14 }

function admits(rows: Row): boolean {
  return safeParse(ViewProgramSchema, { ...BASE, ...rows }).success
}

test('a program owns posed draws its batches name, each id once, at most eight', (): void => {
  const batches = [{ draw: 'wildlife', capacity: 14, attributes: [POSE, KIND] }]
  expect(admits({ draws: [DRAW], batches })).toBe(true)
  expect(admits({ draws: [DRAW, DRAW], batches })).toBe(false)
  expect(admits({ draws: [{ ...DRAW, capacity: 1 }], batches })).toBe(false)
  const lent = [{ draw: 'lent', capacity: 4096, attribute: POSE }]
  expect(admits({ draws: [DRAW], batches: lent })).toBe(true)
  expect(admits({ draws: [{ ...DRAW, capacity: 0 }] })).toBe(false)
  expect(admits({ draws: [{ ...DRAW, capacity: 4097 }] })).toBe(false)
  const many = Array.from({ length: 9 }, (_row: unknown, at: number): Row => ({
    ...DRAW,
    id: `d${String(at)}`,
  }))
  expect(admits({ draws: many })).toBe(false)
})

function batch(extra: Row): Row {
  return { batches: [{ draw: 'wildlife', capacity: 8, ...extra }] }
}

test('a batch writes one attribute or a list of one or two, never both', (): void => {
  expect(admits(batch({ attribute: POSE }))).toBe(true)
  expect(admits(batch({ attributes: [POSE] }))).toBe(true)
  expect(admits(batch({ attributes: [POSE, KIND] }))).toBe(true)
  expect(admits(batch({ attribute: POSE, attributes: [KIND] }))).toBe(false)
  expect(admits(batch({ attributes: [] }))).toBe(false)
  expect(
    admits(
      batch({ attributes: [POSE, KIND, { name: 'aThird', itemSize: 1 }] }),
    ),
  ).toBe(false)
  expect(admits(batch({ attributes: [POSE, { ...POSE }] }))).toBe(false)
  expect(admits(batch({ attributes: [{ name: 'aAnim', itemSize: 5 }] }))).toBe(
    false,
  )
})
