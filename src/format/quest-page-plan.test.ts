import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientFeatureSchema } from './clientPlan.ts'

// HOST-AUDIT HA19 (0.117): the page parts' words and the plan row that names a page by its table row (split from
// quest-page-table.test.ts, which holds the parts' own schemas)
test('HA19 0.117: the generic page parts name no zone word', (): void => {
  for (const file of ['quest-page-parts.ts', 'quest-table.ts']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    expect(source).not.toMatch(
      /\b(?<word>lanterns?|mill|door|resin|canoe|miller|stag|pine|hollow)\b/iu,
    )
  }
})

test('HA19 delete: a quest.composition plan row is refused, by table row or file', (): void => {
  const row = { kind: 'quest.composition', id: 'gate.page', table: 'gate' }
  expect(safeParse(ClientFeatureSchema, row).success).toBe(false)
  expect(
    safeParse(ClientFeatureSchema, {
      kind: 'quest.composition',
      id: 'gate.page',
      file: 'quests/page-composition.json',
    }).success,
  ).toBe(false)
})
