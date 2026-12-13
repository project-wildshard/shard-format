// oxlint-disable id-length, typescript/prefer-readonly-parameter-types -- a swing's axes are x and z; valibot's issues are its own mutable type
import { safeParse } from 'valibot'
import { describe, expect, it } from 'vitest'

import { ForestPageSchema } from './forestPage.ts'

// HOST-AUDIT HA12 (cabin life, `hearth`): the hearth smoke look reads the graph inputs `keyLightColour`, `lampLevel`
// and `nightLevel` itself, so a forest page may leave out the hearth params the page wrote each frame. The five go
// together: a page names all of them or none.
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
    appearance: 'look/cover-appearance.json',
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
const {
  hearth: _h,
  sunParam: _s,
  lampsParam: _l,
  shadeParam: _d,
  nightShade: _n,
  ...hearthless
} = page.buildings

describe('forest page hearth params (HA12)', (): void => {
  it('admits a page with its hearth params', (): void => {
    expect(safeParse(ForestPageSchema, page).success).toBe(true)
  })
  it('admits a page with none of them', (): void => {
    const parsed = safeParse(ForestPageSchema, {
      ...page,
      buildings: hearthless,
    })
    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.output.buildings.hearth).toBe(undefined)
  })
  it('refuses a page with some of them', (): void => {
    const parsed = safeParse(ForestPageSchema, {
      ...page,
      buildings: { ...hearthless, hearth: 'h' },
    })
    expect(parsed.issues?.map((issue): string => issue.message)).toEqual([
      'Forest page hearth params come all together or not at all',
    ])
  })
})
