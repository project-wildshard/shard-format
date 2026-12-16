/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/explicit-function-return-type, eslint/max-statements -- the fixture's JSON is read as the step reads it */
// HOST-AUDIT HA7 (lane ha7-5): `look/toon`'s rest has its homes on `look/look`: `look.style.fog`, `look.style.shadows`,
// `look.ground` and `look.backdrop`. `ha7-toon` fills them from the section, never moving or overwriting; `toonLookOf`
// gives the engine the same section back (its id the rows' own, its day the world/days row's).
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  deletedFieldsIn,
  mendDeletedFields,
} from './format-migration-deleted.ts'
import { toonRows } from './format-migration-toon.ts'
import { FORMAT_MIGRATIONS } from './format-migrations.ts'
import { LookStyleSchema } from './look-style.ts'
import {
  LookBackdropSchema,
  LookGroundSchema,
  TOON_ROWS_ID,
  lookWorldRowsRules,
  toonLookOf,
  toonLookRows,
} from './look-world-rows.ts'
import { parseToonLook } from './toonLook.ts'

import type { MigratingShard } from './format-migrations.ts'

type Json = Record<string, unknown>

const fixture = JSON.parse(
  readFileSync(
    new URL('../../corpus/format-steps/ha7-toon.json', import.meta.url),
    'utf8',
  ),
) as { before: { index: Json; sections: Json } }

function shardOf(edit?: (sections: Json) => void): MigratingShard {
  const before = structuredClone(fixture.before)
  edit?.(before.sections)
  return {
    index: before.index,
    sections: new Map(Object.entries(before.sections)),
    mounts: new Map(),
  }
}

const lookOf = (shard: MigratingShard): Json =>
  (shard.sections.get('look/look') as { look: Json }).look
const daysOf = (shard: MigratingShard): unknown[] =>
  (shard.sections.get('world/days') as { rows: { days: unknown[] } }).rows.days

test('ha7-toon fills the four rows from the section and keeps the section', () => {
  const shard = shardOf()
  const section = structuredClone(shard.sections.get('look/toon'))
  expect(toonRows.repairs?.(shard)).toBe(true)
  toonRows.apply(shard)
  const look = lookOf(shard)
  const style = look['style'] as Json
  const rows = toonLookRows(section)
  expect(rows).toBeDefined()
  expect(style['fog']).toEqual(rows?.fog)
  expect(style['shadows']).toEqual(rows?.shadows)
  expect(look['ground']).toEqual(rows?.ground)
  expect(look['backdrop']).toEqual(rows?.backdrop)
  expect(safeParse(LookStyleSchema, style).success).toBe(true)
  expect(safeParse(LookGroundSchema, look['ground']).success).toBe(true)
  expect(safeParse(LookBackdropSchema, look['backdrop']).success).toBe(true)
  expect(shard.sections.get('look/toon')).toEqual(section)
  expect(toonRows.repairs?.(shard)).toBe(false)
  expect(lookWorldRowsRules(look, daysOf(shard))).toEqual([])
})

test("the join is the section, its id the rows' and its day the world/days row's", () => {
  const shard = shardOf()
  const section = parseToonLook(shard.sections.get('look/toon'))
  toonRows.apply(shard)
  const joined = parseToonLook(toonLookOf(lookOf(shard)))
  const { day: _day, cycleSeconds: _cycle, ...sky } = section.sky
  expect(joined).toEqual({ ...section, id: TOON_ROWS_ID, sky })
  expect(JSON.stringify(joined.sky.clouds.puffs)).toBe(
    JSON.stringify(section.sky.clouds.puffs),
  )
})

test('ha7-toon never overwrites and needs the toon style, a light-free section and the toon day row', () => {
  const cases: ((sections: Json) => void)[] = [
    sections => {
      ;(sections['look/look'] as { look: { style: Json } }).look.style['fog'] =
        { start: 1, end: 2, near: [0, 0, 0], zenith: [0, 0, 0], order: 0 }
    },
    sections => {
      ;(sections['look/look'] as { look: Json }).look['backdrop'] = {}
    },
    sections => {
      ;(
        sections['look/look'] as { look: { style: { lighting: Json } } }
      ).look.style.lighting['preset'] = 'pbr'
    },
    sections => {
      ;(sections['look/toon'] as Json)['lighting'] = { id: 'own' }
    },
    sections => {
      ;(sections['world/days'] as { rows: { days: unknown[] } }).rows.days = []
    },
  ]
  for (const edit of cases) {
    const shard = shardOf(edit)
    const before = structuredClone(lookOf(shard))
    expect(toonRows.repairs?.(shard)).toBe(false)
    toonRows.apply(shard)
    expect(lookOf(shard)).toEqual(before)
  }
})

test('the rules hold the rows to all four, the toon preset and the toon day row', () => {
  const shard = shardOf()
  toonRows.apply(shard)
  const look = lookOf(shard)
  const days = daysOf(shard)
  const { ground: _ground, ...noGround } = look
  expect(lookWorldRowsRules(noGround, days)).toHaveLength(1)
  const pbr = {
    ...look,
    style: { ...(look['style'] as Json), lighting: { preset: 'pbr' } },
  }
  expect(lookWorldRowsRules(pbr, days)).toHaveLength(1)
  expect(lookWorldRowsRules(look, [])).toHaveLength(1)
  expect(lookWorldRowsRules({ style: look['style'] }, [])).toEqual([])
})

test('the chain runs ha7-toon after the day steps', () => {
  const ids = FORMAT_MIGRATIONS.map(step => step.id)
  expect(ids.indexOf('ha7-toon')).toBeGreaterThan(ids.indexOf('ha6-day-sky'))
  expect(ids.indexOf('ha7-toon')).toBeGreaterThan(
    ids.indexOf('ha6-sky-leftovers'),
  )
})

test('HA7 delete: ha7-delete-toon fills the rows and drops the section and its index row', () => {
  const shard = shardOf()
  shard.index['sections'] = [{ name: 'look/toon' }, { name: 'look/look' }]
  const filled = shardOf()
  toonRows.apply(filled)
  expect(deletedFieldsIn(shard)).toContain('ha7-delete-toon')
  mendDeletedFields(shard)
  expect(shard.sections.has('look/toon')).toBe(false)
  expect(shard.index['sections']).toEqual([{ name: 'look/look' }])
  expect(lookOf(shard)).toEqual(lookOf(filled))
  expect(deletedFieldsIn(shard)).not.toContain('ha7-delete-toon')
})
