import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientPlanSchema } from './clientPlan.ts'
import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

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

test('HOST-AUDIT HA22 (HA11, HA13): the model and figure books take their folders', (): void => {
  homes([
    [
      'models/world-scenes.json',
      '@wildshard/format/worldSceneModels#WorldSceneModelsSchema',
    ],
    [
      'models/world-scenes/site.json',
      '@wildshard/format/worldSceneModels#WorldSceneModelsSchema',
    ],
    [
      'people/catalogue.json',
      '@wildshard/format/figures#FigureCatalogueSchema',
    ],
    [
      'people/catalogue/crew.json',
      '@wildshard/format/figures#FigureCatalogueSchema',
    ],
    [
      'people/cards.json',
      '@wildshard/format/questFigures#KitFigureCardsSchema',
    ],
    [
      'people/cards/crew.json',
      '@wildshard/format/questFigures#KitFigureCardsSchema',
    ],
    [
      'geometry/fixed-kits.json',
      '@wildshard/format/practiceCourseRows#FixedPracticeFileSchema',
    ],
    [
      'geometry/fixed-kits/course.json',
      '@wildshard/format/practiceCourseRows#FixedPracticeFileSchema',
    ],
    [
      'models/fixed-geometry.json',
      '@wildshard/format/islandLibrary#FixedGeometryGroupsSchema',
    ],
    [
      'models/fixed-geometry/groups.json',
      '@wildshard/format/islandLibrary#FixedGeometryGroupsSchema',
    ],
  ])
})

test('HOST-AUDIT HA22 (HA11, HA13): a book folder checks its contract', (): void => {
  for (const name of [
    'models/world-scenes/a.json',
    'people/catalogue/a.json',
    'people/cards/a.json',
    'geometry/fixed-kits/a.json',
    'models/fixed-geometry/a.json',
  ]) {
    expect((): void => {
      validateRegisteredJson(name, { not: 'a book' })
    }, name).toThrow()
  }
})

test('HOST-AUDIT HA22 (HA11, HA13): a quest composition row names its figure catalogue and model rows', (): void => {
  const row = {
    kind: 'quest.composition',
    id: 'page',
    file: 'quests/page.json',
    figures: {
      file: 'people/cards/crew.json',
      draws: 'crew',
      catalogue: 'people/catalogue/crew.json',
      models: 'models/world-scenes/site.json',
    },
  }
  expect(
    safeParse(ClientPlanSchema, { version: 1, features: [row] }).success,
  ).toBe(true)
})

test('HOST-AUDIT HA4: an audio scene takes audio/scenes/<id>', (): void => {
  const scene = '@wildshard/format/audioScene#AudioSceneSchema'
  homes([
    ['audio/scene.json', scene],
    ['audio/scenes/grasslands.json', scene],
    ['audio/scenes/any.json', scene],
  ])
  expect((): void => {
    validateRegisteredJson('audio/scenes/any.json', {})
  }).toThrow()
})

test('HOST-AUDIT HA9, HA10, HA13 (lane gaps-2): weather, water and scatter files take folder families', (): void => {
  const fx = '@wildshard/format/weatherEffects#WeatherEffectsSchema'
  const rain = '@wildshard/format/rainPresentation#RainPresentationSchema'
  const seen = '@wildshard/format/rangedPage#ForestWeatherObservationSchema'
  const water = '@wildshard/format/waterWorld#WaterWorldSchema'
  const page = '@wildshard/format/sceneDressing#SceneScatterPageSchema'
  const dressing = '@wildshard/format/sceneDressing#SceneDressingSchema'
  homes([
    ['world/weather-fx.json', fx],
    ['world/weather-effects/any.json', fx],
    ['world/rain.json', rain],
    ['world/rains/any.json', rain],
    ['world/weather-observations.json', seen],
    ['world/weather-observations/any.json', seen],
    ['world/water.json', water],
    ['world/waters/any.json', water],
    ['world/dressing-pages/0.json', page],
    ['world/scatter-pages/any-0.json', page],
    ['world/dressing-phone.json', dressing],
    ['world/dressings/any-phone.json', dressing],
  ])
  for (const name of [
    'world/weather-effects/any.json',
    'world/rains/any.json',
    'world/weather-observations/any.json',
    'world/waters/any.json',
    'world/scatter-pages/any.json',
    'world/dressings/any.json',
  ]) {
    expect((): void => {
      validateRegisteredJson(name, { nope: true })
    }, name).toThrow()
  }
})

test('HOST-AUDIT HA11 (lane ha11-books): specimen books, cloud specimens and fixed draws take folder families', (): void => {
  const book = '@wildshard/format/specimenCatalogue#SpecimenBookSchema'
  const cloud = '@wildshard/format/encounterRows#CloudSpecimenSchema'
  const draws = '@wildshard/format/fixedDraws#FixedDrawRowsSchema'
  homes([
    ['models/cover-phone.json', book],
    ['models/cover-desktop.json', book],
    ['models/gear-book.json', book],
    ['models/specimen-books/any-phone.json', book],
    ['models/cloud-specimen.json', cloud],
    ['models/cloud-specimens/any.json', cloud],
    ['models/shape-book.json', draws],
    ['models/fixed-draws/any.json', draws],
  ])
  for (const name of [
    'models/specimen-books/any.json',
    'models/cloud-specimens/any.json',
    'models/fixed-draws/any.json',
  ]) {
    expect((): void => {
      validateRegisteredJson(name, { nope: true })
    }, name).toThrow()
  }
})

test('HOST-AUDIT HA12 (lane ha12-2): the biome page, building sites and cave files take folder families', (): void => {
  const biome = '@wildshard/format/forestPage#ForestPageSchema'
  const sites = '@wildshard/format/forestPage#LivingPageSitesSchema'
  const cave = '@wildshard/format/caveInterior#CaveFileSchema'
  const interior = '@wildshard/format/caveInterior#CaveInteriorSchema'
  homes([
    ['world/forest-page.json', biome],
    ['world/biome-pages/any.json', biome],
    ['world/building-sites.json', sites],
    ['world/building-sites/any.json', sites],
    ['world/crag-cave.json', cave],
    ['world/interior-shells/any.json', cave],
    ['world/cave-interior.json', interior],
    ['world/interiors/any.json', interior],
  ])
  for (const name of [
    'world/biome-pages/any.json',
    'world/building-sites/any.json',
    'world/interior-shells/any.json',
    'world/interiors/any.json',
  ]) {
    expect((): void => {
      validateRegisteredJson(name, { nope: true })
    }, name).toThrow()
  }
})

test('HOST-AUDIT HA11 (lane ha11-pine): the cover appearance book takes look/appearances/<id>', (): void => {
  const book = '@wildshard/format/coverAppearance#CoverAppearanceSchema'
  homes([
    ['look/cover-appearance.json', book],
    ['look/appearances/pine-hollow.json', book],
    ['look/appearances/any.json', book],
  ])
  expect((): void => {
    validateRegisteredJson('look/appearances/any.json', { nope: true })
  }).toThrow()
  expect(registeredJsonContract('look/appearances/a/b.json')).toBeUndefined()
})
