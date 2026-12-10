import { expect, test } from 'vitest'
import * as v from 'valibot'
import { HarvestTimeSchema, harvestSpeciesRules } from './harvest-rows.ts'
import { WorldScenesSchema } from './worldScenes.ts'

// HOST-AUDIT HA16: a species' timed harvest and an attached world-scene step
test('a harvest time takes seconds (0 < s <= 60), an optional tool and keep, nothing else', () => {
  expect(v.parse(HarvestTimeSchema, { seconds: 1.5 })).toEqual({ seconds: 1.5 })
  expect(v.parse(HarvestTimeSchema, { seconds: 1.5, tool: true, keep: true })).toEqual({ seconds: 1.5, tool: true, keep: true })
  for (const bad of [{ seconds: 0 }, { seconds: 61 }, { seconds: Number.POSITIVE_INFINITY }, { seconds: 1, tool: 'knife' }, { seconds: 1, beat: [] }, {}])
    expect(v.safeParse(HarvestTimeSchema, bad).success).toBe(false)
})

test('a harvest time needs drops to give', () => {
  const row = { id: 'deer', variants: [{ id: 'hind' }], harvestTime: { seconds: 1 } }
  expect(harvestSpeciesRules([row])).toEqual(['species deer: a harvest time needs harvest drops'])
  expect(harvestSpeciesRules([{ ...row, harvest: [{ item: 'hide', count: 1 }] }])).toEqual([])
})

test('a world-scene step may be attached, never on an explorer-only step', () => {
  const scenes = (step: Record<string, unknown>): unknown => ({ version: 1, libraries: [], materials: [], steps: [{ id: 'pool', scene: 'scenes/pool.json', ...step }] })
  expect(v.parse(WorldScenesSchema, scenes({ attach: true })).steps[0]?.attach).toBe(true)
  expect(v.safeParse(WorldScenesSchema, scenes({ attach: false })).success).toBe(false)
  expect(v.safeParse(WorldScenesSchema, scenes({ attach: true, load: 'explorer' })).success).toBe(false)
})
