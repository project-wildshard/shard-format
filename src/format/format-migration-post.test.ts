/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/explicit-function-return-type, eslint/max-statements, eslint/prefer-destructuring, eslint/id-length -- the fixture's JSON is read as the step reads it */
// HOST-AUDIT HA7 (lane ha7-4): `look/post.json`'s home is `look/look`: its graph pass a lowered `look.post` entry, its
// bloom side and uniforms `look.style.chain` rows, its painted world `look.painted`. `ha7-post` fills them from the
// named file, never moving or overwriting; `postLookOf` gives the engine the same row back.
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  deletedFieldsIn,
  mendDeletedFields,
} from './format-migration-deleted.ts'
import { postGraphFile } from './format-migration-post.ts'
import { FORMAT_MIGRATIONS } from './format-migrations.ts'
import {
  PostLoweringSchema,
  postLookOf,
  postLookRows,
  postLoweringRules,
} from './post-lowering.ts'
import { PostGraphLookSchema } from './postGraphLook.ts'

import type { MigratingShard } from './format-migrations.ts'
import type { PostLookRows } from './post-lowering.ts'

type Json = Record<string, unknown>

const fixture = JSON.parse(
  readFileSync(
    new URL('../../corpus/format-steps/ha7-post.json', import.meta.url),
    'utf8',
  ),
) as {
  before: {
    index: Json
    sections: Json
    named: Json
  }
}
const row = fixture.before.named['look/post.json'] as Json & { painted: Json }

function shardOf(named: Json = fixture.before.named): MigratingShard {
  const before = structuredClone(fixture.before)
  return {
    index: before.index,
    sections: new Map(Object.entries(before.sections)),
    mounts: new Map(),
    named: new Map(Object.entries(structuredClone(named))),
  }
}

/** The rows of a row the rows hold (the tests' rows always are). */
function rowsOf(value: unknown): PostLookRows {
  const rows = postLookRows(value)
  if (rows === undefined) {
    throw new Error('the rows do not hold the row')
  }
  return rows
}

function lookOf(shard: MigratingShard): Json {
  return (shard.sections.get('look/look') as { look: Json }).look
}

test('the rows give the engine the same post-graph look back', () => {
  const rows = rowsOf(row)
  const look = {
    post: rows.post,
    style: { lighting: { preset: 'painterly' }, chain: rows.chain },
    painted: rows.painted,
  }
  expect(postLookOf(look)).toEqual(row)
  expect(safeParse(PostGraphLookSchema, postLookOf(look)).success).toBe(true)
  expect(postLoweringRules(look)).toEqual([])
})

test('a row the rows cannot hold whole stays a file', () => {
  expect(postLookRows({ ...row, events: {} })).toBeUndefined()
  expect(
    postLookRows({ ...row, lut: { url: '/a', texture: 't', amount: 'a' } }),
  ).toBeUndefined()
  expect(postLookRows({ ...row, sides: [] })).toBeUndefined()
  expect(postLookRows({ ...row, uniforms: { u: { rgb: 1 } } })).toBeUndefined()
  expect(postLookRows('look')).toBeUndefined()
})

test('ha7-post fills look.post, the chain and look.painted, and moves nothing', () => {
  const shard = shardOf()
  expect(postGraphFile.repairs?.(shard)).toBe(true)
  postGraphFile.apply(shard)
  const look = lookOf(shard)
  const rows = rowsOf(row)
  expect(look['post']).toEqual(rows.post)
  expect((look['style'] as Json)['chain']).toEqual(rows.chain)
  expect((look['style'] as Json)['lighting']).toEqual({ preset: 'painterly' })
  expect(look['painted']).toEqual(row.painted)
  expect(shard.index).toEqual(fixture.before.index)
  expect(postLookOf(look)).toEqual(row)
  expect(postGraphFile.repairs?.(shard)).toBe(false)
})

test('ha7-post never overwrites, and needs the file and a style', () => {
  const held = shardOf()
  lookOf(held)['post'] = []
  expect(postGraphFile.repairs?.(held)).toBe(true)
  const chained = shardOf()
  ;(lookOf(chained)['style'] as Json)['chain'] = [{ pass: 'tone' }]
  expect(postGraphFile.repairs?.(chained)).toBe(false)
  const painted = shardOf()
  lookOf(painted)['painted'] = row.painted
  expect(postGraphFile.repairs?.(painted)).toBe(false)
  const styleless = shardOf()
  delete lookOf(styleless)['style']
  expect(postGraphFile.repairs?.(styleless)).toBe(false)
  expect(postGraphFile.repairs?.(shardOf({}))).toBe(false)
  const blind: MigratingShard = { ...shardOf(), named: undefined }
  expect(postGraphFile.repairs?.(blind)).toBe(false)
})

test('the step is in the chain; at the delete, the mend fills the rows and the index stops naming the file', () => {
  expect(
    FORMAT_MIGRATIONS.map((step: { id: string }): string => step.id),
  ).toContain('ha7-post')
  expect(postGraphFile.affects).toEqual([])
  const shard = shardOf()
  expect(deletedFieldsIn(shard)).toContain('ha7-delete-post')
  mendDeletedFields(shard)
  expect(postLookOf(lookOf(shard))).toEqual(row)
  expect(shard.index['files']).toEqual([])
  expect(deletedFieldsIn(shard)).not.toContain('ha7-delete-post')
})

test('the rules refuse a lowering the chain does not draw', () => {
  const rows = rowsOf(row)
  const { chain } = rows
  const bare = {
    post: rows.post,
    style: { lighting: { preset: 'painterly' }, chain: [] },
  }
  expect(postLoweringRules(bare)).toContain(
    'look.post[0]: a lowered pass is drawn by one look.style.chain graph pass',
  )
  const bloomless = {
    post: rows.post,
    style: {
      lighting: { preset: 'painterly' },
      chain: chain.filter((one: Json): boolean => one['pass'] !== 'bloom'),
    },
  }
  expect(postLoweringRules(bloomless)).toContain(
    'look.post[0]: reads tBloom needs a look.style.chain bloom pass with threshold, smoothing and radius',
  )
  expect(postLoweringRules({ painted: row.painted })).toContain(
    'look.painted: a painted world needs a lowered look.post pass to draw it',
  )
  const lowering = (rows.post[0] as { lowering: Json }).lowering
  expect(
    safeParse(PostLoweringSchema, { ...lowering, display: 'nope' }).success,
  ).toBe(false)
})
