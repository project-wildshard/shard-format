import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

// HOST-AUDIT HA22: `registeredJson.ts` lists no exact file name and no pattern carries a zone noun. The list below is
// what a served head still carries (census W4-ha22.md, 30 heads, 2026-12-15); it only shrinks, each name at the
// upload that frees it, until it is empty. Never add a name: a new file takes a family pattern with no zone noun.
const STILL_SERVED: readonly string[] = [
  // Nalati r24
  'actors/sheep.json',
  'actors/species-looks.json',
  'actors/wildlife.json',
  'audio/scene.json',
  'combat/room-entry.json',
  'combat/timed-encounters.json',
  'combat/titan-fight.json',
  'combat/titan-geometry.json',
  'held/slots.json',
  'look/post.json',
  'models/cloud-specimen.json',
  'models/cover-desktop.json',
  'models/cover-phone.json',
  'models/gear-book.json',
  'models/shape-book.json',
  'quests/carried.json',
  'quests/chapters.json',
  'quests/content.json',
  'riding/mounted-figure.json',
  'riding/session.json',
  'sim/population-metadata.json',
  'sim/taming-poses.json',
  'weapons/bow-page.json',
  'weapons/rifle-page.json',
  'weapons/sabre.json',
  'weapons/spear.json',
  'world/dressing-desktop.json',
  'world/dressing-pages/0.json',
  'world/dressing-pages/1.json',
  'world/dressing-phone.json',
  'world/meadow.json',
  'world/water.json',
  'world/weather-fx.json',
  // Nalati r24 and Pine r37
  'quests/panels.json',
  'quests/persistence.json',
  'world/forest-weather.json',
  'world/weather.json',
  // Pine r37
  'actors/elites.json',
  'actors/roster.json',
  'client/ranged-page.json',
  'combat/roaming.json',
  'look/cover-appearance.json',
  'quests/contracts.json',
  'quests/lanterns.json',
  'quests/mill-door.json',
  'quests/native-spots.json',
  'quests/runtime.json',
  'world/building-sites.json',
  'world/cave-interior.json',
  'world/crag-cave.json',
  'world/forest-page.json',
  'world/rain.json',
  'world/weather-observations.json',
  // Pine r37 and Driftwood r26 (models/world-scenes: Nine r21 too)
  'models/world-scenes.json',
  'people/catalogue.json',
  'quests/achievements.json',
  'quests/chapter-director.json',
  'quests/page-composition.json',
  'quests/services.json',
  'quests/stall.json',
  'quests/story.json',
  // Driftwood r26
  'models/fixed-geometry.json',
  'people/cards.json',
  'poses/monkey.json',
  'quests/discovery.json',
  'quests/hints.json',
  'quests/interaction-source.json',
  'quests/trader.json',
  'sim/returns.json',
  'world/building-life.json',
  'world/cover-composition.json',
  'world/island/plan-desktop.json',
  'world/island/plan-phone.json',
  // Nine r21
  'geometry/fixed-kits.json',
  'models/held-cards.json',
  'weapons/jian-row.json',
  'world/casts.json',
  'world/fabric.json',
  'world/portals/scene.json',
  'world/portals/sparks.json',
  // Far r18 and Dunes r19 (models, heroes and sky take `world/sources/<id>`: lane ha22-2)
  'world/sources/bakes.json',
]
// Words that name one zone's place, creature or set piece. A path pattern holding one is a fixed name in disguise.
const ZONE_NOUNS: readonly string[] = [
  'nalati',
  'pine',
  'driftwood',
  'nine',
  'dragon',
  'dunes',
  'brasscap',
  'titan',
  'sheep',
  'monkey',
  'gull',
  'fish',
  'crag',
  'cave',
  'meadow',
  'mill',
  'lantern',
  'piers',
  'foliage',
  'island',
  'forest',
  'wreck',
  'reef',
  'cove',
]
const source = readFileSync(
  new URL('registeredJson.ts', import.meta.url),
  'utf8',
)

// Every quoted name and every pattern or prefix in the source, by plain loops (no callback over a match object).
const captured = (pattern: Readonly<RegExp>): string[] => {
  const found: string[] = []
  for (const match of source.matchAll(pattern)) {
    found.push(match.groups?.['value'] ?? match[0])
  }
  return found
}
const hasZoneNoun = (pattern: string): boolean => {
  for (const noun of ZONE_NOUNS) {
    if (new RegExp(`\\b${noun}`, 'u').test(pattern)) {
      return true
    }
  }
  return false
}

