// oxlint-disable id-length, typescript/prefer-readonly-parameter-types -- a pose's and a quaternion's axes are x, y, z and w; parsed mover rows are valibot's mutable output
import { expect, test } from 'vitest'

import { parseMovers } from './movers.ts'

// HOST-AUDIT HA13: a mover names the drawn owner a client poses from it (a scene object or a scene chain), where a
// one-zone `world.movers` plan row bound it by id
const rot = { x: 0, y: 0, z: 0, w: 1 }
const base = {
  entity: 1,
  module: 'a'.repeat(64),
  at: { x: 0, y: 0, z: 0 },
  euler: { x: 0, y: 0, z: 0 },
  enabled: true,
  input: [],
}
const boat = {
  ...base,
  id: 'boat',
  kind: 'static',
  boxes: [{ x: 0, y: 0, z: 0, hx: 1, hy: 1, hz: 2, rot }],
}
const bridge = {
  ...base,
  id: 'bridge',
  entity: 2,
  kind: 'chain',
  boxes: [],
  chain: {
    segments: [
      { x: 0, y: 0, z: 0, rot, hz: 1 },
      { x: 0, y: 0, z: 2, rot, hz: 1 },
    ],
    hx: 1,
    hy: 0.1,
    mass: 5,
  },
}

test('admits an object owner with its mooring look and a chain owner', (): void => {
  const rows = parseMovers([
    {
      ...boat,
      view: {
        kind: 'object',
        owner: 'boat',
        moor: { look: 'moor', water: -0.4, cleats: [1, 2] },
      },
    },
    { ...bridge, view: { kind: 'chain', owner: 'bridge.deck' } },
  ])
  expect(rows.map((row): string | undefined => row.view?.owner)).toEqual([
    'boat',
    'bridge.deck',
  ])
})

test('refuses a chain owner on a box mover, an object owner on a chain, and an unknown member', (): void => {
  expect((): unknown =>
    parseMovers([{ ...boat, view: { kind: 'chain', owner: 'boat' } }]),
  ).toThrow(/view kind/u)
  expect((): unknown =>
    parseMovers([{ ...bridge, view: { kind: 'object', owner: 'bridge' } }]),
  ).toThrow(/view kind/u)
  expect((): unknown =>
    parseMovers([
      { ...boat, view: { kind: 'object', owner: 'boat', scale: 2 } },
    ]),
  ).toThrow()
})
