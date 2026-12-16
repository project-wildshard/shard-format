// oxlint-disable typescript/no-non-null-assertion, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, max-lines, max-lines-per-function, max-statements -- a test: copies of the fixture edited inline
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { ScenePagesSchema, scenePagesRules } from './scene-pages.ts'

import type { ScenePages, ScenePagesContext } from './scene-pages.ts'

type Json = Record<string, unknown>

const PAGES: ScenePages = {
  layers: [
    { id: 'surface', floor: { min: -5, max: 200 } },
    {
      id: 'deep',
      floor: { min: -120, max: -5 },
      hides: ['surface'],
      sky: 'hidden',
    },
  ],
  pages: [
    {
      id: 'plain',
      kind: 'ground',
      layer: 'surface',
      box: { min: [-250, -5, -250], max: [250, 200, 250] },
      stream: 230,
      terrain: 'ground-mat',
      shadows: [
        { tags: ['tree'], cast: true, receive: false, proxy: 'tree-proxy' },
      ],
      collide: true,
    },
    {
      id: 'hall',
      kind: 'interior',
      layer: 'surface',
      box: { min: [10, 0, 10], max: [30, 12, 40] },
      indoor: true,
      collide: true,
      interior: {
        light: {
          colour: 16_755_200,
          intensity: 1.2,
          sun: false,
        },
        weather: { mute: true },
        look: 'hall-mat',
        exits: [
          {
            id: 'door',
            at: [20, 0, 10],
            to: 'plain',
            arrive: [20, 0, 5],
            by: 'fade',
          },
        ],
      },
    },
    {
      id: 'grotto',
      kind: 'cave',
      layer: 'deep',
      box: { min: [-40, -100, -40], max: [40, -10, 40] },
      collide: true,
      mouths: [[0, -10, 40]],
      interior: {
        light: {
          colour: 3_355_443,
          intensity: 0.4,
          sun: false,
          lampMap: 'deep-lamps',
        },
        weather: { mute: ['rain', 'wet'] },
        look: 'hall-mat',
        exits: [
          {
            id: 'mouth',
            at: [0, -10, 40],
            to: 'plain',
            arrive: [0, 0, 60],
            by: 'portal',
          },
        ],
      },
    },
    {
      id: 'ranges',
      kind: 'backdrop',
      distance: { min: 600, max: 30_000 },
      model: 'far-range',
      collide: false,
    },
  ],
  scatter: [
    {
      id: 'grass',
      page: 'plain',
      model: 'tuft',
      density: 40,
      most: 4000,
      seed: 3,
      slope: { min: 0, max: 30 },
      avoid: ['road'],
      cast: false,
      collide: false,
    },
  ],
  lampMaps: [
    {
      id: 'deep-lamps',
      layer: 'deep',
      texel: 2,
      bands: [
        { min: -120, max: -60 },
        { min: -60, max: -5 },
      ],
      lamps: ['lamp'],
      rebake: 'on-change',
    },
  ],
}

const CONTEXT: ScenePagesContext = {
  tags: new Set(['tree', 'road', 'lamp']),
  models: new Set(['tree-proxy', 'tuft', 'far-range']),
  materials: new Set(['ground-mat', 'hall-mat']),
  scenes: new Set(['plain-step']),
  channels: new Set(['overcast', 'rain', 'wet', 'wind', 'fog']),
}

function admits(value: unknown): boolean {
  return safeParse(ScenePagesSchema, value).success
}

function withPage(at: number, extra: Json): Json {
  return {
    ...PAGES,
    pages: PAGES.pages.map((page: unknown, index: number): unknown =>
      index === at ? { ...(page as Json), ...extra } : page,
    ),
  }
}

