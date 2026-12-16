import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import runtimeHosts from '../tools/runtime-hosts.json' with { type: 'json' }
import { parsePlatformDataSection } from './platformDataSections.ts'
import { parseQuestContinuationDocument } from './questContinuation.ts'
import { KitFigureCardsSchema } from './questFigures.ts'

// HOST-AUDIT HA11 (G6, lane dw-books): a shard's baked geometry book and its flag-placed displays take generic
// sections, `models/baked-blocks` and `models/displays`, beside the one-zone names they replace. Same rows, no zone noun.
const book = {
  id: 'zone.book',
  draws: [{ slot: 'chime', channels: [], file: 'models/chime.glb' }],
  groups: 'models/groups.json',
  figures: 'people/catalogue.json',
  collections: { chime: 'chime' },
}
const poi = 'camp'
const displays = {
  models: {},
  keepsakes: {
    floor: JSON.parse(
      `{"poi":"${poi}","anchor":"floor","x":0,"z":0}`,
    ) as unknown,
    placements: [],
    flags: { prefix: 'kept:', count: 0 },
    delay: 1,
    spacing: 1,
    trophies: {},
    drops: {},
    wardrobe: [],
    restore: [],
    debugName: 'displays',
  },
}

function hostsOf(): Record<string, unknown> {
  return (runtimeHosts as { sections: Record<string, unknown> }).sections
}

function drawsAdmitted(draws: string): boolean {
  const result = safeParse(KitFigureCardsSchema, {
    catalogue: 'people/catalogue.json',
    draws,
    cards: {},
  })
  for (const issue of result.issues ?? []) {
    if (issue.path?.[0]?.key === 'draws') {
      return false
    }
  }
  return true
}

test('HOST-AUDIT HA11 (lane dw-books): the baked book and its displays take generic sections', (): void => {
  expect(parsePlatformDataSection('models/baked-blocks', book)).toEqual(book)
  expect(parsePlatformDataSection('models/displays', displays)).toEqual(
    displays,
  )
  expect((): unknown =>
    parsePlatformDataSection('models/baked-blocks', { ...book, draws: [] }),
  ).toThrow()
  expect((): unknown =>
    parsePlatformDataSection('models/displays', { ...displays, extra: 1 }),
  ).toThrow()
  const hosts = (
    runtimeHosts as { sections: Record<string, { hosts: string[] }> }
  ).sections
  expect(hosts['models/baked-blocks']?.hosts).toEqual(['page IslandLibrary'])
  expect(hosts['models/displays']?.hosts).toEqual(['page CollectionCatalogue'])
  // HOST-AUDIT HA11 delete (lane dw-books): the one-zone names are gone
  expect(Object.hasOwn(hostsOf(), 'models/island-library')).toBe(false)
  expect(Object.hasOwn(hostsOf(), 'collections/displays')).toBe(false)
})

test('HOST-AUDIT HA11 (lane dw-books): continuation and kit cards may name the generic sections', (): void => {
  const continuation = {
    quest: 'q',
    collection: 'c',
    collections: 'models/displays',
    cosmetics: { file: 'items/cosmetics.json', models: {} },
    loot: { id: 'loot', shop: 'shop', minimap: false, before: [] },
  }
  expect(parseQuestContinuationDocument(continuation).collections).toBe(
    'models/displays',
  )
  expect((): unknown =>
    parseQuestContinuationDocument({
      ...continuation,
      collections: 'collections/displays',
    }),
  ).toThrow()
  expect((): unknown =>
    parseQuestContinuationDocument({
      ...continuation,
      collections: 'models/library',
    }),
  ).toThrow()
  expect(drawsAdmitted('models/baked-blocks')).toBe(true)
  expect(drawsAdmitted('models/island-library')).toBe(false)
  expect(drawsAdmitted('models/library')).toBe(false)
})
