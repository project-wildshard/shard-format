// oxlint-disable eslint/id-length -- x and z are the world axes a region trigger stands on
// HOST-AUDIT HA16: a trigger may name the line its player sees as it raises the flag (a found secret's toast)
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { QuestDataSchema, questDataRules } from './quests.ts'

type Row = Readonly<Record<string, unknown>>

const REGION: Row = {
  kind: 'region',
  x: 4,
  z: -3,
  radius: 1.8,
  when: { world: { height: { min: 1.2, max: 2.8 } } },
}
const KINDS: readonly Row[] = [
  REGION,
  { kind: 'death', tag: 'wolf' },
  { kind: 'script', condition: 'near' },
  { kind: 'sense', sense: 'seen' },
  { kind: 'weather', weather: 'sky', state: 'rain' },
  { kind: 'weather.strike', weather: 'sky', strike: 'bolt' },
]
const TOAST = 'You found a hidden place'
const LONGEST = 512

function data(trigger: Row): unknown {
  return {
    flags: ['found'],
    quests: [],
    triggers: [{ id: 'spot', flag: 'found', ...trigger }],
    dialogue: [],
  }
}
function admits(trigger: Row): boolean {
  return safeParse(QuestDataSchema, data(trigger)).success
}

test('every trigger kind takes an optional toast', (): void => {
  for (const trigger of KINDS) {
    expect(admits({ ...trigger, toast: TOAST })).toBe(true)
    expect(admits(trigger)).toBe(true)
  }
})

test('a region trigger with a toast keeps its height band and its rules', (): void => {
  const parsed = safeParse(QuestDataSchema, data({ ...REGION, toast: TOAST }))
  if (!parsed.success) {
    throw new Error('a region trigger with a toast')
  }
  expect(questDataRules(parsed.output)).toEqual([])
  expect(parsed.output.triggers[0]?.toast).toBe(TOAST)
})

test('a toast is a line of text, never empty or past 512 characters', (): void => {
  expect(admits({ ...REGION, toast: '' })).toBe(false)
  expect(admits({ ...REGION, toast: 'a'.repeat(LONGEST + 1) })).toBe(false)
  expect(admits({ ...REGION, toast: 3 })).toBe(false)
})
