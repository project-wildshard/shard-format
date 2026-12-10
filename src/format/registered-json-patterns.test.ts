// HOST-AUDIT HA22 (lane w2-driftwood): a scene and a director under any bounded id, by the contract their fixed names
// carry; a scene placement keeps its own, and an id with a folder in it names nothing.
import { expect, test } from 'vitest'

import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

test("HOST-AUDIT HA22: scenes/<id> and directors/<id> take the fixed names' contracts", (): void => {
  expect(registeredJsonContract('scenes/harbour.json')?.source).toBe(
    registeredJsonContract('scenes/cove.json').source,
  )
  expect(registeredJsonContract('directors/finale.json')?.source).toBe(
    registeredJsonContract('directors/main.json').source,
  )
  expect(registeredJsonContract('scenes/placements/reef.json').source).not.toBe(
    registeredJsonContract('scenes/cove.json').source,
  )
  expect(registeredJsonContract('scenes/a/b.json')).toBeUndefined()
  expect(registeredJsonContract('directors/.json')).toBeUndefined()
})

test('HOST-AUDIT HA22: a file under a fresh id is checked as under the fixed name', (): void => {
  for (const [fixed, fresh] of [
    ['scenes/cove.json', 'scenes/harbour.json'],
    ['directors/main.json', 'directors/finale.json'],
  ] as const) {
    expect((): void => {
      validateRegisteredJson(fixed, {})
    }).toThrow()
    expect((): void => {
      validateRegisteredJson(fresh, {})
    }).toThrow()
    expect((): void => {
      validateRegisteredJson(fresh.replace('.json', '/x.json'), {})
    }).toThrow('Unregistered JSON name')
  }
})
