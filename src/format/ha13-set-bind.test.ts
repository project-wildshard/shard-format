import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientFeatureSchema } from './clientPlan.ts'

// HOST-AUDIT HA13 (lane ha13-3): `world.bind-sets`' fields ride on the `world.sets` row as an optional `bind`, so the
// engine stands the binding from the sets it binds and the kind can go. Same fields, same bounds.
const set = {
  place: 'hut',
  id: 'hut',
  name: 'Hut',
  file: 'world/sets/hut.json',
  pois: [],
  // The row's own one-letter keys: x, z and r
  ...Object.fromEntries([
    ['x', 0],
    ['z', 0],
    ['r', 4],
  ]),
}
const bind = {
  placed: ['hut', 'wreck'],
  groups: [{ id: 'wreck', placed: ['wreck'] }],
  quest: 'one.quest',
}

test('world.sets takes an optional bind with the binding fields', (): void => {
  expect(
    parse(ClientFeatureSchema, { kind: 'world.sets', rows: [set], bind }),
  ).toEqual({ kind: 'world.sets', rows: [set], bind })
  const { quest: _quest, ...questless } = bind
  expect(
    parse(ClientFeatureSchema, {
      kind: 'world.sets',
      rows: [set],
      bind: questless,
    }),
  ).toEqual({ kind: 'world.sets', rows: [set], bind: questless })
  expect(
    parse(ClientFeatureSchema, { kind: 'world.sets', rows: [set] }),
  ).toEqual({ kind: 'world.sets', rows: [set] })
})

const refused = (value: unknown): boolean =>
  !safeParse(ClientFeatureSchema, {
    kind: 'world.sets',
    rows: [set],
    bind: value,
  }).success

test('a bind keeps the binding row bounds', (): void => {
  expect(refused({ ...bind, groups: [...bind.groups, ...bind.groups] })).toBe(
    true,
  )
  expect(refused({ ...bind, placed: ['Bad name'] })).toBe(true)
  expect(refused({ ...bind, extra: true })).toBe(true)
  expect(refused({ groups: [] })).toBe(true)
})

test('the world.bind-sets kind is deleted: the sets row carries the binding', (): void => {
  expect(
    safeParse(ClientFeatureSchema, { kind: 'world.bind-sets', ...bind })
      .success,
  ).toBe(false)
})
