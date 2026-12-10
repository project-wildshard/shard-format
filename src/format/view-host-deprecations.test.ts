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

test('HA16 (S19, S20, S38): the three view hosts and the page-life file are deprecated for view programs', (): void => {
  for (const kind of ['page.life', 'world.ambient-life']) {
    expect(
      used({
        'client/plan': {
          features: [{ kind, file: 'actors/page-life.json' }],
        },
      }),
    ).toEqual(['views.ambient-life'])
  }
  expect(used({}, { files: [{ name: 'actors/page-life.json' }] })).toEqual([
    'views.ambient-life',
  ])
  expect(
    used({
      'client/plan': {
        features: [{ kind: 'quest.views', file: 'data/story.json' }],
      },
    }),
  ).toEqual(['views.quest-views'])
  expect(used({}, { files: [{ name: 'data/story.json' }] })).toEqual([])
  expect(
    used({
      'client/plan': {
        features: [{ kind: 'view.program', id: 'sway', rows: {}, module: 'v' }],
      },
    }),
  ).toEqual([])
})
