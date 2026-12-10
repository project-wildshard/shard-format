// HOST-AUDIT HA7 (Wave 2): a view program lends its frames view.worldField (106) records
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { VIEW_WORLD_FIELD } from './view-world-field.ts'
import { ViewProgramSchema } from './viewProgram.ts'

/** A view program with no worldFields. */
function bare(): Record<string, unknown> {
  return {
    system: 'fixture',
    budget: { pages: 1, ioBytes: 8192, fuel: 100_000, targetMs: 0.5 },
    samples: [{ kind: 'clock' }],
    channels: [],
    transforms: [],
    bounds: { translation: 600, scale: [0, 4], shear: 0.2 },
  }
}

function program(worldFields: unknown): unknown {
  return { ...bare(), worldFields }
}

test('HA7: a view program may write world fields, one to sixty-four records a frame', (): void => {
  expect(VIEW_WORLD_FIELD.op).toBe(106)
  for (const capacity of [1, 8, VIEW_WORLD_FIELD.capacity]) {
    expect(safeParse(ViewProgramSchema, program({ capacity })).success).toBe(
      true,
    )
  }
  const refused: unknown[] = [
    { capacity: 0 },
    { capacity: 65 },
    { capacity: 1.5 },
    { capacity: 4, ops: [106] },
    {},
    undefined,
  ]
  for (const worldFields of refused) {
    expect(safeParse(ViewProgramSchema, program(worldFields)).success).toBe(
      false,
    )
  }
})

test('HA7: a program with no worldFields lends none, and its command records fit its IO', (): void => {
  expect(safeParse(ViewProgramSchema, bare()).success).toBe(true)
  const tight = (ioBytes: number, capacity: number): unknown => ({
    ...bare(),
    budget: { pages: 1, ioBytes, fuel: 100_000, targetMs: 0.5 },
    worldFields: { capacity },
    sounds: { cues: ['cue.a'], capacity: 16 },
  })
  // Sixteen sounds and sixty-four writes are 5,120 bytes of records
  expect(safeParse(ViewProgramSchema, tight(8192, 64)).success).toBe(true)
  expect(safeParse(ViewProgramSchema, tight(5120, 64)).success).toBe(false)
  expect(safeParse(ViewProgramSchema, tight(4096, 48)).success).toBe(false)
  // Sixty-four writes alone are 4,096 bytes: past a 2,048-byte IO, and filling a 4,096-byte one
  const alone = (ioBytes: number): unknown => ({
    ...bare(),
    budget: { pages: 1, ioBytes, fuel: 100_000, targetMs: 0.5 },
    worldFields: { capacity: 64 },
  })
  expect(safeParse(ViewProgramSchema, alone(2048)).success).toBe(false)
  expect(safeParse(ViewProgramSchema, alone(4096)).success).toBe(false)
  expect(safeParse(ViewProgramSchema, alone(4160)).success).toBe(true)
})
