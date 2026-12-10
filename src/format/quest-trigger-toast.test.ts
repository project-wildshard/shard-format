// HOST-AUDIT HA16: a trigger may name the line its player sees as it raises the flag (a found secret's toast)
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { QuestDataSchema, questDataRules } from './quests.ts'

import type { QuestData } from './quests.ts'

const data = (trigger: Record<string, unknown>): unknown => ({
  flags: ['found'],
  quests: [],
  triggers: [{ id: 'spot', flag: 'found', ...trigger }],
  dialogue: [],
})
const REGION = { kind: 'region', x: 4, z: -3, radius: 1.8, when: { world: { height: { min: 1.2, max: 2.8 } } } }

test('every trigger kind takes an optional toast; the region keeps its height band', () => {
  for (const trigger of [REGION, { kind: 'death', tag: 'wolf' }, { kind: 'script', condition: 'near' }, { kind: 'sense', sense: 'seen' },
    { kind: 'weather', weather: 'sky', state: 'rain' }, { kind: 'weather.strike', weather: 'sky', strike: 'bolt' }]) {
    const parsed = safeParse(QuestDataSchema, data({ ...trigger, toast: 'You found a hidden place' }))
    expect(parsed.success, trigger.kind).toBe(true)
    expect(safeParse(QuestDataSchema, data(trigger)).success, trigger.kind).toBe(true)
  }
  const parsed = safeParse(QuestDataSchema, data({ ...REGION, toast: 'You found a hidden place' }))
  expect(parsed.success && questDataRules(parsed.output as QuestData)).toEqual([])
})

test('a toast is a line of text, never empty or past 512 characters', () => {
  expect(safeParse(QuestDataSchema, data({ ...REGION, toast: '' })).success).toBe(false)
  expect(safeParse(QuestDataSchema, data({ ...REGION, toast: 'x'.repeat(513) })).success).toBe(false)
  expect(safeParse(QuestDataSchema, data({ ...REGION, toast: 3 })).success).toBe(false)
})
