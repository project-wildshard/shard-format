// oxlint-disable typescript/prefer-readonly-parameter-types -- a test: plain fixture records
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'

type Json = Record<string, unknown>

/** The deprecation ids a file of these sections and index uses. */
function used(sections: Json, index: Json = {}): string[] {
  return deprecationsUsed({
    index,
    sections: new Map(Object.entries(sections)),
  }).map((row: Readonly<{ id: string }>): string => row.id)
}

test('HA21 (S45, S52): a zone save list and a debug handle are deprecated platform services', (): void => {
  expect(
    used({
      'client/plan': {
        features: [
          { kind: 'state.adventure', file: 'quests/persistence.json' },
        ],
      },
    }),
  ).toEqual(['saves.zone-lists'])
  expect(used({}, { files: [{ name: 'quests/persistence.json' }] })).toEqual([
    'saves.zone-lists',
  ])
  expect(
    used({
      'client/plan': { features: [{ kind: 'debug.expose', name: 'x' }] },
    }),
  ).toEqual(['debug.handle'])
  expect(used({ 'state/state': { shared: [], player: [] } })).toEqual([])
})
