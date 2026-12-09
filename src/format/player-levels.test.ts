// oxlint-disable typescript/no-unsafe-type-assertion, unicorn/consistent-function-scoping, typescript/prefer-readonly-parameter-types, max-statements -- a test: a partial shard cast to the rule input, copies edited inline
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { LootPresentationSchema } from './lootBag.ts'
import { goodIcons, shardPlayerLevelRules } from './player-level-rules.ts'
import { PlayerLevelsSchema, levelAt } from './player-levels.ts'

import type { PlayerLevels } from './player-levels.ts'

const LEVELS: PlayerLevels = {
  version: 1,
  top: 5,
  xp: [100, 250, 500, 900],
  bands: [
    { id: 'novice', from: 1, label: 'Novice' },
    { id: 'veteran', from: 4, label: 'Veteran', colour: 16_755_200 },
  ],
  con: [
    { diff: -3, colour: 8_421_504, label: 'trivial' },
    { diff: 0, colour: 16_777_215, label: 'even' },
    { diff: 3, colour: 16_711_680, label: 'deadly' },
  ],
  sources: [
    { kind: 'kill', xp: 10, scale: 'level' },
    { kind: 'quest', xp: 100 },
  ],
}

function admits(extra: Record<string, unknown>): boolean {
  return safeParse(PlayerLevelsSchema, { ...LEVELS, ...extra }).success
}

test('HA30: one level and XP row, its bands, con colours and XP sources', (): void => {
  expect(admits({})).toBe(true)
  expect(levelAt(LEVELS, 0)).toBe(1)
  expect(levelAt(LEVELS, 250)).toBe(3)
  expect(levelAt(LEVELS, 10_000)).toBe(5)
  // One XP entry a level from 2 to top, rising
  expect(admits({ xp: [100, 250, 500] })).toBe(false)
  expect(admits({ xp: [100, 90, 500, 900] })).toBe(false)
  // Bands start at 1, rise and stay at or below the top
  expect(admits({ bands: [{ id: 'a', from: 2, label: 'A' }] })).toBe(false)
  expect(
    admits({
      bands: [
        { id: 'a', from: 1, label: 'A' },
        { id: 'b', from: 6, label: 'B' },
      ],
    }),
  ).toBe(false)
  expect(
    admits({
      con: [
        { diff: 2, colour: 0, label: 'a' },
        { diff: 1, colour: 0, label: 'b' },
      ],
    }),
  ).toBe(false)
  expect(
    admits({
      sources: [
        { kind: 'kill', xp: 1 },
        { kind: 'kill', xp: 2 },
      ],
    }),
  ).toBe(false)
  expect(admits({ version: 2 })).toBe(false)
})

test('HA30: camp levels and budget bands stay at or below the top level', (): void => {
  const sections = new Map<string, unknown>([['player/levels', LEVELS]])
  const shard = {
    creatures: {
      camps: [
        { id: 'low', level: [1, 5] },
        { id: 'high', level: [3, 9] },
      ],
      population: { budget: { bands: [{ below: 8 }] } },
    },
  } as unknown as Parameters<typeof shardPlayerLevelRules>[0]
  expect(shardPlayerLevelRules(shard, sections)).toEqual([
    'camp high: level band past the top level 5',
    'population budget: a level band past the top level 5',
  ])
  expect(shardPlayerLevelRules(shard, new Map())).toEqual([])
})

test('HA30: a cosmetic icon takes an atlas cell beside the old two; the cosmetics kind is deprecated', (): void => {
  const presentation = (icon: string): boolean =>
    safeParse(LootPresentationSchema, {
      quest: 'q',
      chart: 'c',
      lateKinds: [],
      chime: { sound: 'chime', gain: 1 },
      cosmetics: [{ id: 'hat-1', icon, how: 'found' }],
    }).success
  expect(presentation('hat')).toBe(true)
  expect(presentation('gear:crown')).toBe(true)
  expect(presentation('crown')).toBe(false)
  const used = deprecationsUsed({
    index: {},
    sections: new Map<string, unknown>([
      ['client/plan', { features: [{ kind: 'held.cosmetics' }] }],
    ]),
  }).map((row: Readonly<{ id: string }>): string => row.id)
  expect(used).toContain('progress.cosmetics-kind')
})

test('Codex HA30 r1: band ids once; only goods and cosmetics icons are read as atlas cells', (): void => {
  expect(
    admits({
      bands: [
        { id: 'novice', from: 1, label: 'Novice' },
        { id: 'novice', from: 4, label: 'Veteran' },
      ],
    }),
  ).toBe(false)
  expect(
    goodIcons([
      { goods: [{ icon: 'gem' }], course: { icon: 'legacy:jump' } },
      { presentation: { cosmetics: [{ icon: 'hud:hat' }] } },
    ]),
  ).toEqual([{ icon: 'gem' }, { icon: 'hud:hat' }])
})
