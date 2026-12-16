/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-assertion, typescript/prefer-readonly-parameter-types, eslint/prefer-destructuring -- the fixture's JSON is read as the shapes the step writes */
// HOST-AUDIT HA7 (lane ha7-3): a colour function's home is a `look.materials` graph entry with its `lowering` (the
// function's `locals` and `layout`, which fix the generated program text); `ha7-colour-functions` fills it from
// `look/colour-functions`, never moving or overwriting.
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { loweredColourFunction } from './colour-lowering.ts'
import { ColourFunctionSchema } from './colourFunction.ts'
import { deprecationsUsed } from './deprecations.ts'
import { colourFunctions } from './format-migration-colour.ts'
import { FORMAT_MIGRATIONS } from './format-migrations.ts'
import { MaterialsSchema, inlineGraphRules } from './materials.ts'

import type { MigratingShard } from './format-migrations.ts'

type Json = Record<string, unknown>

const fixture = JSON.parse(
  readFileSync(
    new URL(
      '../../corpus/format-steps/ha7-colour-functions.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as { before: { sections: Json } }
const book = fixture.before.sections['look/colour-functions'] as Record<
  string,
  Json
>
const olive = book['terrain'] as Json & { graph: Json }

function shardOf(sections: Json): MigratingShard {
  return {
    index: {},
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

function materialsOf(shard: MigratingShard): Json {
  const section = shard.sections.get('look/look') as { look: Json }
  return section.look['materials'] as Json
}

const entry = {
  family: 'graph',
  graph: olive.graph,
  lowering: { locals: olive['locals'], layout: olive['layout'] },
}

test('a graph entry takes a lowering; a bad one refuses', (): void => {
  expect(safeParse(MaterialsSchema, { terrain: entry }).success).toBe(true)
  const bad = (lowering: unknown): boolean =>
    safeParse(MaterialsSchema, { terrain: { ...entry, lowering } }).success
  expect(bad({ locals: ['nope'], layout: 'spaced' })).toBe(false)
  expect(bad({ locals: [], layout: 'wide' })).toBe(false)
  expect(bad({ locals: [] })).toBe(false)
})

test('a lowered graph stays inline in a built catalogue; a plain one does not', (): void => {
  const rows = safeParse(MaterialsSchema, {
    terrain: entry,
    flat: { family: 'graph', graph: olive.graph },
  })
  expect(rows.success).toBe(true)
  if (rows.success) {
    expect(inlineGraphRules(rows.output)).toEqual([
      expect.stringMatching(/^material flat: /u),
    ])
  }
})

test('the lowered entry is the colour function the section held, under the host name', (): void => {
  const parsed = safeParse(MaterialsSchema, { terrain: entry })
  expect(parsed.success).toBe(true)
  const row = loweredColourFunction(
    entry as unknown as Parameters<typeof loweredColourFunction>[0],
    olive['name'] as string,
  )
  expect(row).toEqual(safeParse(ColourFunctionSchema, olive).output)
})

test('ha7-colour-functions fills the free id, keeps the section, then is done', (): void => {
  const shard = shardOf(fixture.before.sections)
  expect(colourFunctions.repairs?.(shard)).toBe(true)
  colourFunctions.apply(shard)
  expect(materialsOf(shard)['terrain']).toEqual(entry)
  expect(shard.sections.has('look/colour-functions')).toBe(true)
  expect(colourFunctions.repairs?.(shard)).toBe(false)
  expect(FORMAT_MIGRATIONS).toContain(colourFunctions)
})

test('ha7-colour-functions never overwrites a material of that id', (): void => {
  const sections = structuredClone(fixture.before.sections)
  const look = (sections['look/look'] as { look: Json }).look
  look['materials'] = { terrain: { family: 'graph', file: 'a'.repeat(64) } }
  const shard = shardOf(sections)
  expect(colourFunctions.repairs?.(shard)).toBe(false)
  colourFunctions.apply(shard)
  expect(materialsOf(shard)['terrain']).toEqual({
    family: 'graph',
    file: 'a'.repeat(64),
  })
})

test('the colour-functions deprecation names its migration', (): void => {
  const used = deprecationsUsed({
    index: {},
    sections: new Map([['look/colour-functions', book]]),
  } as unknown as Parameters<typeof deprecationsUsed>[0])
  expect(used).toContainEqual(
    expect.objectContaining({
      id: 'look.colour-functions',
      migration: 'ha7-colour-functions',
    }),
  )
})
