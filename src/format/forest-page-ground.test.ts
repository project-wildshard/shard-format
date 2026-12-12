// oxlint-disable id-length, typescript/prefer-readonly-parameter-types -- a swing's axes are x and z; valibot's issues are its own mutable type
import { safeParse } from 'valibot'
import { describe, expect, it } from 'vitest'

import { ForestPageSchema } from './forestPage.ts'

// HOST-AUDIT HA12 (D): a forest page draws no floor cover of its own (the shard places it as `world/scenes` placements);
// its lanterns name the appearance book their glow texture is in, and `world/floor.json` is no family.
const page = {
  water: {
    object: 'pond',
    look: 'water',
    looks: ['water'],
    ripples: 'ripples',
    skyline: 'skyline',
    centre: 'c',
    probe: 'p',
  },
  treeLooks: [],
  id: 'page',
  graphs: [],
  wildlife: 'look/wildlife-draw.json',
  streams: { group: 'g', water: 'w', spray: 's' },
  sliceMs: 30,
  ground: {
    appearance: 'look/cover-appearance.json',
    layout: 'world/floor.json',
    sources: [],
    kinds: [],
    far: 'far',
    shadow: 'shadow',
    cells: { size: 32, pad: 2.5, extraFar: 2 },
  },
  buildings: {
    id: 'b',
    root: 'r',
    shells: 's',
    life: {
      wheel: 1,
      door: { seconds: 1, angle: 1 },
      flicker: { depth: 0, waves: [] },
      fire: [0, 1],
      lamp: [0, 1],
      glass: [0, 1],
      swing: { z: [], x: [0, 1] },
    },
    shared: 'sh',
    shadow: 'sd',
    sites: 'world/building-sites.json',
    variants: [],
    light: { count: 0, color: 0, intensity: 0, distance: 0, decay: 0 },
    hearth: 'h',
    sunParam: 's',
    lampsParam: 'l',
    shadeParam: 'd',
    nightShade: 0.8,
    sightSlack: 0.75,
    material: 'm.',
    save: 'save',
    floors: [],
    firePits: [],
  },
  props: [],
  lanterns: {
    texture: 'glow',
    color: 0,
    size: 1,
    order: 6,
    range: 150,
    day: 0.1,
    flicker: [0, 0, 0, 0],
    light: { color: 0, intensity: 0, distance: 0, decay: 0 },
    rows: [],
  },
  landmarks: [],
}
const { ground: _unused, ...bare } = page
const named = { ...bare, lanterns: { ...bare.lanterns, appearance: 'look/cover-appearance.json' } }

describe('forest page floor cover (HA12, deleted)', (): void => {
  it('refuses a page that names a ground', (): void => {
    expect(safeParse(ForestPageSchema, { ...named, ground: page.ground }).success).toBe(false)
  })
  it('refuses a page whose lanterns name no appearance', (): void => {
    expect(safeParse(ForestPageSchema, bare).success).toBe(false)
  })
  it('admits a page whose lanterns name their appearance', (): void => {
    expect(safeParse(ForestPageSchema, named).success).toBe(true)
  })
  it('no longer registers the floor layout family', async (): Promise<void> => {
    const { registeredJsonContract } = await import('./registeredJson.ts')
    expect(registeredJsonContract('world/floor.json')).toBeUndefined()
  })
})
