// HOST-AUDIT HA16: a species' timed harvest
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { outputFixture } from '../test/helpers/output-fixture.ts'
import { HarvestTimeSchema, harvestSpeciesRules } from './harvest-rows.ts'
import { assembleOutputShardfile, parseOutputIndex } from './outputIndex.ts'
import { parseShardfile, shardfileRules } from './shardSchema.ts'
import { readSpecies } from './speciesPrograms.ts'

import type { Shardfile } from './shardSchema.ts'

const TIMED = { seconds: 1.5, tool: true, keep: true }
const DROPS = [{ item: 'own.trophy', count: 1 }]
const VARIANTS = [
  {
    id: 'plain',
    label: 'Plain',
    rarity: 'common' as const,
    weight: 1,
    scale: [1, 1] as [number, number],
    hp: 25,
    mods: {
      speed: 1,
      chargeDist: 1,
      damageTaken: 1,
      chargeDamage: 0,
      relentless: false,
    },
  },
]
const SPECIES = {
  id: 'fixture.creature',
  kind: 'own.label',
  label: 'Fixture',
  aggressive: false,
  lockable: true,
  dims: {
    bodyY: 1,
    bodyHalfLen: 0.5,
    bodyRadius: 0.3,
    headRadius: 0.3,
    legLen: 0.5,
    feet: [],
    halfWidth: 0.4,
  },
  variants: VARIANTS,
  harvest: DROPS,
  harvestTime: TIMED,
}
const TROPHY = {
  id: 'own.trophy',
  label: 'Own trophy',
  icon: 'star' as const,
  travels: true,
}
const FIXTURE = fileURLToPath(
  new URL('../test/fixtures/cli-fixture/', import.meta.url),
)

function readFixture(file: string): unknown {
  return JSON.parse(readFileSync(FIXTURE + file, 'utf8'))
}
/** The fixture shard with the timed species and its trophy */
function timedShard(): Shardfile {
  const shard = outputFixture()
  shard.rows.species.push(structuredClone(SPECIES))
  shard.items.catalogue = [...(shard.items.catalogue ?? []), TROPHY]
  return shard
}
/** The fixture's sections with the timed species in actors/species and its trophy catalogued */
function timedSections(time: unknown): Map<string, unknown> {
  const index = parseOutputIndex(readFixture('shard.json'))
  const sections = new Map<string, unknown>(
    index.sections.map(
      (entry: Readonly<{ name: string; path: string }>): [string, unknown] => [
        entry.name,
        readFixture(entry.path),
      ],
    ),
  )
  const items: unknown =
    Reflect.get(sections.get('combat/items') ?? {}, 'items') ?? {}
  const catalogue: unknown = Reflect.get(items ?? {}, 'catalogue')
  const listed: unknown[] = Array.isArray(catalogue) ? catalogue : []
  Reflect.set(items ?? {}, 'catalogue', [...listed, TROPHY])
  sections.set('actors/species', {
    rows: { species: [{ ...SPECIES, harvestTime: time }] },
  })
  return sections
}

test('a harvest time takes seconds (0 < s <= 60), an optional tool, keep and step surface, nothing else', (): void => {
  expect(parse(HarvestTimeSchema, { seconds: 1.5 })).toEqual({ seconds: 1.5 })
  expect(parse(HarvestTimeSchema, TIMED)).toEqual(TIMED)
  expect(parse(HarvestTimeSchema, { seconds: 1, step: 'litter' })).toEqual({
    seconds: 1,
    step: 'litter',
  })
  const refused = [
    { seconds: 1, step: 'lava' },
    { seconds: 1, step: 1 },
    { seconds: 0 },
    { seconds: 61 },
    { seconds: Number.POSITIVE_INFINITY },
    { seconds: 1, tool: 'blade' },
    { seconds: 1, beat: [] },
    {},
  ].filter(
    (row: Readonly<Record<string, unknown>>): boolean =>
      safeParse(HarvestTimeSchema, row).success,
  )
  expect(refused).toEqual([])
})

test('a harvest time needs drops to give', (): void => {
  const row = {
    id: 'fixture.creature',
    variants: [{ id: 'plain' }],
    harvestTime: { seconds: 1 },
  }
  expect(harvestSpeciesRules([row])).toEqual([
    'species fixture.creature: a harvest time needs harvest drops',
  ])
  expect(harvestSpeciesRules([{ ...row, harvest: DROPS }])).toEqual([])
})

test('a shard admits a species harvest time through its rows and the older species contract', (): void => {
  expect(parseShardfile(timedShard()).rows.species.at(-1)?.harvestTime).toEqual(
    TIMED,
  )
  const older = {
    id: SPECIES.id,
    kind: SPECIES.kind,
    label: SPECIES.label,
    variants: VARIANTS,
    harvest: DROPS,
    harvestTime: { seconds: 2 },
  }
  expect(readSpecies(older).harvestTime).toEqual({ seconds: 2 })
  const timeless = timedShard()
  Reflect.deleteProperty(timeless.rows.species.at(-1) ?? {}, 'harvest')
  expect(shardfileRules(timeless)).toContain(
    'species fixture.creature: a harvest time needs harvest drops',
  )
  const wrong = timedShard()
  Reflect.set(wrong.rows.species.at(-1) ?? {}, 'harvestTime', { seconds: 0 })
  expect((): unknown => parseShardfile(wrong)).toThrow()
})

test('an output whose actors/species carries a timed harvest with a tool assembles, with no held equipment', (): void => {
  const index = parseOutputIndex(readFixture('shard.json')),
    sections = timedSections(TIMED)
  expect(sections.has('held/equipment')).toBe(false)
  const shard = assembleOutputShardfile(index, sections)
  expect(shard.rows.species[0]?.harvestTime).toEqual(TIMED)
  expect(shardfileRules(shard, sections)).toEqual([])
  expect((): unknown =>
    assembleOutputShardfile(index, timedSections({ seconds: 0 })),
  ).toThrow()
  const stepped = { ...TIMED, step: 'litter' }
  expect(
    assembleOutputShardfile(index, timedSections(stepped)).rows.species[0]
      ?.harvestTime,
  ).toEqual(stepped)
})
