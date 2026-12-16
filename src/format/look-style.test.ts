/* oxlint-disable max-lines, max-lines-per-function, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, max-statements, eslint/id-length, unicorn/consistent-function-scoping -- HA7 fixtures: made-up JSON, compared whole; graph nodes keep their one-letter ids */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import {
  deletedFieldsIn,
  mendDeletedFields,
} from './format-migration-deleted.ts'
import { lookStyle } from './format-migration-style.ts'
import { GRAPH_STYLE_OPS } from './graph-style-ops.ts'
import {
  LookStyleSchema,
  lookStyleFileRules,
  WorldFieldsSchema,
  lookStyleRules,
  styleSourceOf,
} from './look-style.ts'
import { GRAPH_OPS, validateGraph } from './materialGraph.ts'

import type { MigratingShard } from './format-migrations.ts'
import type { LookStyle, WorldField } from './look-style.ts'

type Json = Record<string, unknown>

const STEP = new URL(
  '../../corpus/format-steps/ha7-look-style.json',
  import.meta.url,
)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { sections: Json }
  after: { sections: Json }
}

function shardOf(sections: Json, index: Json = {}): MigratingShard {
  return {
    index: structuredClone(index),
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

const FIELD: WorldField = {
  id: 'wake',
  channels: 4,
  cell: 1,
  min: [-256, -256],
  max: [256, 256],
  rest: [0, 0, 0, 0],
  relax: 30,
  source: 'script',
}

const FULL: LookStyle = {
  lighting: {
    preset: 'toon',
    params: { lift: [0.1, 0.1, 0.2], rim: 0.5, rimBack: [0.2, 0.8] },
  },
  masks: ['ink', 'glow'],
  tone: {
    curve: 'aces',
    mix: 0.55,
    white: 3.6,
    shoulder: 0.8,
    toe: { colour: [0.05, 0.04, 0.1], amount: 0.2 },
  },
  screen: [
    {
      id: 'hurt',
      effect: 'vignette',
      strength: 0.8,
      colour: [0.6, 0, 0],
      ease: { in: 0.05, out: 0.6 },
      drive: { event: 'player.hurt' },
    },
    {
      id: 'low',
      effect: 'pulse',
      strength: 0.5,
      ease: { in: 0.2, out: 0.5 },
      drive: { read: 'player.health.share', from: 0.3, to: 0 },
    },
    {
      id: 'gallop',
      effect: 'speed',
      strength: 0.4,
      ease: { in: 0.3, out: 0.3 },
      drive: { read: 'player.speed', from: 8, to: 16 },
    },
    { id: 'curtain', effect: 'fade', strength: 1, ease: { in: 0.5, out: 0.5 } },
  ],
  costs: {
    renderScale: { phone: 0.75, desktop: 1 },
    shadowSize: { phone: 1024, desktop: 4096 },
    ao: { phone: false, desktop: true },
    motes: { phone: 256, desktop: 1024 },
    governor: {
      phone: { fps: 30, floor: 0.5 },
      desktop: { fps: 60, floor: 0.75 },
    },
  },
  over: [
    {
      key: 'storm',
      tone: { curve: 'aces', mix: 0.3 },
      params: { rim: 0.2 },
      bloom: 0.5,
    },
  ],
  chain: [
    { pass: 'ao', tiers: ['desktop'] },
    { pass: 'ink' },
    { pass: 'bloom', source: 'glow' },
    { pass: 'tone' },
    { pass: 'screen' },
    { pass: 'graph', post: 0 },
    { pass: 'grain', params: { amount: 0.04 } },
  ],
}

test('a whole style and a world field admit', (): void => {
  expect(safeParse(LookStyleSchema, FULL).success).toBe(true)
  expect(safeParse(WorldFieldsSchema, [FIELD]).success).toBe(true)
  expect(
    safeParse(LookStyleSchema, { lighting: { graph: 'zone-light' } }).success,
  ).toBe(true)
})

test('style shapes the engine cannot draw are refused', (): void => {
  const bad = (style: Json): boolean =>
    safeParse(LookStyleSchema, { lighting: { preset: 'pbr' }, ...style })
      .success
  expect(bad({ chain: [{ pass: 'tone' }, { pass: 'bloom' }] })).toBe(false)
  expect(bad({ chain: [{ pass: 'tone' }, { pass: 'tone' }] })).toBe(false)
  expect(bad({ chain: [{ pass: 'graph' }] })).toBe(false)
  expect(bad({ chain: [{ pass: 'tone', post: 0 }] })).toBe(false)
  expect(bad({ chain: [{ pass: 'bloom', source: 'glow' }] })).toBe(false)
  expect(
    bad({ masks: ['glow'], chain: [{ pass: 'bloom', source: 'glow' }] }),
  ).toBe(true)
  expect(bad({ chain: [{ pass: 'tone', source: 'bright' }] })).toBe(false)
  expect(bad({ masks: ['ink', 'ink'] })).toBe(false)
  expect(bad({ masks: ['veil'] })).toBe(false)
  expect(
    bad({
      screen: [
        {
          id: 'a',
          effect: 'tint',
          strength: 1,
          ease: { in: 0, out: 0 },
          drive: { read: 'player.speed', from: 1, to: 1 },
        },
      ],
    }),
  ).toBe(false)
  expect(
    bad({
      screen: [
        { id: 'a', effect: 'shake', strength: 1, ease: { in: 0, out: 0 } },
      ],
    }),
  ).toBe(false)
  expect(bad({ costs: { shadowSize: { phone: 1024 } } })).toBe(false)
  expect(bad({ over: [{ key: 'storm' }, { key: 'storm' }] })).toBe(false)
  expect(
    safeParse(LookStyleSchema, { lighting: { preset: 'toon', graph: 'x' } })
      .success,
  ).toBe(false)
  expect(
    safeParse(LookStyleSchema, { lighting: { preset: 'gloss' } }).success,
  ).toBe(false)
})

test('a world field says how it is filled and fits its cells', (): void => {
  const field = (extra: Json): boolean =>
    safeParse(WorldFieldsSchema, [{ ...FIELD, ...extra }]).success
  expect(field({ source: 'bake' })).toBe(false)
  expect(field({ source: 'bake', file: 'd'.repeat(64) })).toBe(true)
  expect(field({ source: 'bake', file: 'world/fields/wake.bin' })).toBe(false)
  expect(field({ source: 'bodies' })).toBe(false)
  expect(
    field({ source: 'bodies', stamp: { channel: 0, value: 1, radius: 0.6 } }),
  ).toBe(true)
  expect(
    field({
      source: 'bodies',
      channels: 1,
      rest: [0],
      stamp: { channel: 2, value: 1, radius: 0.6 },
    }),
  ).toBe(false)
  expect(field({ rest: [0] })).toBe(false)
  expect(field({ cell: 0.1 })).toBe(false)
  expect(field({ min: [10, 0], max: [0, 10] })).toBe(false)
  expect(safeParse(WorldFieldsSchema, [FIELD, FIELD]).success).toBe(false)
})

function material(stages: Json, nodes: Json): Json {
  return { version: 1, kind: 'material', model: 'standard', nodes, stages }
}

test('graphs write masks, read them in post and sample world fields', (): void => {
  const writes = validateGraph(
    material(
      { surface: { colour: [1, 1, 1], 'mask.glow': 'one', 'mask.ink': 0 } },
      { one: { op: 'const', value: 1 } },
    ),
  )
  expect(writes.ok).toBe(true)
  const reads = validateGraph({
    version: 1,
    kind: 'post',
    nodes: {
      c: { op: 'sceneColour' },
      rgb: { op: 'swizzle', in: ['c'], mask: 'xyz' },
      m: { op: 'sceneMask', name: 'glow' },
      out: { op: 'mul', in: ['rgb', 'm'] },
    },
    stages: { post: { colour: 'out' } },
  })
  expect(reads.ok).toBe(true)
  if (reads.ok) {
    expect(reads.cost.samplers).toBe(2)
  }
  const badMask = validateGraph({
    version: 1,
    kind: 'post',
    nodes: {
      m: { op: 'sceneMask', name: 'veil' },
      out: { op: 'combine', in: ['m', 'm', 'm'] },
    },
    stages: { post: { colour: 'out' } },
  })
  expect(badMask.ok).toBe(false)
  const field = validateGraph(
    material(
      { surface: { colour: 'rgb' } },
      {
        p: { op: 'positionWorld' },
        xz: { op: 'swizzle', in: ['p'], mask: 'xz' },
        f: { op: 'worldField', name: 'wake', in: ['xz'] },
        g: { op: 'worldField', name: 'wake', in: ['xz'] },
        sum: { op: 'add', in: ['f', 'g'] },
        rgb: { op: 'swizzle', in: ['sum'], mask: 'xyz' },
      },
    ),
  )
  expect(field.ok).toBe(true)
  if (field.ok) {
    expect(field.cost.samplers).toBe(1)
  }
  const badField = validateGraph(
    material(
      { surface: { colour: 'rgb' } },
      {
        p: { op: 'positionWorld' },
        f: { op: 'worldField', name: 'wake', in: ['p'] },
        rgb: { op: 'swizzle', in: ['f'], mask: 'xyz' },
      },
    ),
  )
  expect(badField.ok).toBe(false)
  const inMaterial = validateGraph(
    material(
      { surface: { colour: [1, 1, 1], alpha: 'm' } },
      { m: { op: 'sceneMask', name: 'ink' } },
    ),
  )
  expect(inMaterial.ok).toBe(false)
  const unnamed = validateGraph(
    material(
      { surface: { colour: 'rgb' } },
      {
        xz: { op: 'const', value: [0, 0] },
        f: { op: 'worldField', in: ['xz'] },
        rgb: { op: 'swizzle', in: ['f'], mask: 'xyz' },
      },
    ),
  )
  expect(unnamed.ok).toBe(false)
})

test('the style rules check names across the look', (): void => {
  const materials: Json = {
    lit: {
      family: 'graph',
      graph: material(
        {
          surface: { colour: [1, 1, 1], 'mask.wet': 0.5 },
          lighting: { sun: [1, 1, 1] },
        },
        {},
      ),
    },
    flat: {
      family: 'graph',
      graph: material(
        { surface: { colour: 'rgb' } },
        {
          xz: { op: 'const', value: [0, 0] },
          f: { op: 'worldField', name: 'tracks', in: ['xz'] },
          rgb: { op: 'swizzle', in: ['f'], mask: 'xyz' },
        },
      ),
    },
  }
  const errors = lookStyleRules({
    look: {
      style: {
        lighting: { graph: 'flat' },
        chain: [{ pass: 'graph', post: 1 }],
        over: [{ key: 'dusk-storm' }],
        screen: [
          {
            id: 'a',
            effect: 'tint',
            strength: 1,
            ease: { in: 0, out: 0 },
            drive: { state: 'rage', scope: 'player', from: 0, to: 1 },
          },
        ],
      },
      materials,
      post: [{ graph: {} }],
    },
    namedKeys: ['storm'],
    stateFields: ['player.health'],
  })
  expect(errors).toEqual([
    'material lit: mask wet is not declared in look.style.masks',
    'material flat: world field tracks is not declared in look.fields',
    'look.style.lighting: flat is a standard material graph with a lighting stage',
    'look.style.chain: graph pass 1 names no look.post pass',
    'look.style.over: dusk-storm names no world/days sky named key',
    'look.style.screen a: player.rage is no declared public numeric state field',
  ])
  expect(
    lookStyleRules({
      look: {
        style: { lighting: { graph: 'lit' }, masks: ['wet'] },
        fields: [{ ...FIELD, id: 'tracks' }],
        materials,
      },
      namedKeys: [],
      stateFields: [],
    }),
  ).toEqual([])
  expect(
    lookStyleRules({
      look: { style: { lighting: { graph: 'none' } }, materials: {} },
      namedKeys: [],
      stateFields: [],
    }),
  ).toEqual(['look.style.lighting: none names no graph of look.materials'])
})

test('ha7-look-style fills the style from a toon look and repairs once', (): void => {
  const shard = shardOf(fixture.before.sections)
  expect(lookStyle.repairs?.(shard)).toBe(true)
  lookStyle.apply(shard)
  expect(Object.fromEntries(shard.sections)).toEqual(fixture.after.sections)
  expect(lookStyle.repairs?.(shard)).toBe(false)
  const { look } = shard.sections.get('look/look') as {
    look: { style: unknown }
  }
  const decoded = safeParse(LookStyleSchema, look.style)
  expect(decoded.success).toBe(true)
  // Codex HA7 r1: a two-item tuple must not match (and strip) a colour's third value.
  expect(decoded.output).toEqual(look.style)
  expect(
    deprecationsUsed({ index: {}, sections: shard.sections }).map(
      (row: Readonly<{ id: string }>): string => row.id,
    ),
  ).toContain('look.toon-lighting')
})

test('ha7-look-style reads a painted light and a painterly page, and never overwrites a style', (): void => {
  const base = fixture.before.sections['look/look']
  const painted = shardOf({
    'look/look': base,
    'look/painted': {
      look: {
        light: {
          bounce: [0.2, 0.1, 0.05],
          bounceLift: 0.3,
          rim: [1, 0.9, 0.7],
          floor: [0.1, 0.1, 0.12],
          prefix: 'p',
          optOut: 'o',
          rimBack: [0.2, 0.9],
        },
      },
    },
  })
  lookStyle.apply(painted)
  expect(
    (painted.sections.get('look/look') as { look: { style: unknown } }).look
      .style,
  ).toEqual({
    lighting: {
      preset: 'painted',
      params: {
        bounce: [0.2, 0.1, 0.05],
        bounceLift: 0.3,
        rim: [1, 0.9, 0.7],
        floor: [0.1, 0.1, 0.12],
        rimBack: [0.2, 0.9],
      },
    },
  })
  const painterly = shardOf({
    'look/look': base,
    'client/plan': {
      version: 1,
      features: [
        {
          kind: 'look.painterly',
          shadeTint: [0.1, 0.14, 0.3],
          rimColor: [1.4, 1.2, 0.9],
          wind: { x: 1, z: 0, strength: 1 },
        },
      ],
    },
  })
  lookStyle.apply(painterly)
  expect(
    (painterly.sections.get('look/look') as { look: { style: unknown } }).look
      .style,
  ).toEqual({
    lighting: {
      preset: 'painterly',
      params: { shade: [0.1, 0.14, 0.3], rim: [1.4, 1.2, 0.9] },
    },
  })
  const authored = shardOf({
    ...fixture.before.sections,
    'look/look': {
      look: {
        ...((base as Json)['look'] as Json),
        style: { lighting: { preset: 'pbr' } },
      },
    },
  })
  expect(lookStyle.repairs?.(authored)).toBe(false)
  lookStyle.apply(authored)
  expect(
    (authored.sections.get('look/look') as { look: { style: unknown } }).look
      .style,
  ).toEqual({ lighting: { preset: 'pbr' } })
  const bare = shardOf({ 'look/look': base })
  expect(lookStyle.repairs?.(bare)).toBe(false)
  const noParams = shardOf({
    'look/look': base,
    'look/toon': { lighting: { initial: {} } },
  })
  lookStyle.apply(noParams)
  expect(
    (noParams.sections.get('look/look') as { look: { style: unknown } }).look
      .style,
  ).toEqual({ lighting: { preset: 'toon' } })
})

test('the old post-graph file is counted, with no chain step; colour functions are gone (ha7-3 delete)', (): void => {
  const used = deprecationsUsed({
    index: { files: [{ name: 'look/post.json' }] },
    sections: new Map<string, unknown>([['look/colour-functions', {}]]),
  }).map((row: Readonly<{ id: string }>): string => row.id)
  expect(used).toContain('look.post-graph-file')
  expect(used).not.toContain('look.colour-functions')
})

test('Codex HA7 r1: exact tuples, state names, area grades and tier-costed passes', (): void => {
  const admits = (style: unknown): boolean =>
    safeParse(LookStyleSchema, style).success
  const decoded = safeParse(LookStyleSchema, FULL)
  expect(decoded.output).toEqual(FULL)
  expect(
    admits({
      ...FULL,
      lighting: { preset: 'toon', params: { lift: [1, 2, 3, 4] } },
    }),
  ).toBe(false)
  const rage = {
    lighting: { preset: 'pbr' },
    screen: [
      {
        id: 'rage',
        effect: 'tint',
        strength: 0.5,
        ease: { in: 0.2, out: 0.4 },
        drive: { state: 'rage.level', scope: 'player', from: 0, to: 10 },
      },
    ],
  }
  expect(admits(rage)).toBe(true)
  expect(
    admits({
      lighting: { preset: 'pbr' },
      over: [
        {
          key: 'cave',
          grade: {
            contrast: 1.2,
            lift: [0, 0, 0.02],
            gain: [1, 0.95, 0.9],
            gamma: 1.1,
          },
        },
      ],
    }),
  ).toBe(true)
  expect(
    admits({
      lighting: { preset: 'pbr' },
      over: [{ key: 'cave', grade: { gamma: 0 } }],
    }),
  ).toBe(false)
  const aoOff = {
    lighting: { preset: 'pbr' },
    costs: { ao: { phone: false, desktop: true } },
  }
  expect(admits({ ...aoOff, chain: [{ pass: 'ao' }] })).toBe(false)
  expect(admits({ ...aoOff, chain: [{ pass: 'ao', tiers: ['phone'] }] })).toBe(
    false,
  )
  expect(
    admits({ ...aoOff, chain: [{ pass: 'ao', tiers: ['desktop'] }] }),
  ).toBe(true)
})

test('HA7: the style ops are merged into GRAPH_OPS, the same specs', (): void => {
  expect(Object.keys(GRAPH_STYLE_OPS)).toEqual(['sceneMask', 'worldField'])
  for (const op of Object.keys(GRAPH_STYLE_OPS)) {
    expect(GRAPH_OPS[op]).toBe(GRAPH_STYLE_OPS[op])
  }
})

test('Codex HA7 r1: packed graph files get the same style checks', (): void => {
  const hash = (char: string): string => char.repeat(64)
  const graphs = new Map<string, unknown>([
    [
      hash('a'),
      material(
        { surface: { colour: 'rgb' } },
        {
          xz: { op: 'const', value: [0, 0] },
          f: { op: 'worldField', name: 'tracks', in: ['xz'] },
          rgb: { op: 'swizzle', in: ['f'], mask: 'xyz' },
        },
      ),
    ],
  ])
  const look = {
    style: { lighting: { graph: 'flat' } },
    materials: { flat: { family: 'graph', file: hash('a') } },
    post: [{ file: hash('b') }],
  }
  expect(
    lookStyleFileRules(look, (file: string): unknown => graphs.get(file)),
  ).toEqual([
    'material flat: world field tracks is not declared in look.fields',
    'look.style.lighting: flat is a standard material graph with a lighting stage',
  ])
  expect(
    lookStyleFileRules(
      { materials: { flat: { family: 'graph', graph: {} } } },
      (): unknown => undefined,
    ),
  ).toEqual([])
})

test('Codex HA7 r1: an unreadable packed graph is left to the graph file rules', (): void => {
  expect(
    lookStyleFileRules(
      {
        style: { lighting: { graph: 'flat' } },
        materials: { flat: { family: 'graph', file: 'c'.repeat(64) } },
      },
      (): unknown => {
        throw new Error('unreadable')
      },
    ),
  ).toEqual([])
})

test('Codex HA7 r2: legacy extras, lighting params, the post cap, the active day and baked files', (): void => {
  const sections = structuredClone(fixture.before.sections)
  const toon = sections['look/toon'] as { lighting: { initial: Json } }
  toon.lighting.initial['uToonLift'] = [0.1, 0.12, 0.2, 9]
  const shard = shardOf(sections)
  lookStyle.apply(shard)
  const { look } = shard.sections.get('look/look') as {
    look: { style: { lighting: { params: Json } } }
  }
  expect(look.style.lighting.params['lift']).toEqual([0.1, 0.12, 0.2])

  const rules = (style: unknown, extra: Json = {}): string[] =>
    lookStyleRules({
      look: { style: style as LookStyle, materials: {}, ...extra },
      namedKeys: ['storm'],
      stateFields: [],
      files: ['e'.repeat(64)],
    })
  expect(
    rules({
      lighting: { preset: 'toon', params: { lift: [0, 0, 0], glow: 1 } },
      over: [{ key: 'storm', params: { night: 0.2, bounce: 1 } }],
    }),
  ).toEqual([
    'look.style.lighting: glow is not a param the lighting takes',
    'look.style.over storm: bounce is not a param the lighting takes',
  ])
  expect(
    rules(
      { lighting: { preset: 'pbr' } },
      { fields: [{ ...FIELD, source: 'bake', file: 'f'.repeat(64) }] },
    ),
  ).toEqual([`look.fields ${FIELD.id}: its baked file is not a files row`])

  const capped = {
    lighting: { preset: 'pbr' },
    costs: { postPasses: { phone: 0, desktop: 1 } },
  }
  expect(
    safeParse(LookStyleSchema, {
      ...capped,
      chain: [{ pass: 'graph', post: 0 }],
    }).success,
  ).toBe(false)
  expect(
    safeParse(LookStyleSchema, {
      ...capped,
      chain: [{ pass: 'graph', post: 0, tiers: ['desktop'] }],
    }).success,
  ).toBe(true)

  const source = styleSourceOf(
    {
      look: { materials: {} },
      rows: {
        days: [
          { sky: { named: [{ id: 'storm' }] } },
          { sky: { named: [{ id: 'other' }] } },
        ],
      },
      files: [{ hash: 'e'.repeat(64) }],
    },
    [],
  )
  expect(source.namedKeys).toEqual(['storm'])
  expect(source.files).toEqual(['e'.repeat(64)])
})

test('Codex HA7 r3: an old pair keeps two items, numbers or not past them', (): void => {
  const painted = shardOf({
    'look/look': fixture.before.sections['look/look'],
    'look/painted': {
      look: {
        light: {
          bounce: [0.2, 0.1, 0.05],
          bounceLift: 0.3,
          rim: [1, 0.9, 0.7, 5],
          floor: [0.1, 0.1, 0.12],
          prefix: 'p',
          optOut: 'o',
          rimBack: [0.2, 0.9, 7],
          rimSide: [0.1, 0.3, 'x'],
        },
      },
    },
  })
  lookStyle.apply(painted)
  const { look } = painted.sections.get('look/look') as {
    look: { style: { lighting: { params: Json } } }
  }
  expect(look.style.lighting.params['rim']).toEqual([1, 0.9, 0.7])
  expect(look.style.lighting.params['rimBack']).toEqual([0.2, 0.9])
  expect(look.style.lighting.params['rimSide']).toEqual([0.1, 0.3])
})

test('HA7 delete: a copy with the painterly page row gets its style, and the row leaves both plans', (): void => {
  const row = {
    kind: 'look.painterly',
    shadeTint: [0.1, 0.16, 0.36],
    rimColor: [1.5, 1.28, 0.95],
    wind: { x: 1, z: 0.35, strength: 1 },
  }
  const shard = shardOf({
    'look/look': fixture.before.sections['look/look'],
    'client/plan': { version: 1, features: [row, { kind: 'audio.scene' }] },
    'server/plan': { version: 1, features: [row, { kind: 'audio.scene' }] },
  })
  expect(deletedFieldsIn(shard)).toEqual(['ha7-delete-painterly-page'])
  expect(mendDeletedFields(shard)).toEqual(['ha7-delete-painterly-page'])
  expect(deletedFieldsIn(shard)).toEqual([])
  for (const name of ['client/plan', 'server/plan']) {
    expect(shard.sections.get(name)).toEqual({
      version: 1,
      features: [{ kind: 'audio.scene' }],
    })
  }
  expect(
    (shard.sections.get('look/look') as { look: { style: unknown } }).look
      .style,
  ).toEqual({
    lighting: {
      preset: 'painterly',
      params: { shade: [0.1, 0.16, 0.36], rim: [1.5, 1.28, 0.95] },
    },
  })
})
