/* oxlint-disable unicorn/consistent-function-scoping, max-lines, max-lines-per-function, max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- HA11 fixtures: made-up JSON, compared whole */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { modelLibrary } from './format-migration-models.ts'
import {
  ModelLibrarySchema,
  ModelRowSchema,
  modelLibraryRules,
} from './model-library.ts'

import type { MigratingShard } from './format-migrations.ts'
import type { ModelRow } from './model-library.ts'

type Json = Record<string, unknown>

const STEP = new URL(
  '../../corpus/format-steps/ha11-model-library.json',
  import.meta.url,
)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { index: Json; sections: Json }
  after: { index: Json; sections: Json }
}

function shardOf(sections: Json, index: Json): MigratingShard {
  return {
    index: structuredClone(index),
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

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

test('ha11-model-library fills the library from a book once, with its index row', (): void => {
  const shard = shardOf(fixture.before.sections, fixture.before.index)
  expect(modelLibrary.repairs?.(shard)).toBe(true)
  modelLibrary.apply(shard)
  expect(Object.fromEntries(shard.sections)).toEqual(fixture.after.sections)
  expect(shard.index).toEqual(fixture.after.index)
  expect(modelLibrary.repairs?.(shard)).toBe(false)
  expect(
    safeParse(ModelLibrarySchema, shard.sections.get('models/library')).success,
  ).toBe(true)
  const used = deprecationsUsed({ index: {}, sections: shard.sections }).map(
    (row: Readonly<{ id: string }>): string => row.id,
  )
  expect(used).toContain('models.island-library')
})

test('ha11-model-library writes nothing from baked draws, and never over a library', (): void => {
  const baked = shardOf(
    {
      'models/island-library': {
        id: 'b',
        draws: [{ slot: 'rock', channels: [], file: 'r.bin', baked: {} }],
        groups: 'g',
        figures: 'f',
        collections: {},
      },
    },
    { sections: [] },
  )
  expect(modelLibrary.repairs?.(baked)).toBe(false)
  modelLibrary.apply(baked)
  expect(baked.sections.has('models/library')).toBe(false)
  const authored = shardOf(
    { ...fixture.before.sections, 'models/library': { models: [] } },
    fixture.before.index,
  )
  expect(modelLibrary.repairs?.(authored)).toBe(false)
  const odd = shardOf(
    {
      'models/island-library': {
        draws: [
          { slot: '9lives', file: 'a.glb' },
          { slot: 7, file: 'b.glb' },
        ],
      },
    },
    { sections: [] },
  )
  expect(modelLibrary.repairs?.(odd)).toBe(false)
  const used = deprecationsUsed({
    index: { files: [{ name: 'models/gear-book.json' }] },
    sections: new Map<string, unknown>([['collections/displays', {}]]),
  }).map((row: Readonly<{ id: string }>): string => row.id)
  expect(used).toContain('models.book-files')
  expect(used).toContain('models.collection-displays')
})

test('Codex HA11 r1: slots that make one id get their own, an odd draw is left alone, and the bytes cap holds', (): void => {
  const shard = shardOf(
    {
      'models/island-library': {
        draws: [
          { slot: 'crate', file: 'a.glb' },
          { slot: 'Crate', file: 'b.glb' },
          { slot: 'crate-2', file: 'c.glb' },
          { slot: 'odd', file: 'has space.glb' },
          { slot: 'barrel', file: 'd.glb' },
        ],
      },
    },
    { sections: [] },
  )
  modelLibrary.apply(shard)
  expect(shard.sections.get('models/library')).toEqual({
    models: [
      { id: 'crate', file: 'a.glb' },
      { id: 'crate-2', file: 'b.glb' },
      { id: 'crate-2-2', file: 'c.glb' },
      { id: 'barrel', file: 'd.glb' },
    ],
  })
  const huge = shardOf(
    {
      'models/island-library': { draws: [{ slot: 'crate', file: 'a.glb' }] },
      filler: { text: 'x'.repeat(1_999_990) },
    },
    { sections: [] },
  )
  expect(modelLibrary.repairs?.(huge)).toBe(false)
})

test('Codex HA11 r2: impostor grids, cards without channels, own surface materials, long ids', (): void => {
  const far = (extra: Json): boolean =>
    safeParse(ModelRowSchema, {
      ...TOWER,
      far: {
        kind: 'impostor',
        from: 500,
        file: 'a.ktx2',
        frames: 16,
        size: [1, 1],
        ...extra,
      },
    }).success
  expect(far({ views: 'hemisphere', grid: [4, 4] })).toBe(true)
  expect(far({ views: 'hemisphere', grid: [8, 4] })).toBe(false)
  expect(far({ views: 'ring', grid: [8, 2] })).toBe(false)
  expect(far({ views: 'ring' })).toBe(false)
  const card = {
    id: 'leaf',
    card: { material: 'leaf', size: [1, 1], facing: 'camera' },
  }
  expect(
    safeParse(ModelRowSchema, {
      ...card,
      channels: [{ name: 'aTint', size: 3 }],
    }).success,
  ).toBe(false)
  const sections = new Map<string, unknown>([
    [
      'models/library',
      { models: [card, { id: 'x', file: 'x.glb', material: 'constructor' }] },
    ],
  ])
  expect(
    modelLibraryRules(sections, {
      leaf: { family: 'graph', graph: { kind: 'fog', nodes: {} } },
    }),
  ).toEqual([
    'models/library leaf: material leaf is a fog graph, not a surface material',
    'models/library x: material constructor is not in look.materials',
  ])
  const long = 'a'.repeat(128)
  const shard = shardOf(
    {
      'models/island-library': {
        draws: [
          { slot: long, file: 'a.glb' },
          { slot: long, file: 'b.glb' },
        ],
      },
    },
    { sections: [] },
  )
  modelLibrary.apply(shard)
  const ids = (
    shard.sections.get('models/library') as { models: { id: string }[] }
  ).models.map((row: Readonly<{ id: string }>): string => row.id)
  expect(ids).toEqual([long, `${'a'.repeat(126)}-2`])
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
