/* oxlint-disable unicorn/consistent-function-scoping, max-lines, max-lines-per-function, max-statements, typescript/prefer-readonly-parameter-types -- HA11 fixtures: made-up JSON, compared whole */

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  ModelLibrarySchema,
  ModelRowSchema,
  modelLibraryRules,
} from './model-library.ts'

import type { ModelRow } from './model-library.ts'

type Json = Record<string, unknown>

const TOWER: ModelRow = {
  id: 'watch-tower',
  category: 'buildings',
  made: 'code',
  file: 'models/tower.glb',
  material: 'stone',
  lods: [
    { from: { phone: 40, desktop: 80 }, mesh: 'tower-lo' },
    { from: 160, mesh: 'tower-block' },
  ],
  far: {
    kind: 'impostor',
    from: { phone: 200, desktop: 400 },
    file: 'models/tower-atlas.ktx2',
    frames: 16,
    size: [6, 14],
    views: 'ring',
    grid: [16, 1],
  },
  shadow: { cast: 'proxy', lod: 1 },
  channels: [
    { name: 'aSway', size: 1 },
    { name: 'aTile', size: 2 },
  ],
  sockets: [
    { id: 'flag', at: [0, 12, 0] },
    { id: 'hand', at: [0, 1, 0], bone: 'Hand.R' },
  ],
  colliders: [
    { kind: 'box', centre: [0, 5, 0], half: [2, 5, 2], yaw: 0.3 },
    { kind: 'capsule', from: [0, 0, 0], to: [0, 2, 0], radius: 0.4 },
    { kind: 'sphere', centre: [0, 11, 0], radius: 1 },
    { kind: 'mesh', file: 'models/tower-hull.glb' },
  ],
  lights: [
    {
      at: [0, 10, 0],
      colour: [2, 1.2, 0.4],
      intensity: 3,
      radius: 8,
      flicker: 0.2,
    },
  ],
  fadesForCamera: true,
  contact: { radius: 1.5, strength: 0.6 },
  variants: [
    {
      id: 'mossy',
      palette: { trim: [0.2, 0.4, 0.1] },
      parts: { banner: false },
    },
  ],
}

test('a whole model row and a card admit', (): void => {
  expect(safeParse(ModelLibrarySchema, { models: [TOWER] }).success).toBe(true)
  const card = {
    id: 'held.blade-card',
    category: 'cards',
    card: { material: 'blade-card', size: [0.2, 0.8], facing: 'fixed' },
  }
  expect(safeParse(ModelRowSchema, card).success).toBe(true)
  expect(
    safeParse(ModelRowSchema, {
      id: 'poster',
      card: { image: 'ui/poster.png', size: [1, 1], facing: 'camera' },
    }).success,
  ).toBe(true)
})

test('model rows the engine cannot draw are refused', (): void => {
  const bad = (extra: Json): boolean =>
    safeParse(ModelRowSchema, { ...TOWER, ...extra }).success
  expect(
    bad({
      lods: [
        { from: 80, mesh: 'a' },
        { from: 40, mesh: 'b' },
      ],
    }),
  ).toBe(false)
  expect(
    bad({
      lods: [
        { from: { phone: 40, desktop: 80 }, mesh: 'a' },
        { from: { phone: 30, desktop: 90 }, mesh: 'b' },
      ],
    }),
  ).toBe(false)
  expect(bad({ lods: [{ from: 40 }] })).toBe(false)
  expect(
    bad({
      far: {
        kind: 'impostor',
        from: 100,
        file: 'a.ktx2',
        frames: 16,
        size: [1, 1],
        views: 'ring',
      },
    }),
  ).toBe(false)
  expect(
    bad({
      far: {
        kind: 'card',
        from: 500,
        file: 'a.ktx2',
        frames: 16,
        size: [1, 1],
        facing: 'camera',
      },
    }),
  ).toBe(false)
  expect(
    bad({
      far: {
        kind: 'card',
        from: 500,
        file: 'a.ktx2',
        size: [1, 1],
        facing: 'upright',
      },
    }),
  ).toBe(true)
  // Codex HA11 r1: far forms say their size and how they face or what views they hold; sizes are more than nothing
  expect(bad({ far: { kind: 'card', from: 500, file: 'a.ktx2' } })).toBe(false)
  expect(
    bad({
      far: {
        kind: 'impostor',
        from: 500,
        file: 'a.ktx2',
        frames: 16,
        size: [1, 1],
      },
    }),
  ).toBe(false)
  expect(
    bad({ colliders: [{ kind: 'sphere', centre: [0, 0, 0], radius: 0 }] }),
  ).toBe(false)
  expect(
    safeParse(ModelRowSchema, {
      id: 'a',
      card: { image: 'a.png', size: [0, 1], facing: 'camera' },
    }).success,
  ).toBe(false)
  expect(
    safeParse(ModelRowSchema, {
      id: 'a',
      card: { image: 'a.png', size: [1, 1], facing: 'camera' },
      shadow: { cast: 'proxy', mesh: 'm' },
    }).success,
  ).toBe(false)
  expect(
    safeParse(ModelRowSchema, {
      id: 'a',
      card: { image: 'a.png', size: [1, 1], facing: 'camera' },
      shadow: { cast: 'proxy', file: 'p.glb', mesh: 'm' },
    }).success,
  ).toBe(true)
  expect(bad({ shadow: { cast: 'proxy', lod: 2 } })).toBe(false)
  expect(bad({ shadow: { cast: 'proxy', lod: 0, mesh: 'x' } })).toBe(false)
  expect(bad({ shadow: { cast: 'proxy' } })).toBe(false)
  expect(bad({ shadow: { cast: 'proxy', mesh: 'tower-shadow' } })).toBe(true)
  expect(bad({ channels: [{ name: 'sway', size: 1 }] })).toBe(false)
  expect(
    bad({
      channels: [
        { name: 'aSway', size: 1 },
        { name: 'aSway', size: 2 },
      ],
    }),
  ).toBe(false)
  expect(bad({ channels: [{ name: 'aSway', size: 5 }] })).toBe(false)
  expect(
    bad({
      sockets: [
        { id: 'a', at: [0, 0, 0] },
        { id: 'a', at: [1, 0, 0] },
      ],
    }),
  ).toBe(false)
  expect(bad({ colliders: [{ kind: 'cone', centre: [0, 0, 0] }] })).toBe(false)
  expect(
    bad({ card: { image: 'a.png', size: [1, 1], facing: 'camera' } }),
  ).toBe(false)
  expect(safeParse(ModelRowSchema, { id: 'a' }).success).toBe(false)
  expect(
    safeParse(ModelRowSchema, {
      id: 'a',
      card: { image: 'a.png', material: 'b', size: [1, 1], facing: 'camera' },
    }).success,
  ).toBe(false)
  expect(
    safeParse(ModelRowSchema, {
      id: 'a',
      mesh: 'm',
      card: { image: 'a.png', size: [1, 1], facing: 'camera' },
    }).success,
  ).toBe(false)
  expect(
    safeParse(ModelRowSchema, { id: 'Tower', file: 'a.glb' }).success,
  ).toBe(false)
  expect(
    safeParse(ModelLibrarySchema, { models: [TOWER, TOWER] }).success,
  ).toBe(false)
})

