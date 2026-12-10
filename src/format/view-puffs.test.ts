// HOST-AUDIT HA19 (Wave 2): a view program's own puff pools
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ViewProgramSchema } from './viewProgram.ts'

const LEAD = { id: 'lead', color: [0.75, 1.6, 2], count: 3 }
function program(puffs: unknown): unknown {
  return {
    system: 'fixture',
    budget: { pages: 1, ioBytes: 4096, fuel: 100_000, targetMs: 0.5 },
    samples: [{ kind: 'clock' }],
    channels: [
      { kind: 'visible', object: 'lead.0' },
      { kind: 'uniform', object: 'lead.0', uniform: 'uAlpha' },
    ],
    transforms: [{ kind: 'object', object: 'lead.0' }],
    bounds: { translation: 600, scale: [0, 4], shear: 0.2 },
    puffs,
  }
}

test('a view program owns puff pools: a glowing colour, up to sixteen spheres, each id once', (): void => {
  expect(safeParse(ViewProgramSchema, program([LEAD])).success).toBe(true)
  expect(
    safeParse(ViewProgramSchema, program([LEAD, { ...LEAD, id: 'spawn' }]))
      .success,
  ).toBe(true)
  const refused: unknown[] = [
    [LEAD, LEAD],
    [{ ...LEAD, count: 0 }],
    [{ ...LEAD, count: 17 }],
    [{ ...LEAD, color: [1, 1] }],
    [{ ...LEAD, color: [-1, 1, 1] }],
    [{ ...LEAD, size: 2 }],
    Array.from({ length: 9 }, (_row: unknown, at: number): unknown => ({
      ...LEAD,
      id: `p${String(at)}`,
    })),
  ]
  for (const puffs of refused) {
    expect(safeParse(ViewProgramSchema, program(puffs)).success).toBe(false)
  }
})
