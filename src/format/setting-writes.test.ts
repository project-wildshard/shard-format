// oxlint-disable typescript/no-non-null-assertion, typescript/no-unnecessary-type-assertion, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, eslint/max-statements, unicorn/consistent-function-scoping, eslint/max-lines-per-function -- a test: rows built inline, state fields cast to the declared shape
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  settingFlagErrors,
  settingIndexErrors,
  settingWriteErrors,
} from './setting-writes.ts'
import { SettingSchema, widgetRules } from './ui-widgets.ts'

import type { IndexField } from './setting-writes.ts'

const SETTING = {
  kind: 'setting',
  id: 'difficulty',
  label: 'Difficulty',
  group: 'game',
  options: [
    { id: 'calm', label: 'Calm', flag: 'calm-mode' },
    { id: 'hard', label: 'Hard' },
  ],
  default: 'calm',
  writes: { state: 'difficulty', scope: 'player' },
  index: { state: 'difficulty-index', scope: 'player' as const },
}

test('HA28: a setting writes the chosen option’s index to player state and sets its option’s flag', (): void => {
  expect(safeParse(SettingSchema, SETTING).success).toBe(true)
  expect(
    safeParse(SettingSchema, {
      ...SETTING,
      index: { state: 'difficulty-index', scope: 'shared' },
    }).success,
  ).toBe(false)
  expect(settingWriteErrors(SETTING, new Set(['calm-mode']))).toEqual([])
  expect(settingWriteErrors(SETTING, new Set())).toEqual([
    'ui difficulty: a setting flag is a declared quest flag',
  ])
  const twice = {
    ...SETTING,
    options: [
      { id: 'calm', label: 'Calm', flag: 'mode' },
      { id: 'hard', label: 'Hard', flag: 'mode' },
    ],
  }
  expect(settingWriteErrors(twice, undefined)).toEqual([
    'ui difficulty: each setting flag on one option',
  ])
})

test('HA28: the index is a declared numeric field, the flag a declared quest flag', (): void => {
  const parsed = safeParse(SettingSchema, SETTING)
  if (!parsed.success) {
    throw new Error('Missing setting')
  }
  const state = {
    player: [
      { name: 'difficulty', type: 'string', default: 'calm' },
      { name: 'difficulty-index', type: 'i32', default: 0 },
    ],
    shared: [],
  }
  const declared = {
    slots: new Set<string>(),
    action: (): boolean => true,
    flags: new Set(['calm-mode']),
  }
  const rules = (fields: typeof state, flags: ReadonlySet<string>): string[] =>
    widgetRules([parsed.output], {
      ui: [],
      state: fields as never,
      declared: { ...declared, flags },
    })
  expect(rules(state, declared.flags)).toEqual([])
  expect(rules(state, new Set())).toEqual([
    'ui difficulty: a setting flag is a declared quest flag',
  ])
  expect(
    rules(
      { ...state, player: [state.player[0]!] } as typeof state,
      declared.flags,
    ).length,
  ).toBeGreaterThan(0)
})

test('Codex HA28 r1: the index field holds every option’s place; a flag belongs to one setting', (): void => {
  const fields = (min?: number, max?: number): IndexField[] => [
    {
      name: 'difficulty-index',
      ...(min === undefined ? {} : { min }),
      ...(max === undefined ? {} : { max }),
    },
  ]
  expect(settingIndexErrors(SETTING, fields())).toEqual([])
  expect(settingIndexErrors(SETTING, fields(0, 1))).toEqual([])
  expect(settingIndexErrors(SETTING, fields(0, 0))).toEqual([
    "ui difficulty: the index field's bounds hold every option's place",
  ])
  expect(settingIndexErrors(SETTING, fields(1))).toEqual([
    "ui difficulty: the index field's bounds hold every option's place",
  ])
  const other = {
    ...SETTING,
    id: 'pace',
    writes: { state: 'pace', scope: 'player' },
    index: { state: 'pace-index', scope: 'player' as const },
  }
  expect(settingFlagErrors([SETTING])).toEqual([])
  expect(settingFlagErrors([SETTING, other])).toEqual([
    'a setting flag belongs to one setting',
  ])
  const parsed = safeParse(SettingSchema, SETTING)
  const second = safeParse(SettingSchema, other)
  if (!parsed.success || !second.success) {
    throw new Error('Missing setting')
  }
  const state = {
    player: [
      { name: 'difficulty', type: 'string', default: 'calm' },
      { name: 'difficulty-index', type: 'i32', default: 0, max: 0 },
      { name: 'pace-index', type: 'i32', default: 0, max: 0 },
      { name: 'pace', type: 'string', default: 'calm' },
    ],
    shared: [],
  }
  expect(
    widgetRules([parsed.output, second.output], {
      ui: [],
      state: state as never,
    }),
  ).toEqual([
    "ui difficulty: the index field's bounds hold every option's place",
    "ui pace: the index field's bounds hold every option's place",
    'a setting flag belongs to one setting',
  ])
})

test('Codex HA28 r2: one setting owns each index field', (): void => {
  const pace = {
    ...SETTING,
    id: 'pace',
    writes: { state: 'pace', scope: 'player' },
    options: [
      { id: 'slow', label: 'Slow' },
      { id: 'fast', label: 'Fast' },
    ],
  }
  expect(settingFlagErrors([SETTING, pace])).toEqual([
    'a setting index field belongs to one setting',
  ])
  expect(
    settingFlagErrors([
      SETTING,
      { ...pace, index: { state: 'pace-index', scope: 'player' as const } },
    ]),
  ).toEqual([])
})

test('Codex HA28 r3: a setting with an index or flags owns its writes field', (): void => {
  const plain = {
    ...SETTING,
    id: 'plain',
    index: undefined,
    options: [
      { id: 'calm', label: 'Calm' },
      { id: 'hard', label: 'Hard' },
    ],
  }
  const { index, ...bare } = plain
  expect(index).toBeUndefined()
  expect(settingFlagErrors([bare, { ...bare, id: 'twin' }])).toEqual([])
  expect(settingFlagErrors([SETTING, bare])).toEqual([
    'a setting with an index or flags owns its writes field',
  ])
})
