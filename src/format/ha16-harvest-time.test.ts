import { expect, test } from 'vitest'
import * as v from 'valibot'
import { HarvestTimeSchema, harvestSpeciesRules } from './harvest-rows.ts'
import { WorldScenesSchema } from './worldScenes.ts'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { outputFixture } from '../test/helpers/output-fixture.ts'
import { assembleOutputShardfile, parseOutputIndex } from './outputIndex.ts'
import { parseShardfile, shardfileRules } from './shardSchema.ts'
import { readSpecies } from './speciesPrograms.ts'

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

test('a shard admits a species harvest time through its rows and the older species contract', () => {
  const species = { id: 'fixture.creature', kind: 'own.label', label: 'Fixture', aggressive: false, lockable: true,
    dims: { bodyY: 1, bodyHalfLen: 0.5, bodyRadius: 0.3, headRadius: 0.3, legLen: 0.5, feet: [], halfWidth: 0.4 },
    variants: [{ id: 'plain', label: 'Plain', rarity: 'common' as const, weight: 1, scale: [1, 1] as [number, number], hp: 25,
      mods: { speed: 1, chargeDist: 1, damageTaken: 1, chargeDamage: 0, relentless: false } }],
    harvest: [{ item: 'own.trophy', count: 2 }], harvestTime: { seconds: 1.5, tool: true, keep: true } }
  const shard = outputFixture()
  shard.rows.species.push(structuredClone(species))
  shard.items.catalogue = [...(shard.items.catalogue ?? []), { id: 'own.trophy', label: 'Own trophy', icon: 'star', travels: true }]
  expect(parseShardfile(shard).rows.species.at(-1)?.harvestTime).toEqual({ seconds: 1.5, tool: true, keep: true })
  // a tool needs no held equipment section: no section rule names the time or the tool
  expect(shardfileRules(shard, new Map()).filter(error => /harvest|held/u.test(error))).toEqual([])
  expect(readSpecies({ id: species.id, kind: species.kind, label: species.label, variants: species.variants, harvest: species.harvest, harvestTime: { seconds: 2 } }).harvestTime).toEqual({ seconds: 2 })
  const timeless = structuredClone(shard)
  const last = timeless.rows.species.at(-1)
  if (last !== undefined) delete last.harvest
  expect(shardfileRules(timeless)).toContain('species fixture.creature: a harvest time needs harvest drops')
  const wrong = structuredClone(shard)
  Reflect.set(wrong.rows.species.at(-1) ?? {}, 'harvestTime', { seconds: 0 })
  expect((): unknown => parseShardfile(wrong)).toThrow()
})

test('a view program lands up to 512 channels', async () => {
  const { ViewProgramSchema } = await import('./viewProgram.ts')
  const program = (channels: number): unknown => ({ system: 'fixture', budget: { pages: 2, ioBytes: 65_536, fuel: 1_000_000, targetMs: 2 },
    samples: [{ kind: 'clock' }], transforms: [], bounds: { translation: 600, scale: [0, 4], shear: 0.2 },
    channels: Array.from({ length: channels }, (_row: unknown, at: number) => ({ kind: 'look', look: 'fixture-look', param: `p${String(at)}` })) })
  expect(v.safeParse(ViewProgramSchema, program(512)).issues?.map(issue => issue.message)).toBeUndefined()
  expect(v.safeParse(ViewProgramSchema, program(513)).success).toBe(false)
})

test('an output whose actors/species section carries a timed harvest with a tool assembles, with no held equipment', () => {
  const root = fileURLToPath(new URL('../test/fixtures/cli-fixture/', import.meta.url))
  const read = (file: string): unknown => JSON.parse(readFileSync(root + file, 'utf8'))
  const index = parseOutputIndex(read('shard.json'))
  const sections = new Map<string, unknown>(index.sections.map(entry => [entry.name, read(entry.path)]))
  expect(sections.has('held/equipment')).toBe(false)
  const timed = (time: unknown): ReadonlyMap<string, unknown> => {
    const out = new Map(sections)
    const species = { id: 'fixture.creature', kind: 'own.label', label: 'Fixture', aggressive: false, lockable: true,
      dims: { bodyY: 1, bodyHalfLen: 0.5, bodyRadius: 0.3, headRadius: 0.3, legLen: 0.5, feet: [], halfWidth: 0.4 },
      variants: [{ id: 'plain', label: 'Plain', rarity: 'common', weight: 1, scale: [1, 1], hp: 25, mods: { speed: 1, chargeDist: 1, damageTaken: 1, chargeDamage: 0, relentless: false } }],
      harvest: [{ item: 'own.trophy', count: 1 }], harvestTime: time }
    out.set('actors/species', { rows: { species: [species] } })
    const items = structuredClone(out.get('combat/items')) as { items: { catalogue?: unknown[] } }
    items.items.catalogue = [...(items.items.catalogue ?? []), { id: 'own.trophy', label: 'Own trophy', icon: 'star', travels: true }]
    out.set('combat/items', items)
    return out
  }
  const shard = assembleOutputShardfile(index, timed({ seconds: 1.5, tool: true, keep: true }))
  expect(shard.rows.species[0]?.harvestTime).toEqual({ seconds: 1.5, tool: true, keep: true })
  expect(shardfileRules(shard, timed({ seconds: 1.5, tool: true, keep: true }))).toEqual([])
  expect((): unknown => assembleOutputShardfile(index, timed({ seconds: 0 }))).toThrow()
})