test('layers in one column, interiors, a cave, a backdrop, scatter and lamp maps admit; each page kind keeps its parts', (): void => {
  expect(admits(PAGES)).toBe(true)
  expect(scenePagesRules(PAGES, CONTEXT)).toEqual([])
  // A backdrop is drawn, never collided, and has no layer or box.
  expect(admits(withPage(3, { collide: true }))).toBe(false)
  expect(admits(withPage(3, { box: { min: [0, 0, 0], max: [1, 1, 1] } }))).toBe(
    false,
  )
  // A near page has a layer and a box inside the 500 m cube; no distance band.
  expect(admits(withPage(0, { distance: { min: 1, max: 2 } }))).toBe(false)
  expect(
    admits(withPage(0, { box: { min: [-251, 0, 0], max: [0, 1, 1] } })),
  ).toBe(false)
  expect(admits(withPage(0, { box: { min: [0, 0, 0], max: [0, 1, 1] } }))).toBe(
    false,
  )
  // An interior carries its interior; a ground page none; a cave its mouths (1 to 4).
  expect(admits(withPage(1, { interior: undefined }))).toBe(false)
  expect(
    admits(withPage(0, { interior: (PAGES.pages[1] as Json)['interior'] })),
  ).toBe(false)
  expect(admits(withPage(2, { mouths: undefined }))).toBe(false)
  expect(
    admits(
      withPage(2, {
        mouths: [
          [0, 0, 0],
          [1, 0, 0],
          [2, 0, 0],
          [3, 0, 0],
          [4, 0, 0],
        ],
      }),
    ),
  ).toBe(false)
  // Layer floors never overlap; ids are unique.
  expect(
    admits({
      ...PAGES,
      layers: [PAGES.layers[0], { id: 'deep', floor: { min: -120, max: 0 } }],
    }),
  ).toBe(false)
  expect(admits({ ...PAGES, pages: [PAGES.pages[0], PAGES.pages[0]] })).toBe(
    false,
  )
  // Lamp maps take 1 to 4 height bands.
  expect(
    admits({
      ...PAGES,
      lampMaps: [{ ...PAGES.lampMaps![0]!, bands: [] }],
    }),
  ).toBe(false)
  expect(admits({ ...PAGES, extra: true })).toBe(false)
})

test('a page, scatter row and lamp map name only what the section and file declare', (): void => {
  const broken = structuredClone({
    ...withPage(0, {
      layer: 'attic',
      terrain: 'moss-mat',
      shadows: [
        { tags: ['bush'], cast: true, receive: true, proxy: 'bush-proxy' },
      ],
    }),
    layers: [
      { ...PAGES.layers[0]!, hides: ['surface', 'cellar'] },
      PAGES.layers[1]!,
    ],
    scatter: [
      {
        ...PAGES.scatter![0]!,
        page: 'ranges',
        model: 'fern',
        avoid: ['river'],
      },
    ],
    lampMaps: [{ ...PAGES.lampMaps![0]!, layer: 'attic', lamps: ['torch'] }],
  }) as ScenePages
  ;(broken.pages[1]!.interior!.exits[0]! as Json)['to'] = 'hall'
  ;(broken.pages[2]!.interior!.weather as Json)['mute'] = ['ash']
  expect(scenePagesRules(broken, CONTEXT)).toEqual([
    'world/pages layer surface: hidden layer cellar is not declared',
    'world/pages layer surface: a layer never hides itself',
    'world/pages page plain: layer attic is not declared',
    'world/pages page plain: terrain material moss-mat is not declared',
    'world/pages page plain: tag bush is not declared',
    'world/pages page plain: shadow proxy model bush-proxy is not declared',
    'world/pages page hall: exit door leads to its own page',
    'world/pages page hall: exit door arrives outside hall',
    'world/pages page grotto: weather channel ash is not declared',
    'world/pages page grotto: its lamp map is on another layer',
    'world/pages scatter grass: page ranges is not a ground, interior or cave page',
    'world/pages scatter grass: model fern is not declared',
    'world/pages scatter grass: tag river is not declared',
    'world/pages lamp map deep-lamps: layer attic is not declared',
    'world/pages lamp map deep-lamps: tag torch is not declared',
  ])
})

