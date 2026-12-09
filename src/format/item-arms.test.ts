// oxlint-disable max-statements, typescript/no-non-null-assertion, typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion, unicorn/consistent-function-scoping, unicorn/no-useless-undefined, unicorn/no-null, oxc/no-map-spread -- a test: one shape and its refusals in turn, rows read back from the fixture
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ItemArmsSchema, itemArmsRules } from './item-arms.ts'

import type { ArmsItem, ItemArms } from './item-arms.ts'

const ROWS: ArmsItem[] = [
  {
    id: 'weapon.bow',
    kind: 'weapon',
    held: 'items/held/bow/bow.json',
    profile: { family: 'bow' },
  },
  {
    id: 'weapon.blade',
    kind: 'weapon',
    held: 'items/held/blade/blade.json',
    profile: { family: 'melee' },
  },
  {
    id: 'weapon.pike',
    kind: 'weapon',
    held: 'items/held/polearm/pike.json',
    profile: { family: 'thrown' },
  },
  { id: 'tool.hook', kind: 'tool', held: 'items/held/grapple/hook.json' },
  {
    id: 'weapon.gun',
    kind: 'weapon',
    held: 'items/held/firearm/gun.json',
    profile: { family: 'firearm' },
  },
  { id: 'weapon.club', kind: 'weapon' },
]

const ARMS: ItemArms = {
  id: 'arms',
  slots: [
    { id: 'blade', item: 'weapon.blade' },
    { id: 'bow', item: 'weapon.bow' },
    { id: 'pike', item: 'weapon.pike' },
    { id: 'hook', item: 'tool.hook' },
    { id: 'gun', item: 'weapon.gun' },
  ],
  registration: ['bow', 'blade', 'pike', 'hook', 'gun'],
  bindAt: 'entered',
  pause: true,
  primary: 'blade',
  rifle: 'gun',
  secondary: 'bow',
  extras: ['pike'],
  order: ['blade', 'gun', 'bow', 'pike'],
  unlock: ['blade', 'bow'],
  initial: 'blade',
  mount: ['bow', 'pike'],
  refills: [
    { slot: 'bow', kind: 'add-magazine' },
    { slot: 'pike', kind: 'fill-capacity' },
  ],
  upgrades: [
    {
      id: 'pass',
      slot: 'blade',
      kind: 'blade-pass',
      replacement: { item: 'weapon.blade-2', name: 'Keen blade' },
    },
  ],
}

test('HA14: the held arms say what held/slots.json said, in item rows’ terms', (): void => {
  expect(safeParse(ItemArmsSchema, ARMS).success).toBe(true)
  expect(itemArmsRules(ARMS, ROWS)).toEqual([])
  expect(itemArmsRules(undefined, ROWS)).toEqual([])
  expect(safeParse(ItemArmsSchema, { ...ARMS, bindAt: 'later' }).success).toBe(
    false,
  )
  expect(safeParse(ItemArmsSchema, { ...ARMS, slots: [] }).success).toBe(false)
})

test('HA14: each arms reference resolves and fits its slot’s held class', (): void => {
  const errors = (arms: Partial<ItemArms>): string[] =>
    itemArmsRules({ ...ARMS, ...arms }, ROWS)
  expect(
    errors({ slots: [...ARMS.slots, { id: 'club', item: 'weapon.club' }] }),
  ).toContain('an arms slot names an item row with a held document')
  expect(
    errors({ slots: [...ARMS.slots, { id: 'bow', item: 'weapon.club' }] }),
  ).toContain('arms slots and their items each once')
  expect(errors({ registration: ['bow'] })).toEqual([
    'arms registration covers every slot once',
  ])
  expect(errors({ unlock: ['sling'] })).toEqual([
    'arms lists name declared slots',
  ])
  expect(errors({ extras: ['bow'] })).toEqual([
    'arms lists name each slot once',
    'arms hands hold every weapon slot once',
  ])
  expect(errors({ extras: ['hook'] })).toEqual([
    'arms hands hold every weapon slot once',
    'arms lists name no tool',
  ])
  expect(errors({ mount: ['hook'] })).toEqual([
    'arms lists name no tool',
    'an arms mount slot holds a bow, polearm or blade',
  ])
  expect(
    errors({ refills: [{ slot: 'blade', kind: 'add-magazine' }] }),
  ).toEqual(['an arms refill fits its slot’s held class, once a slot'])
  const bad =
    'an arms upgrade fits its slot’s held class and swaps in an item no slot holds'
  expect(
    errors({
      upgrades: [{ ...ARMS.upgrades[0]!, kind: 'bow' }],
    }),
  ).toEqual([bad])
  expect(
    errors({
      upgrades: [
        {
          ...ARMS.upgrades[0]!,
          replacement: { item: 'weapon.bow', name: 'x' },
        },
      ],
    }),
  ).toEqual([bad])
})

