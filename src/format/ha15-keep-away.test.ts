// oxlint-disable unicorn/no-null -- a camp writes a brain and a strike of null, as the format does
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { CampSchema } from './population.ts'

import type { Camp } from './population.ts'

// HA15: a camp's keep-away (one zone's old hares kept out of a walker's path): a near and a far, and the named open
// places its bodies may move to, unseen.
const HARES: Camp = {
  id: 'hares',
  species: 'hare',
  count: { min: 2, max: 2 },
  area: { kind: 'disc', at: [0, 0], radius: 200 },
  brain: null,
  strike: null,
  points: [{ at: [1, 0, 2] }, { at: [-4, 0, 3] }],
  keepAway: {
    near: 60,
    far: 95,
    places: [
      [10, 0, 12],
      [-40, 1, 30],
    ],
  },
}

test('HA15: a camp keeps away within a near and a far, onto named places', (): void => {
  const parses = (keepAway: unknown, extra: object = {}): boolean =>
    safeParse(CampSchema, { ...HARES, keepAway, ...extra }).success
  expect(safeParse(CampSchema, HARES).success).toBe(true)
  const { keepAway: _keep, ...plain } = HARES
  expect(safeParse(CampSchema, plain).success).toBe(true)
  expect(parses({ ...HARES.keepAway, far: 60 }), 'far beyond near').toBe(false)
  expect(parses({ ...HARES.keepAway, near: 0 })).toBe(false)
  expect(parses({ ...HARES.keepAway, places: [] })).toBe(false)
  expect(parses({ ...HARES.keepAway, places: [[0, 0]] })).toBe(false)
  expect(parses({ ...HARES.keepAway, wander: 3 })).toBe(false)
})
