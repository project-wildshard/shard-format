import { CONTENT_CAPS } from './contentBounds.ts'

const PHONE_VIEW = 150
const DESKTOP_VIEW = 400
const FINE = 0
const X_AXIS = 0
const Z_AXIS = 2
const HALF = 2
const SQUARE = 2
const NONE = 0
// The engine's view merge block (groundMerge's BLOCK) and the shard half width
// its blocks start from
const BLOCK = 250
const SHARD_HALF = 250

/** The fields of a shardfile tile a view's draws read. */
interface ViewBox {
  readonly max: readonly number[]
  readonly min: readonly number[]
}
interface ViewMerged {
  readonly draws: number
  readonly keys: readonly string[]
  readonly shadows: number
}
interface ViewTile {
  readonly bounds: ViewBox
  readonly drawBounds?: ViewBox | undefined
  readonly draws: number
  readonly lod: number
  readonly merged?: ViewMerged | undefined
}

/**
 * SHARD-SOURCE AP8: one view's whole-frame draws per tier (shadow and post
 * passes included; the phone figure is the engine's EP10 limit). Engines draw
 * a material once across resident tiles, so a view's draws are capped, not a
 * tile's.
 */
const VIEW_DRAWS: { readonly phone: number; readonly desktop: number } =
  Object.freeze({ desktop: DESKTOP_VIEW, phone: PHONE_VIEW })

/** Desktop's fine-tile triangles: Mossgate's fullest tile (364,625) holds the 60 fps cap on desktop. */
const DESKTOP_TILE_TRIANGLES = 400_000

/**
 * The phone's fine-tile triangle line: 40k, the same figure as
 * `CONTENT_CAPS.l0.triangles`, which stays the residency rig's own. J537
 * (Jake, 2026-11-28) raised it to 120k; J544 (Jake, 2026-11-29: "Respect 40k:
 * flatten the stones") keeps it at 40k, and the starter template's tiles are
 * cut to fit it (meta ZONE-SIZE-LIMITS ZL2, ZL3).
 */
const PHONE_TILE_TRIANGLES = 40_000

/**
 * SHARD-SOURCE AP9b: one fine (L0) tile's triangles per tier. The phone's is
 * J544's line; desktop's is raised under J338 (look first). Both are
 * reported, not enforced: the sdk's budget table and the performance card's
 * `perf-tile-triangles` warning read them.
 */
const TILE_TRIANGLES: { readonly phone: number; readonly desktop: number } =
  Object.freeze({
    desktop: DESKTOP_TILE_TRIANGLES,
    phone: PHONE_TILE_TRIANGLES,
  })

function centre(tile: ViewTile, axis: number): number {
  const box = tile.drawBounds ?? tile.bounds
  return ((box.min[axis] ?? NONE) + (box.max[axis] ?? NONE)) / HALF
}

function gap(tile: ViewTile, axis: number, at: number): number {
  const box = tile.drawBounds ?? tile.bounds
  return Math.max(
    (box.min[axis] ?? NONE) - at,
    at - (box.max[axis] ?? NONE),
    NONE,
  )
}

function isNear(tile: ViewTile, xAt: number, zAt: number): boolean {
  const reach =
    gap(tile, X_AXIS, xAt) ** SQUARE + gap(tile, Z_AXIS, zAt) ** SQUARE
  return reach <= CONTENT_CAPS.nearRadius ** SQUARE
}

function blockAt(tile: ViewTile, axis: number): number {
  const middle =
    ((tile.bounds.min[axis] ?? NONE) + (tile.bounds.max[axis] ?? NONE)) / HALF
  return Math.floor((middle + SHARD_HALF) / BLOCK)
}

/**
 * Meta ZL29: a tile's merged draws are a fine tile's own, the shadows it keeps
 * are within them, and each key is named once (true with none).
 */
function mergedWithinTile(tile: Readonly<ViewTile>): boolean {
  const { merged } = tile
  if (merged === undefined) {
    return true
  }
  return (
    tile.lod === FINE &&
    merged.draws <= tile.draws &&
    merged.shadows <= merged.draws &&
    new Set(merged.keys).size === merged.keys.length
  )
}

/** One near tile's own draws; its merged keys join `shared` by block. */
function tileDraws(tile: ViewTile, shared: Set<string>): number {
  const { merged } = tile
  const block = [blockAt(tile, X_AXIS), blockAt(tile, Z_AXIS)].join(',')
  for (const key of merged?.keys ?? []) {
    shared.add([key, block].join('@'))
  }
  return tile.draws - (merged?.draws ?? NONE) + (merged?.shadows ?? NONE)
}

/**
 * The draws of a view from fine tile `from`: every fine tile near its centre
 * at its reported draws, an upper bound. A tile's `merged` draws count as the
 * engine draws them (meta ZONE-SIZE-LIMITS ZL28, ZL29): each key once a 250 m
 * block across the view's tiles, plus the shadow draws the tile keeps for
 * them. A coarse tile's view counts nothing.
 */
function viewDraws(tiles: readonly ViewTile[], from: ViewTile): number {
  if (from.lod !== FINE) {
    return NONE
  }
  const xAt = centre(from, X_AXIS)
  const zAt = centre(from, Z_AXIS)
  const shared = new Set<string>()
  let draws = NONE
  for (const tile of tiles) {
    if (tile.lod === FINE && isNear(tile, xAt, zAt)) {
      draws += tileDraws(tile, shared)
    }
  }
  return draws + shared.size
}

export type { ViewMerged, ViewTile }
export { mergedWithinTile, TILE_TRIANGLES, VIEW_DRAWS, viewDraws }
