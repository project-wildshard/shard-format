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
  expect(VIEW_DRAWS).toEqual({ desktop: 400, phone: 250 })
})

// SHARD-SOURCE AP9b: a fine tile's triangles per tier; phone is CONTENT_CAPS'.
test('a fine tile has a triangle cap on each tier, desktop raised', (): void => {
  expect(TILE_TRIANGLES).toEqual({ desktop: 400_000, phone: 40_000 })
})

interface MergedRow {
  readonly draws: number
  readonly keys: readonly string[]
  readonly vertices?: readonly number[]
}

function merged(row: TileRow, { draws, keys, vertices }: MergedRow): ViewTile {
  return {
    ...tile(row),
    merged: { draws, keys, shadows: 1, ...(vertices && { vertices }) },
  }
}

function unmerged({ merged: _merged, ...row }: ViewTile): ViewTile {
  return row
}

// Meta ZONE-SIZE-LIMITS ZL29 (J551): with no vertices a merged key may outgrow
// the cell merge, so it counts once the cell and once a 250 m block across the
// view's tiles; each tile keeps its folded shadows.
test('a merged key counts once the cell and once a block, its tiles keep their shadow draws', (): void => {
  // Tiles 2 and 3 share the block west of x = 0; tile 4 is the next block.
  const hut = merged(
    { draws: 10, lod: 0, xAt: 3, zAt: 3 },
    { draws: 6, keys: ['a', 'b'] },
  )
  const west = merged(
    { draws: 5, lod: 0, xAt: 2, zAt: 3 },
    { draws: 2, keys: ['a'] },
  )
  const east = merged(
    { draws: 4, lod: 0, xAt: 4, zAt: 3 },
    { draws: 2, keys: ['a'] },
  )
  const unmergedDraws = 10 - 6 + 1 + (5 - 2 + 1) + (4 - 2 + 1)
  // A: the cell, the west block, the east block; b: the cell, the west block
  const sharedDraws = 5
  expect(viewDraws([hut, west, east], hut)).toBe(unmergedDraws + sharedDraws)
  // The same tiles with no merge count every draw.
  const plain = [hut, west, east].map((row: Readonly<ViewTile>): ViewTile =>
    unmerged(row),
  )
  expect(viewDraws(plain, plain[0] ?? hut)).toBe(10 + 5 + 4)
})

// Meta ZONE-SIZE-LIMITS ZL32 (J556): a key whose cell merge holds up to 24k
// vertices draws once over the whole cell; a bigger one draws once the cell
// and once a block.
test('a small merged key counts once the cell, a big one once a block as well', (): void => {
  const small = 8000
  const big = 13_000
  const hut = merged(
    { draws: 10, lod: 0, xAt: 3, zAt: 3 },
    { draws: 6, keys: ['a', 'b'], vertices: [small, big] },
  )
  const west = merged(
    { draws: 5, lod: 0, xAt: 2, zAt: 3 },
    { draws: 2, keys: ['a', 'b'], vertices: [small, big] },
  )
  const east = merged(
    { draws: 4, lod: 0, xAt: 4, zAt: 3 },
    { draws: 2, keys: ['a'], vertices: [small] },
  )
  const unmergedDraws = 10 - 6 + 1 + (5 - 2 + 1) + (4 - 2 + 1)
  // A holds 24k: the cell; b holds 26k: the cell and the west block
  const sharedDraws = 1 + 2
  expect(viewDraws([hut, west, east], hut)).toBe(unmergedDraws + sharedDraws)
})
