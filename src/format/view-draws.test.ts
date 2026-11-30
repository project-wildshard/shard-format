import { expect, test } from 'vitest'

import { TILE_TRIANGLES, VIEW_DRAWS, viewDraws } from './view-draws.ts'

import type { ViewTile } from './view-draws.ts'

const PITCH = 62.5
const ORIGIN = 250
const HEIGHT = 10
const COARSE = 1
const HUT_DRAWS = 74

interface TileRow {
  readonly draws: number
  readonly lod: number
  readonly xAt: number
  readonly zAt: number
}

function tile(row: TileRow): ViewTile {
  return {
    bounds: {
      max: [
        (row.xAt + 1) * PITCH - ORIGIN,
        HEIGHT,
        (row.zAt + 1) * PITCH - ORIGIN,
      ],
      min: [row.xAt * PITCH - ORIGIN, 0, row.zAt * PITCH - ORIGIN],
    },
    draws: row.draws,
    lod: row.lod,
  }
}

test('AP8: a view sums the fine tiles near it, not one tile against the old 8-draw cap', (): void => {
  const hut = tile({ draws: 43, lod: 0, xAt: 3, zAt: 3 })
  const tiles = [
    hut,
    tile({ draws: 18, lod: 0, xAt: 3, zAt: 4 }),
    tile({ draws: 13, lod: 0, xAt: 4, zAt: 3 }),
    tile({ draws: 90, lod: 0, xAt: 7, zAt: 7 }),
    tile({ draws: 40, lod: COARSE, xAt: 1, zAt: 1 }),
  ]
  expect(viewDraws(tiles, hut)).toBe(HUT_DRAWS)
  expect(viewDraws(tiles, hut)).toBeLessThanOrEqual(VIEW_DRAWS.phone)
  expect(VIEW_DRAWS).toEqual({ desktop: 400, phone: 150 })
})

// SHARD-SOURCE AP9b: a fine tile's triangles per tier; phone is CONTENT_CAPS'.
test('a fine tile has a triangle cap on each tier, desktop raised', (): void => {
  expect(TILE_TRIANGLES).toEqual({ desktop: 400_000, phone: 40_000 })
})

function merged(
  row: TileRow,
  keys: readonly string[],
  draws: number,
): ViewTile {
  return { ...tile(row), merged: { draws, keys, shadows: 1 } }
}

function unmerged({ merged: _merged, ...row }: ViewTile): ViewTile {
  return row
}

// Meta ZONE-SIZE-LIMITS ZL29 (J551): the engine draws a merged key once a 250
// m block across the view's tiles, and each tile keeps its folded shadows.
test('a merged key counts once a block, its tiles keep their shadow draws', (): void => {
  // Tiles 2 and 3 share the block west of x = 0; tile 4 is the next block.
  const hut = merged({ draws: 10, lod: 0, xAt: 3, zAt: 3 }, ['a', 'b'], 6)
  const west = merged({ draws: 5, lod: 0, xAt: 2, zAt: 3 }, ['a'], 2)
  const east = merged({ draws: 4, lod: 0, xAt: 4, zAt: 3 }, ['a'], 2)
  const unmergedDraws = 10 - 6 + 1 + (5 - 2 + 1) + (4 - 2 + 1)
  const sharedDraws = 3
  expect(viewDraws([hut, west, east], hut)).toBe(unmergedDraws + sharedDraws)
  // The same tiles with no merge count every draw.
  const plain = [hut, west, east].map((row: Readonly<ViewTile>): ViewTile =>
    unmerged(row),
  )
  expect(viewDraws(plain, plain[0] ?? hut)).toBe(10 + 5 + 4)
})