test('Codex HA14 r1: the old document’s invariants: every weapon in the hands once, a firearm rifle, no tool in a list, a bow power that is its upgrade', (): void => {
  const errors = (arms: Partial<ItemArms>): string[] =>
    itemArmsRules({ ...ARMS, ...arms }, ROWS)
  expect(errors({ extras: [] })).toEqual([
    'arms hands hold every weapon slot once',
  ])
  expect(errors({ rifle: 'pike', extras: [] })).toContain(
    'an arms rifle slot holds a firearm',
  )
  expect(errors({ order: ['blade', 'gun', 'bow', 'pike', 'hook'] })).toEqual([
    'arms lists name no tool',
  ])
  expect(errors({ unlock: ['hook'] })).toEqual(['arms lists name no tool'])
  expect(errors({ initial: 'hook' })).toEqual(['arms lists name no tool'])
  const upgrade = ARMS.upgrades[0]!
  expect(
    safeParse(ItemArmsSchema, {
      ...ARMS,
      upgrades: [{ ...upgrade, replacement: { item: 'bogus', name: 'x' } }],
    }).success,
  ).toBe(false)
  const power = (
    id: string,
    name: string,
    points: number,
  ): Partial<ItemArms> => ({
    upgrades: [
      {
        id: 'charged',
        slot: 'bow',
        kind: 'bow',
        replacement: { item: 'weapon.bow-2', name: 'Long bow' },
        power: {
          kind: 'charged-pierce',
          rows: { id, name, trail: { points } } as never,
        },
      },
    ],
  })
  const message =
    'an arms upgrade fits its slot’s held class and swaps in an item no slot holds'
  expect(errors(power('weapon.bow-2', 'Long bow', 48))).toEqual([])
  expect(errors(power('weapon.other', 'Long bow', 48))).toEqual([message])
  expect(errors(power('weapon.bow-2', 'Short bow', 48))).toEqual([message])
  expect(errors(power('weapon.bow-2', 'Long bow', 49))).toEqual([message])
})

test('Codex HA14 r2: a charged power declares its whole return script; a tool row takes no weapon place', (): void => {
  const rows: unknown = JSON.parse(
    readFileSync(
      new URL('fixtures/bow-power-rows.json', import.meta.url),
      'utf8',
    ),
  )
  const upgrade = (program: object | undefined): object => ({
    ...ARMS,
    upgrades: [
      {
        id: 'charged',
        slot: 'bow',
        kind: 'bow',
        replacement: { item: 'weapon.bow-2', name: 'Long bow' },
        power: {
          kind: 'charged-pierce',
          rows: program === undefined ? rows : { ...(rows as object), program },
        },
      },
    ],
  })
  const parsed = safeParse(ItemArmsSchema, upgrade(undefined))
  expect(parsed.success).toBe(true)
  expect(itemArmsRules(parsed.output as ItemArms, ROWS)).toEqual([])
  expect(
    safeParse(
      ItemArmsSchema,
      upgrade({ ...(rows as { program: object }).program, script: null }),
    ).success,
  ).toBe(false)
  const toolBow = ROWS.map((row: ArmsItem): ArmsItem =>
    row.id === 'weapon.blade'
      ? {
          id: 'weapon.blade',
          kind: 'tool',
          held: 'items/held/blade/blade.json',
        }
      : row,
  )
  expect(itemArmsRules(ARMS, toolBow)).toContain('arms lists name no tool')
})

test('Codex HA14 r3: a slot’s item kind and profile family match its held class', (): void => {
  const swap = (id: string, edit: Partial<ArmsItem>): ArmsItem[] =>
    ROWS.map((row: ArmsItem): ArmsItem =>
      row.id === id ? { ...row, ...edit } : row,
    )
  const message =
    'an arms slot’s item kind and profile family match its held class'
  expect(
    itemArmsRules(
      ARMS,
      swap('weapon.gun', { held: 'items/held/bow/gun.json' }),
    ),
  ).toContain(message)
  expect(
    itemArmsRules(
      ARMS,
      swap('tool.hook', { held: 'items/held/bow/hook.json' }),
    ),
  ).toContain(message)
  expect(itemArmsRules(ARMS, swap('tool.hook', { kind: 'weapon' }))).toContain(
    message,
  )
  expect(
    itemArmsRules(
      ARMS,
      swap('weapon.club', { held: 'items/held/bow/club.json' }),
    ),
  ).toEqual([])
})
