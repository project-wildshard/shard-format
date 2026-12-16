import { expect, test } from 'vitest'

import { tierLibrarySteps } from './tierSelection.ts'
import { parseWorldScenes } from './worldScenes.ts'

// HOST-AUDIT HA13 (lane ha13-3): `world.baked`'s rows live in `world/scenes` as `bakedTiles`, so the engine stands the
// baked feature from the section and the kind can go. A row there is the plan row's shape, and the tier selection keeps
// only this tier's files, as it does for the plan row.
const row = {
  id: 'isle',
  glb: { file: 'world/isle.glb' },
  tiles: { phone: 'p_', desktop: 'd_' },
  look: 'isle.ground',
  drop: 0,
  meshPrefix: '',
  sky: true,
  toonDay: false,
  lightmaps: [
    {
      param: 'bounce',
      source: {
        phone: { file: 'world/lm-phone.ktx2' },
        desktop: { file: 'world/lm-desktop.ktx2' },
      },
      channel: 1,
      anisotropy: 4,
    },
  ],
  sun: null,
  instances: null,
}
const scenes = (extra: object): unknown => ({
  version: 1,
  libraries: [],
  materials: [],
  steps: [],
  ...extra,
})

test('world/scenes takes baked tile rows, unique and at most four', (): void => {
  expect(parseWorldScenes(scenes({ bakedTiles: [row] })).bakedTiles).toEqual([
    row,
  ])
  expect(parseWorldScenes(scenes({})).bakedTiles).toBeUndefined()
  const refused = (bakedTiles: unknown): boolean => {
    try {
      parseWorldScenes(scenes({ bakedTiles }))
      return false
    } catch {
      return true
    }
  }
  expect(refused([])).toBe(true)
  expect(refused([row, row])).toBe(true)
  expect(refused([{ ...row, glb: 'world/isle.glb' }])).toBe(true)
})

function inactive(tier: 'phone' | 'desktop'): ReadonlySet<string> {
  const files = [
    'world/isle.glb',
    'world/lm-phone.ktx2',
    'world/lm-desktop.ktx2',
  ].map((path, i) => ({
    hash: `h${i}`,
    path: `blobs/${i}`,
    name: path,
  }))
  const source = {
    identity: { slug: 'one' },
    files: files.map(file => ({
      hash: file.hash,
      kind: 'binary',
      decoded: 1,
      dependencies: [],
    })),
    critical: [],
    rows: {},
  }
  const descriptor = {
    index: { files },
    sections: new Map<string, unknown>([
      ['world/scenes', scenes({ bakedTiles: [row] })],
    ]),
  }
  const steps = tierLibrarySteps(source as never, tier, descriptor as never)
  for (;;) {
    const step = steps.next()
    if (step.done === true) return step.value
  }
}

test('the tier selection keeps only this tier of a scene baked row', (): void => {
  expect([...inactive('phone')]).toEqual(['h2'])
  expect([...inactive('desktop')]).toEqual(['h1'])
})
