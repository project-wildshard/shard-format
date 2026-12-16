// oxlint-disable typescript/no-unsafe-type-assertion -- a test: schema entries
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  QuestTablePageEntrySchema,
  QuestTablePageSchema,
} from './quest-page-parts.ts'

type Json = Record<string, unknown>

// HOST-AUDIT HA19 (lane quest-page, 0.118): a page row carries its own entry, so no plan row names the page or its spawns
const EQUIPMENT: Json = {
  ranged: 'gate.ranged',
  animals: 'gate.animals',
  sounds: 'gate.sounds',
}
const admits = (entry: unknown): boolean =>
  safeParse(QuestTablePageEntrySchema, entry).success
const entries = (schema: unknown): Json => (schema as { entries: Json }).entries

test('quest-page 0.118: a page row may carry its entry', (): void => {
  const member = entries(QuestTablePageSchema)['entry'] as {
    type: string
    wrapped: unknown
  }
  expect(member.type).toBe('exact_optional')
  expect(member.wrapped).toBe(QuestTablePageEntrySchema)
})

test("quest-page 0.118: the entry holds the plan rows' owners and the table spawns it draws", (): void => {
  expect(admits({})).toBe(true)
  expect(
    admits({
      equipment: EQUIPMENT,
      figures: { file: 'quests/figures.json', draws: 'gate.draws' },
      reference: 'gate.places',
    }),
  ).toBe(true)
  expect(
    admits({
      equipment: EQUIPMENT,
      spawns: [{ id: 'gate.spawns', spawn: 'night' }],
    }),
  ).toBe(true)
  // A spawn draws on the page's animals and sounds
  expect(admits({ spawns: [{ id: 'gate.spawns', spawn: 'night' }] })).toBe(
    false,
  )
  expect(
    admits({
      equipment: EQUIPMENT,
      spawns: [
        { id: 'a', spawn: 'night' },
        { id: 'a', spawn: 'day' },
      ],
    }),
  ).toBe(false)
  expect(admits({ equipment: { ranged: 'gate.ranged' } })).toBe(false)
  expect(admits({ file: 'quests/page.json' })).toBe(false)
})

test('quest-page 0.118: the entry names no zone word', (): void => {
  const source = readFileSync(
    new URL('quest-page-parts.ts', import.meta.url),
    'utf8',
  )
  for (const word of [
    'pine',
    'brandt',
    'lantern',
    'mill',
    'antler',
    'stag',
    'driftwood',
  ]) {
    expect(source.toLowerCase().includes(word), word).toBe(false)
  }
})

test('dw-quests-2 0.118: an entry whose figures name no file reads the page row', (): void => {
  expect(
    admits({ figures: { draws: 'gate.draws' }, reference: 'gate.ref' }),
  ).toBe(true)
  expect(admits({ figures: {} })).toBe(false)
})

test('zone-on 0.118: entry figures may name their catalogue and models rows', (): void => {
  expect(
    admits({
      figures: {
        draws: 'gate.draws',
        catalogue: 'gate.catalogue',
        models: 'gate.models',
      },
    }),
  ).toBe(true)
  expect(
    admits({ figures: { draws: 'gate.draws', shapes: 'gate.shapes' } }),
  ).toBe(false)
})

// HOST-AUDIT HA19 (lane dw-quest-rows, 0.120): the entry stands the page's continuation, its quest world and the places
// reference it publishes to, so no plan row names them either
test('dw-quest-rows: the entry may stand its continuation, world and reference', (): void => {
  expect(
    admits({
      reference: 'gate.ref',
      continuation: true,
      world: { ambient: 'gate.flock' },
      referenceOwner: true,
    }),
  ).toBe(true)
  expect(admits({ continuation: true, world: {} })).toBe(true)
  // The reference it owns is the one it publishes to
  expect(admits({ referenceOwner: true })).toBe(false)
  expect(admits({ continuation: false })).toBe(false)
  expect(admits({ continuation: {} })).toBe(false)
  expect(admits({ world: { file: 'quests/page.json' } })).toBe(false)
  expect(admits({ world: { ambient: '' } })).toBe(false)
})
