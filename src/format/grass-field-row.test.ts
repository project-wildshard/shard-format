import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientFeatureSchema } from './clientPlan.ts'
import { CLIENT_FEATURE_SIDES } from './feature-sides.ts'
import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

// HOST-AUDIT HA13 (lane ha13): `world.meadow`'s successor, no zone noun. The row names a population field document
// (its grass and drift), and the field lives under `world/population-fields/<id>` with the old exact name's contract.
const field = '@wildshard/format/populationEnvironment#PopulationFieldSchema'

test('world.grass-field admits its field file and nothing else', (): void => {
  expect(
    parse(ClientFeatureSchema, {
      kind: 'world.grass-field',
      file: 'world/population-fields/one.json',
    }),
  ).toEqual({
    kind: 'world.grass-field',
    file: 'world/population-fields/one.json',
  })
  expect(
    safeParse(ClientFeatureSchema, { kind: 'world.grass-field' }).success,
  ).toBe(false)
  expect(
    safeParse(ClientFeatureSchema, {
      kind: 'world.grass-field',
      file: 'a.json',
      meadow: true,
    }).success,
  ).toBe(false)
})

test('world.grass-field is view-side, as the deleted world.meadow was', (): void => {
  expect(CLIENT_FEATURE_SIDES['world.grass-field']).toEqual({ side: 'view' })
})

test('a population field takes world/population-fields/<id>', (): void => {
  expect(registeredJsonContract('world/meadow.json')).toBeUndefined()
  for (const name of ['world/population-fields/any.json']) {
    expect(registeredJsonContract(name)?.source, name).toBe(field)
    let source: string | undefined = undefined
    for (const family of PLATFORM_FILE_FAMILIES) {
      if (family.pattern.test(name)) {
        source ??= family.source
      }
    }
    expect(source, name).toBe(field)
  }
  expect((): void => {
    validateRegisteredJson('world/population-fields/any.json', { nope: true })
  }).toThrow()
})
