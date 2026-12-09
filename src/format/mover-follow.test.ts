// oxlint-disable id-length -- a pose's and a quaternion's axes are x, y, z and w
import { expect, test } from 'vitest'

import { MOVER_DRIVER_MODULES, lowerMoverMotion } from './moverMotion.ts'
import { parseMovers } from './movers.ts'

// HOST-AUDIT HA17: a native platform the engine poses from a named body each tick (a huge mount's deck)
const follow = {
  kind: 'follow',
  body: 'old-whale',
  offset: [0, 4, -1],
  yaw: 0.5,
  carry: true,
  clearance: 3,
} as const
const at = { x: 0, y: 0, z: 0 }
const euler = { x: 0, y: 0, z: 0 }
const trigger = { kind: 'always' } as const
const box = {
  x: 0,
  y: 0,
  z: 0,
  hx: 3,
  hy: 0.2,
  hz: 6,
  rot: { x: 0, y: 0, z: 0, w: 1 },
}
const row = (
  driver: object = follow,
  extra: object = {},
): Record<string, unknown> => {
  const lowered = lowerMoverMotion({ trigger, driver }, { at, euler })
  return {
    id: 'whale-deck',
    entity: 9,
    module: lowered.module,
    execution: 'native',
    kind: 'platform',
    at,
    euler,
    enabled: true,
    boxes: [box],
    trigger,
    driver,
    input: lowered.input,
    ...extra,
  }
}

test('HA17: a follow driver lowers to its native identity, offset, yaw, carry and clearance', (): void => {
  expect(lowerMoverMotion({ trigger, driver: follow }, { at, euler })).toEqual({
    module: MOVER_DRIVER_MODULES.follow,
    input: [0, 4, -1, 0.5, 1, 3],
  })
  const { yaw: _yaw, ...level } = follow
  expect(
    lowerMoverMotion(
      { trigger, driver: { ...level, carry: false } },
      { at, euler },
    ).input,
  ).toEqual([0, 4, -1, 0, 0, 3])
  expect(parseMovers([row()])).toHaveLength(1)
})

test('HA17: a follow driver is a native platform with an always trigger, no clip, carry or end', (): void => {
  expect((): unknown =>
    lowerMoverMotion(
      { trigger: { kind: 'interact', permission: 0 }, driver: follow },
      { at, euler },
    ),
  ).toThrow('A follow driver takes an always trigger without a clip')
  expect((): unknown =>
    parseMovers([row(follow, { execution: undefined })]),
  ).toThrow()
  expect((): unknown =>
    parseMovers([row(follow, { kind: 'static' })]),
  ).toThrow()
  expect((): unknown =>
    parseMovers([row(follow, { atEnd: { field: 5, equals: 1, signal: 'x' } })]),
  ).toThrow()
  for (const bad of [
    { clearance: 0.1 },
    { clearance: 21 },
    { offset: [0, 51, 0] },
    { yaw: 4 },
    { body: '' },
  ]) {
    expect((): unknown =>
      lowerMoverMotion(
        { trigger, driver: { ...follow, ...bad } },
        { at, euler },
      ),
    ).toThrow()
  }
})
