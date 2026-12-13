// oxlint-disable id-length -- a pose's and a quaternion's axes are x, y, z and w
import { expect, test } from 'vitest'

import { MOVER_DRIVER_MODULES, lowerMoverMotion } from './moverMotion.ts'
import { parseMovers } from './movers.ts'

// HOST-AUDIT HA12 (W4 cabin doors): the winch's door mode, a native platform its press swings both ways
const door = {
  kind: 'winch',
  mode: 'door',
  seconds: 0.6,
  angle: 1.85,
  rearm: 1.4,
  flag: 'door:cabin-door',
} as const
const at = { x: -11.6, y: 3.8, z: -34.4 }
const euler = { x: 0, y: 0.35, z: 0 }
const trigger = { kind: 'interact', permission: 0 } as const
const leaf = {
  x: 0.4,
  y: 1.05,
  z: 0.03,
  hx: 0.06,
  hy: 1.05,
  hz: 0.475,
  rot: { x: 0, y: 0, z: 0, w: 1 },
}
const bar = { x: -11.4, z: -34.2, hw: 0.1, hd: 0.6, yTop: 5, yBottom: 3.8 }
const when = { all: ['quest:mill-key'] }
const row = (
  driver: object = door,
  extra: object = {},
  press: object = trigger,
): Record<string, unknown> => {
  const lowered = lowerMoverMotion({ trigger: press, driver }, { at, euler })
  return {
    id: 'cabin-door',
    entity: 2002,
    module: lowered.module,
    execution: 'native',
    kind: 'platform',
    at,
    euler,
    enabled: true,
    boxes: [leaf],
    trigger: press,
    driver,
    input: lowered.input,
    ...extra,
  }
}

test('HA12: a door lowers to its own native identity, seconds, angle and rearm; the hinge keeps its', (): void => {
  expect(lowerMoverMotion({ trigger, driver: door }, { at, euler })).toEqual({
    module: MOVER_DRIVER_MODULES.door,
    input: [0.6, 1.85, 1.4],
  })
  expect(MOVER_DRIVER_MODULES.door).not.toBe(MOVER_DRIVER_MODULES.hinge)
  expect(MOVER_DRIVER_MODULES.hinge).toBe(
    '1371d8959aebb567404fc8db59592b0d63f7afeb7060f0b74ea4f12389e6bafd',
  )
  expect(parseMovers([row()])).toHaveLength(1)
})

test('HA12: a door takes an ungated press without a clip, and swings', (): void => {
  for (const press of [
    { kind: 'always' },
    { kind: 'interact', permission: 3 },
    { kind: 'stand', delay: 0 },
  ]) {
    expect((): unknown =>
      lowerMoverMotion({ trigger: press, driver: door }, { at, euler }),
    ).toThrow(/ungated press/u)
  }
  const track = {
    clip: 'door',
    duration: 1,
    loop: 'once',
    speed: 1,
    times: [0, 1],
    position: [
      [0, 0, 0],
      [0, 0, 0],
    ],
  }
  expect((): unknown =>
    lowerMoverMotion({ trigger, driver: door, track }, { at, euler }),
  ).toThrow(/ungated press/u)
  for (const bad of [
    { ...door, angle: 0 },
    { ...door, seconds: 0 },
    { ...door, rearm: -1 },
    { ...door, flag: '' },
    { ...door, flag: 'door cabin' },
  ]) {
    expect((): unknown =>
      lowerMoverMotion({ trigger, driver: bad }, { at, euler }),
    ).toThrow()
  }
})

test('HA12: a door is a native platform that nothing else ends or restores', (): void => {
  const { execution: _execution, ...guest } = row()
  expect((): unknown => parseMovers([guest])).toThrow(/native platform/u)
  expect((): unknown => parseMovers([row(door, { kind: 'static' })])).toThrow()
  expect((): unknown =>
    parseMovers([row(door, { atEnd: { field: 5, equals: 1 } })]),
  ).toThrow(/native platform/u)
})

test('HA12: a press condition and its per-player bar are a door’s', (): void => {
  const gated = { ...trigger, when }
  expect(parseMovers([row({ ...door, bar }, {}, gated)])).toHaveLength(1)
  expect(parseMovers([row(door, {}, gated)])).toHaveLength(1)
  // A bar with no condition to lift on
  expect((): unknown => parseMovers([row({ ...door, bar })])).toThrow(
    /press condition/u,
  )
  // A bar stands above its bottom
  expect((): unknown =>
    parseMovers([row({ ...door, bar: { ...bar, yTop: 3 } }, {}, gated)]),
  ).toThrow()
  // No other mover reads a press condition yet
  const plain = {
    id: 'raft',
    entity: 2003,
    module: MOVER_DRIVER_MODULES.ride,
    execution: 'native',
    kind: 'platform',
    at,
    euler: { x: 0, y: 0, z: 0 },
    enabled: true,
    boxes: [leaf],
    trigger: { ...trigger, when },
    driver: { kind: 'winch', mode: 'ride', dwell: 1, gate: false },
    track: {
      clip: 'raft',
      duration: 2,
      loop: 'once',
      speed: 1,
      times: [0, 2],
      position: [
        [at.x, at.y, at.z],
        [at.x + 1, at.y, at.z],
      ],
    },
    input: [at.x, at.y, at.z, at.x + 1, at.y, at.z, 2, 0, 1],
  }
  expect((): unknown => parseMovers([plain])).toThrow(/door/u)
})
