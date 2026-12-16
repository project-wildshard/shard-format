import { expect, test } from 'vitest'

import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

// HOST-AUDIT HA13 (lane ha13-2): Driftwood's three fixed-name files a row
// already names (the baked row's `plan.<tier>.source.file`, the world assembly's
// building-life and streamed-cover stages' `file`) take a folder family each,
// `<folder>/<id>.json`, with the old exact name's contract.
const FOLDERS: readonly (readonly [string, readonly string[], string])[] = [
  [
    'world/baked-plans/any.json',
    ['world/island/plan-phone.json', 'world/island/plan-desktop.json'],
    '@wildshard/format/bakedTiles#BakedPlacementPlanSchema',
  ],
  [
    'world/building-lives/any.json',
    ['world/building-life.json'],
    '@wildshard/format/buildings#BuildingLifeDocumentSchema',
  ],
  [
    'world/compositions/any.json',
    ['world/cover-composition.json'],
    '@wildshard/format/streamedCover#CoverCompositionSchema',
  ],
]

function familySource(name: string): string | undefined {
  let source: string | undefined = undefined
  for (const family of PLATFORM_FILE_FAMILIES) {
    if (family.pattern.test(name)) {
      source ??= family.source
    }
  }
  return source
}

test('each folder takes the old fixed name contract', (): void => {
  for (const [folder, old, source] of FOLDERS) {
    for (const name of [folder, ...old]) {
      expect(registeredJsonContract(name)?.source, name).toBe(source)
      expect(familySource(name), name).toBe(source)
    }
    expect((): void => {
      validateRegisteredJson(folder, { nope: true })
    }).toThrow()
  }
})

test('a folder takes one level of id only', (): void => {
  for (const [folder] of FOLDERS) {
    const nested = folder.replace('any.json', 'a/b.json')
    expect(registeredJsonContract(nested), nested).toBeUndefined()
  }
})