test('a model names declared materials, and its graph reads only declared channels', (): void => {
  const stone = {
    family: 'graph',
    graph: {
      version: 1,
      kind: 'material',
      model: 'standard',
      nodes: {
        sway: { op: 'attribute', name: 'aSway', type: 'float' },
        wet: { op: 'attribute', name: 'aWet', type: 'float', default: 0 },
        loop: {
          op: 'loop',
          count: 2,
          in: [0],
          body: {
            nodes: { seam: { op: 'attribute', name: 'aSeam', type: 'float' } },
            out: 'seam',
          },
        },
      },
      stages: { surface: { colour: [1, 1, 1] } },
    },
  }
  const sections = new Map<string, unknown>([
    ['models/library', { models: [TOWER] }],
  ])
  expect(modelLibraryRules(sections, { stone })).toEqual([
    'models/library watch-tower: its material stone reads channel aSeam, which the model does not declare',
  ])
  // Codex HA11 r1: widths must agree (even with a default), and a row with no channels declares none
  const wide = structuredClone(stone)
  wide.graph.nodes.wet = {
    op: 'attribute',
    name: 'aTile',
    type: 'vec3',
    default: 0,
  }
  expect(modelLibraryRules(sections, { stone: wide })).toEqual([
    'models/library watch-tower: its material stone reads channel aTile as 3 wide, which the model declares 2 wide',
    'models/library watch-tower: its material stone reads channel aSeam, which the model does not declare',
  ])
  const { channels: _omitted, ...bare } = TOWER
  expect(
    modelLibraryRules(new Map([['models/library', { models: [bare] }]]), {
      stone,
    }),
  ).toEqual([
    'models/library watch-tower: its material stone reads channel aSway, which the model does not declare',
    'models/library watch-tower: its material stone reads channel aSeam, which the model does not declare',
  ])
  expect(modelLibraryRules(sections, {})).toEqual([
    'models/library watch-tower: material stone is not in look.materials',
  ])
  expect(
    modelLibraryRules(new Map([['models/library', { models: 'x' }]]), {}),
  ).toEqual(['models/library parses'])
  expect(modelLibraryRules(undefined, {})).toEqual([])
})

test('Codex HA11 r3: variant maps keep every key, refuse lists, and no slot reads as bounds', (): void => {
  const library = (variant: unknown): unknown => ({
    models: [{ id: 'crate', file: 'crate.glb', variants: [variant] }],
  })
  const admits = (input: unknown): boolean =>
    safeParse(ModelLibrarySchema, input).success
  expect(admits(library({ id: 'red', palette: { body: [1, 0, 0] } }))).toBe(
    true,
  )
  expect(
    admits(
      JSON.parse(
        '{"models":[{"id":"crate","file":"crate.glb","variants":[{"id":"red","parts":{"constructor":true}}]}]}',
      ),
    ),
  ).toBe(false)
  expect(admits(library({ id: 'red', palette: [] }))).toBe(false)
  expect(admits(library({ id: 'red', parts: [] }))).toBe(false)
  expect(
    admits(library({ id: 'red', palette: { min: [1, 1, 1], max: [0, 0, 0] } })),
  ).toBe(false)
  expect(admits(library({ id: 'red', palette: { x0: [0, 0, 0] } }))).toBe(false)
})
