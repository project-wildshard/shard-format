/* oxlint-disable typescript/no-unsafe-type-assertion -- the fixture's made-up JSON */
import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { keyedSkyDayRows } from './keyed-sky-days.ts'

// HOST-AUDIT HA6: a keyed sky read as one `world/days` row, as a shard's generator reads its own.
const fixture = JSON.parse(
  readFileSync(
    new URL('fixtures/step-ha6-day-sky.json', import.meta.url),
    'utf8',
  ),
) as { before: { sections: Record<string, unknown> } }

test('HA6: a keyed sky reads as one day row with a photo dome', (): void => {
  const keyed = fixture.before.sections['look/keyed-sky']
  const days = keyedSkyDayRows(keyed) as { sky: { dome: { kind: string } } }[]
  expect(days).toHaveLength(1)
  expect(days[0]?.sky.dome.kind).toBe('photo')
})

test('HA6: no keyed sky reads as no rows', (): void => {
  expect(keyedSkyDayRows(false)).toEqual([])
})
