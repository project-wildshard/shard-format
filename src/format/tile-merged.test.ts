import { expect, test } from 'vitest'

import { outputFixture } from '../test/helpers/output-fixture.ts'
import { parseShardfile, shardfileRules } from './shardSchema.ts'

import type { Shardfile } from './shardSchema.ts'

// Meta ZONE-SIZE-LIMITS ZL29 (D3): a fine tile may say which of its draws
// the engine merges for the view; the counts stay within the tile's own.
const RULE = 'merged draws within the tile'
const ROOM = 4
const FINE = 0
const COARSE = 1

interface MergedRow {
  readonly draws: number
  readonly keys: readonly string[]
  readonly shadows: number
  readonly vertices?: readonly number[]
}

function withMerged(merged: MergedRow, lod: 0 | 1 = FINE): Shardfile {
  const source = outputFixture('corpus')
  const levels: number[] = []
  for (const tile of source.tiles) {
    levels.push(tile.lod)
  }
  const at = levels.indexOf(lod)
  const row = source.tiles[at]
  if (row === undefined) {
    throw new Error('The fixture has no tile at that level')
  }
  return {
    ...source,
    tiles: source.tiles.with(at, {
      ...row,
      draws: Math.max(row.draws, ROOM),
      merged: {
        draws: merged.draws,
        keys: [...merged.keys],
        shadows: merged.shadows,
        ...(merged.vertices && { vertices: [...merged.vertices] }),
      },
    }),
  }
}

test('a fine tile parses with its merged draws, and the rules pass', (): void => {
  const source = withMerged({ draws: 4, keys: ['bark', 'stone'], shadows: 1 })
  const parsed = parseShardfile(structuredClone(source))
  const named = []
  for (const tile of parsed.tiles) {
    if (tile.merged !== undefined) {
      named.push(tile.merged)
    }
  }
  expect(named[0]).toEqual({
    draws: 4,
    keys: ['bark', 'stone'],
    shadows: 1,
  })
  expect(shardfileRules(source)).not.toContain(RULE)
})

test('merged draws past the tile, a repeated key or a coarse tile are refused', (): void => {
  expect(
    shardfileRules(withMerged({ draws: 99, keys: ['bark'], shadows: 1 })),
  ).toContain(RULE)
  expect(
    shardfileRules(
      withMerged({ draws: 4, keys: ['bark', 'bark'], shadows: 1 }),
    ),
  ).toContain(RULE)
  expect(
    shardfileRules(withMerged({ draws: 2, keys: ['bark'], shadows: 3 })),
  ).toContain(RULE)
  expect(
    shardfileRules(
      withMerged({ draws: 1, keys: ['bark'], shadows: 0 }, COARSE),
    ),
  ).toContain(RULE)
})

/** The merged vertices of the row withMerged sets; the Brasscap export's own tiles carry merged vertices too. */
function setVertices(merged: MergedRow): readonly number[] | undefined {
  for (const tile of parseShardfile(withMerged(merged)).tiles) {
    if (tile.lod === FINE) {
      return tile.merged?.vertices
    }
  }
  return undefined
}

// Meta ZL32 (meta ZONE-SIZE-LIMITS D4): the vertices a tile merges name one count per key.
test('merged vertices parse one a key, and a count per key is required', (): void => {
  const fine = { draws: 4, keys: ['bark', 'stone'], shadows: 1 }
  const source = withMerged({ ...fine, vertices: [1200, 300] })
  expect(setVertices({ ...fine, vertices: [1200, 300] })).toEqual([1200, 300])
  expect(shardfileRules(source)).not.toContain(RULE)
  expect(shardfileRules(withMerged({ ...fine, vertices: [1200] }))).toContain(
    RULE,
  )
})
