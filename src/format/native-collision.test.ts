// oxlint-disable eslint/id-length -- x, y and z are the format's axis names
// HOST-AUDIT HA11 (G6): `world/native-collision` holds a native world's collision bake (its floor lattice and its solids)
// beside its terrain, so a bake reader reads it there instead of from `world/physics`.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeCollisionSchema } from './native-collision.ts'
import { isPlatformDataSection } from './outputFields.ts'
import { parsePlatformDataSection } from './platformDataSections.ts'
import { WorldPhysicsSchema } from './worldPhysics.ts'

const GROUND = {
  rows: 255,
  cols: 255,
  heights: { file: 'data/physics-ground.bin' },
  friction: 0.9,
  groups: 131_071,
  scale: { x: 500, y: 1, z: 500 },
  at: { x: 0, y: 0, z: 0 },
}
const WALL = {
  shape: 1,
  at: [250.2, 170, 0],
  half: [1, 230, 252],
  rot: [0, 0, 0, 1],
  friction: 0.5,
  groups: 131_071,
  material: 'edge',
  // oxlint-disable-next-line unicorn/no-null -- A world solid on no body names null.
  body: null,
}
const BAKE = {
  version: 1,
  rig: 'segments',
  provenance: 'piece',
  ground: GROUND,
  solids: [WALL, { ...WALL, at: [-250.2, 170, 0] }],
}

test('HA11: a collision bake is world/physics without its population', (): void => {
  expect(safeParse(NativeCollisionSchema, BAKE).success).toBe(true)
  const physics = { ...BAKE, actors: [], herds: [] }
  expect(safeParse(WorldPhysicsSchema, physics).success).toBe(true)
  // The same floor and solids admit in both homes, so a move keeps every byte the reader reads
  expect(safeParse(NativeCollisionSchema, physics).success).toBe(false)
  expect(
    safeParse(NativeCollisionSchema, {
      ...BAKE,
      ground: { ...GROUND, cols: 254 },
    }).success,
  ).toBe(false)
  expect(
    safeParse(NativeCollisionSchema, { ...BAKE, rig: 'axis' }).success,
  ).toBe(false)
  expect(
    safeParse(NativeCollisionSchema, {
      ...BAKE,
      rig: 'axis',
      provenance: 'tagged',
      solids: [{ ...WALL, shape: 6 }],
    }).success,
  ).toBe(false)
})

test('HA11: parked bodies ride one wave, each id once', (): void => {
  const physics = safeParse(WorldPhysicsSchema, {
    ...BAKE,
    actors: [],
    herds: [],
    parked: [],
  })
  expect(physics.success).toBe(true)
  expect(
    safeParse(NativeCollisionSchema, { ...BAKE, parked: [] }).success,
  ).toBe(true)
  expect(
    safeParse(NativeCollisionSchema, { ...BAKE, parked: [{ id: 'body' }] })
      .success,
  ).toBe(false)
})

test('HA11: the bake is a platform data section, outside the manifest', (): void => {
  expect(isPlatformDataSection('world/native-collision')).toBe(true)
  const parsed = safeParse(NativeCollisionSchema, BAKE)
  if (!parsed.success) {
    throw new Error('bake')
  }
  expect(parsePlatformDataSection('world/native-collision', BAKE)).toEqual(
    parsed.output,
  )
  expect((): unknown =>
    parsePlatformDataSection('world/native-collision', {
      ...BAKE,
      actors: [],
    }),
  ).toThrow()
})
