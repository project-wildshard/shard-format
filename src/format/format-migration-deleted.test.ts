import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deletedFieldsIn, mendDeletedFields } from './format-migrations.ts'
import { ManifestMetadataSchema } from './minimap.ts'
import { RequiresSchema } from './shardSections.ts'

// FORMAT-PRUNE FP33 and FP44: the schema no longer knows requires.sdk or the old grid pointer, and the chain mends a copy
// that still carries either, whatever format it is written at.

const POINTER = '/shardfiles/x/shard.json'

test('the schema knows neither deleted field', (): void => {
  expect(safeParse(RequiresSchema, { commons: [] }).success).toBe(true)
  expect(safeParse(RequiresSchema, { commons: [], sdk: '0.1' }).success).toBe(
    false,
  )
  expect(Object.hasOwn(ManifestMetadataSchema.entries, 'gridShardfile')).toBe(
    false,
  )
  expect(Object.hasOwn(ManifestMetadataSchema.entries, 'shardfile')).toBe(true)
})

test('a copy that carries them is mended into the one way every format admits', (): void => {
  const shard = {
    index: { requires: { sdk: '0.1.0.4', commons: [] } },
    sections: new Map<string, unknown>([
      ['ui/level', { manifest: { slug: 'x', gridShardfile: POINTER } }],
    ]),
    mounts: new Map<string, unknown>([
      [
        'mounts/discovery.json',
        { version: 1, data: { gridShardfile: POINTER } },
      ],
    ]),
  }
  const both = ['fp33-delete-requires-sdk', 'fp44-delete-grid-pointer']
  expect(deletedFieldsIn(shard)).toEqual(both)
  expect(mendDeletedFields(shard)).toEqual(both)
  expect(shard.index.requires).toEqual({ commons: [] })
  expect(shard.sections.get('ui/level')).toEqual({
    manifest: { slug: 'x', shardfile: POINTER },
  })
  expect(shard.mounts.get('mounts/discovery.json')).toEqual({
    version: 1,
    data: { shardfile: POINTER },
  })
  expect(deletedFieldsIn(shard)).toEqual([])
  expect(mendDeletedFields(shard)).toEqual([])
})