test('HOST-AUDIT HA22: registeredJson names no exact file beyond what a served head still carries', (): void => {
  const named = [...new Set(captured(/'(?<value>[^'\s]+\.json)'/gu))].toSorted()
  expect(named).toEqual(STILL_SERVED.toSorted())
})

test('HOST-AUDIT HA22: no registeredJson pattern or prefix carries a zone noun', (): void => {
  const patterns = [
    ...captured(/\/\^[^\n]*?\/u/gu),
    ...captured(/'(?<value>[a-z-]+\/(?:[a-z-]+\/)*)'/gu),
  ]
  expect(patterns.filter((pattern): boolean => hasZoneNoun(pattern))).toEqual(
    [],
  )
})

test('HOST-AUDIT HA22: a freed fixed name keeps its contract through a generic family', (): void => {
  const scene = registeredJsonContract('scenes/wreck.json')
  expect(scene.source).toBe('@wildshard/format/clientChannels#WorldSceneSchema')
  expect(registeredJsonContract('directors/main.json').source).toBe(
    '@wildshard/format/directorDocument#DirectorDocumentSchema',
  )
  expect(registeredJsonContract('look/gull-draw.json').source).toBe(
    '@wildshard/format/namedJsonContracts#PosedLibrarySchema',
  )
  expect(registeredJsonContract('look/any-draw.json').source).toBe(
    '@wildshard/format/namedJsonContracts#PosedLibrarySchema',
  )
  expect(registeredJsonContract('world/cards/open-halos.json').source).toBe(
    '@wildshard/format/sceneBuffers#SceneBuffersSchema',
  )
  expect(registeredJsonContract('world/cards/any.json').source).toBe(
    '@wildshard/format/sceneBuffers#SceneBuffersSchema',
  )
})

test('HOST-AUDIT HA22: the names no served head carries are gone', (): void => {
  for (const name of [
    'actors/page-life.json',
    'actors/shelter.json',
    'data/physics.generated.json',
    'look/creature-looks.json',
    'quests/finds.json',
    'quests/forest-story.json',
    'quests/native-story.json',
    'quests/steps.json',
    'sim/keeper.json',
    'world/foliage/a.json',
    'world/piers/a.json',
  ]) {
    expect(registeredJsonContract(name)).toBeUndefined()
  }
})

// HOST-AUDIT HA22 (lane ha22-2): a generic home is a folder family, `<folder>/<id>.json` under any bounded id, with the
// one contract the old fixed name had. The platform family admits the same names.
const familySource = (name: string): string | undefined => {
  for (const family of PLATFORM_FILE_FAMILIES) {
    if (family.pattern.test(name)) {
      return family.source
    }
  }
  return undefined
}
const homes = (rows: readonly (readonly [string, string])[]): void => {
  for (const [name, contract] of rows) {
    expect(registeredJsonContract(name)?.source, name).toBe(contract)
    expect(familySource(name), name).toBe(contract)
  }
}

test('HOST-AUDIT HA22: scene sources take world/sources/<id>, their bakes world/bake-sources/<id>', (): void => {
  const models = '@wildshard/format/sceneSources#SceneModelSourceSchema'
  const bakes = '@wildshard/format/sceneSources#SceneBakeSourceSchema'
  homes([
    ['world/sources/models.json', models],
    ['world/sources/heroes.json', models],
    ['world/sources/sky.json', models],
    ['world/sources/any.json', models],
    ['world/sources/bakes.json', bakes],
    ['world/bake-sources/bakes.json', bakes],
    ['world/bake-sources/any.json', bakes],
  ])
  expect((): void => {
    validateRegisteredJson('world/bake-sources/any.json', {})
  }).toThrow()
  expect((): void => {
    validateRegisteredJson('world/sources/any.json', {})
  }).toThrow()
})

test('HOST-AUDIT HA22: scene welds take world/welds/<id>', (): void => {
  const weld = '@wildshard/format/worldSceneWeld#WorldSceneWeldSchema'
  homes([
    ['world/casts.json', weld],
    ['world/fabric.json', weld],
    ['world/welds/casts.json', weld],
    ['world/welds/any.json', weld],
  ])
  expect((): void => {
    validateRegisteredJson('world/welds/any.json', {})
  }).toThrow()
})
