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
    [{ ...LEAD, color: [17, 1, 1] }],
    [{ ...LEAD, color: [1, 1, 1, 1] }],
    [{ ...LEAD, count: 1.5 }],
    [{ ...LEAD, id: 'p'.repeat(126) }],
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

/** A program with one three-sphere pool whose one channel shows `object`. */
function showing(object: string): Readonly<Record<string, unknown>> {
  return {
    system: 'fixture',
    budget: { pages: 1, ioBytes: 4096, fuel: 100_000, targetMs: 0.5 },
    samples: [{ kind: 'clock' }],
    channels: [{ kind: 'visible', object }],
    transforms: [],
    bounds: { translation: 600, scale: [0, 4], shear: 0.2 },
    puffs: [LEAD],
  }
}

test('a program names only the spheres its pools hold', (): void => {
  expect(safeParse(ViewProgramSchema, showing('lead.2')).success).toBe(true)
  // A name outside every pool, or a pool's name with a tail that is no number, is another owner's object
  for (const object of ['pool.trickle', 'lead.lamp']) {
    expect(safeParse(ViewProgramSchema, showing(object)).success).toBe(true)
  }
  for (const object of ['lead.3', 'lead.01']) {
    expect(safeParse(ViewProgramSchema, showing(object)).success).toBe(false)
  }
})

/** The transform rows that place `object` by `kind`. */
const TRANSFORMS: Readonly<Record<string, (object: string) => unknown>> = {
  object: (object: string): unknown => ({ kind: 'object', object }),
  instance: (object: string): unknown => ({
    kind: 'instance',
    object,
    index: 0,
  }),
  bone: (object: string): unknown => ({ kind: 'bone', object, bone: 'root' }),
}

/** The same program, its pools `puffs`, placing `object` with a transform of `kind` and no channel on it. */
function placing(puffs: unknown, object: string, kind = 'object'): unknown {
  return {
    ...showing('elsewhere'),
    transforms: [TRANSFORMS[kind]?.(object)],
    puffs,
  }
}

test('a sphere is placed whole, by the longest pool id it starts with', (): void => {
  const inner = { ...LEAD, id: 'lead.inner', count: 1 }
  expect(safeParse(ViewProgramSchema, placing([LEAD], 'lead.2')).success).toBe(
    true,
  )
  expect(
    safeParse(ViewProgramSchema, placing([LEAD, inner], 'lead.inner.0'))
      .success,
  ).toBe(true)
  expect(
    safeParse(ViewProgramSchema, {
      ...showing('x'),
      puffs: [{ ...LEAD, id: 'p'.repeat(125) }],
    }).success,
  ).toBe(true)
  const refused: unknown[] = [
    placing([LEAD], 'lead.3'),
    placing([LEAD, inner], 'lead.inner.1'),
    placing([LEAD], 'lead.0', 'instance'),
    placing([LEAD], 'lead.0', 'bone'),
    {
      ...showing('lead.0'),
      channels: [{ kind: 'opacity', object: 'lead.0' }],
    },
    {
      ...showing('lead.0'),
      channels: [
        {
          kind: 'attribute',
          object: 'lead.0',
          attribute: 'position',
          index: 0,
          component: 0,
        },
      ],
    },
    {
      ...showing('lead.0'),
      channels: [{ kind: 'color', object: 'lead.0', color: [1, 1, 1] }],
    },
  ]
  for (const rows of refused) {
    expect(safeParse(ViewProgramSchema, rows).success).toBe(false)
  }
})