test('HA12/HA13 deprecations: the one-zone page kinds and their files', (): void => {
  const used = deprecationsUsed({
    index: {
      files: [
        { name: 'world/crag-cave.json' },
        { name: 'world/population-fields/one.json' },
      ],
    },
    sections: new Map<string, unknown>([
      [
        'client/plan',
        {
          features: [
            { kind: 'world.forest-page' },
            { kind: 'world.bind-sets' },
            { kind: 'world.dressing' },
          ],
        },
      ],
    ]),
  }).map((row: Readonly<{ id: string }>): string => row.id)
  for (const id of [
    'pages.biome-page',
    'pages.grass-page',
    'pages.cave-interior',
    'pages.page-movers',
    'pages.dressing',
  ]) {
    expect(used).toContain(id)
  }
})

test('Codex G1 r1: pages, mouths, exits and lamp bands sit where they belong', (): void => {
  const placed = structuredClone(PAGES)
  const grotto = placed.pages[2]!
  grotto.box = { min: [-40, -100, -40], max: [40, 10, 40] }
  grotto.mouths = [
    [0, -10, 40],
    [0, -10, 40],
    [0, -10, 90],
  ]
  grotto.interior!.exits = [
    { id: 'up', at: [0, 500, 0], to: 'ranges', arrive: [0, 0, 0], by: 'fade' },
    {
      id: 'out',
      at: [0, -10, 40],
      to: 'plain',
      arrive: [0, 500, 0],
      by: 'portal',
    },
  ]
  placed.pages[1]!.interior!.light.lampMap = 'deep-lamps'
  placed.lampMaps![0]!.bands = [
    { min: -200, max: -60 },
    { min: -70, max: -5 },
  ]
  const errors = scenePagesRules(placed, CONTEXT)
  for (const line of [
    "world/pages page grotto: its box leaves its layer's floor band",
    'world/pages page grotto: each mouth once',
    'world/pages page grotto: a mouth outside its box',
    'world/pages page grotto: exit up outside its box',
    'world/pages page grotto: exit up leads to a backdrop',
    'world/pages page grotto: exit out arrives outside plain',
    'world/pages page hall: its lamp map is on another layer',
    "world/pages lamp map deep-lamps: a band leaves its layer's floor band",
    'world/pages lamp map deep-lamps: its bands overlap',
  ]) {
    expect(errors).toContain(line)
  }
  // An interior needs a look and at least one exit; a backdrop its far model
  expect(
    admits(
      withPage(1, { interior: { ...PAGES.pages[1]!.interior!, exits: [] } }),
    ),
  ).toBe(false)
  expect(admits(withPage(3, { model: undefined }))).toBe(false)
  expect(
    scenePagesRules(
      withPage(0, { scenes: ['lost-step'] }) as unknown as ScenePages,
      CONTEXT,
    ),
  ).toEqual(['world/pages page plain: scene step lost-step is not declared'])
})

test('Codex G1 r2: one lamp map per layer; a scene step id runs to 256', (): void => {
  const twice = structuredClone(PAGES)
  twice.lampMaps = [
    ...twice.lampMaps!,
    { ...twice.lampMaps![0]!, id: 'more-lamps' },
  ]
  expect(admits(twice)).toBe(false)
  const long = 's'.repeat(200)
  expect(admits(withPage(0, { scenes: [long] }))).toBe(true)
})

test('HA12 (lane ha12-2): the cave word still finds its files in their folder families', (): void => {
  for (const name of [
    'world/interior-shells/any.json',
    'world/interiors/any.json',
  ]) {
    const used = deprecationsUsed({
      index: { files: [{ name }] },
      sections: new Map<string, unknown>(),
    }).map((row: Readonly<{ id: string }>): string => row.id)
    expect(used, name).toContain('pages.cave-interior')
  }
  const sites = deprecationsUsed({
    index: { files: [{ name: 'world/building-sites/any.json' }] },
    sections: new Map<string, unknown>(),
  }).map((row: Readonly<{ id: string }>): string => row.id)
  expect(sites).toContain('pages.biome-page')
})
