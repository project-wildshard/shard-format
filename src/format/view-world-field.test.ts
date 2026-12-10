// HOST-AUDIT HA7 (Wave 2): a view program lends its frames view.worldField (106) records
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { VIEW_WORLD_FIELD } from './view-world-field.ts'
import { ViewProgramSchema } from './viewProgram.ts'

function program(worldFields: unknown): unknown {
  return {
    system: 'fixture',
    budget: { pages: 1, ioBytes: 4096, fuel: 100_000, targetMs: 0.5 },
    samples: [{ kind: 'clock' }],
    channels: [],
    transforms: [],
    bounds: { translation: 600, scale: [0, 4], shear: 0.2 },
    worldFields,
  }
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
  ]
  for (const worldFields of refused) {
    expect(safeParse(ViewProgramSchema, program(worldFields)).success).toBe(
      false,
    )
  }
})
