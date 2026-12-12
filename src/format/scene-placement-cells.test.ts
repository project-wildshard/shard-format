// oxlint-disable id-length -- a pose's axes are x, y and z
import { describe, expect, it } from 'vitest'

import { parseWorldScenePlacementPageText } from './placement-page-text.ts'
import { parseWorldScenePlacementPage } from './worldScenePlacement.ts'

// HOST-AUDIT HA12: a scene placement culls its copies by cell, as the forest page's floor field did (32 m squares,
// each tested whole before its copies), so a forest floor placed as generic rows culls ~22 000 copies the same way.
const page = (cells: unknown): unknown => ({
  version: 1,
  rows: [
    {
      id: 'floor.ferns',
      model: 'undergrowth.ferns',
      draw: 'instanced',
      poses: [{ x: 1, y: 0, z: 2, yxz: { yaw: 0, scale: 1 } }],
      cull: { far: 40, view: 'forest', cells },
    },
  ],
})

describe('scene placement cells (HA12)', (): void => {
  it('admits a cell square and pad, by the schema and by the text path alike', (): void => {
    const input = page({ size: 32, pad: 2.5 })
    expect(parseWorldScenePlacementPage(input).rows[0]?.cull?.cells).toEqual({
      size: 32,
      pad: 2.5,
    })
    expect(parseWorldScenePlacementPageText(JSON.stringify(input))).toEqual(
      parseWorldScenePlacementPage(input),
    )
  })
  it('refuses a square under a metre, a negative pad and an unknown member', (): void => {
    for (const cells of [
      { size: 0.5, pad: 1 },
      { size: 32, pad: -1 },
      { size: 32, pad: 1, far: 2 },
    ]) {
      expect((): unknown => parseWorldScenePlacementPage(page(cells))).toThrow()
      expect((): unknown =>
        parseWorldScenePlacementPageText(JSON.stringify(page(cells))),
      ).toThrow()
    }
  })
})
