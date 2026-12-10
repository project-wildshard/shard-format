// oxlint-disable typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-assertion, typescript/no-non-null-assertion, max-statements, eslint/max-lines, unicorn/consistent-function-scoping, unicorn/no-useless-undefined, unicorn/no-null, eslint/max-lines-per-function, eslint/id-length, eslint/capitalized-comments, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, eslint/max-params, oxc/no-map-spread -- a test: rows built inline and edited, points read back from the fixture, an absent field written as undefined, a brain or strike of null as the format writes it
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  BodyScheduleSchema,
  LimbPosesSchema,
  campBodyIds,
  campBodyRows,
  campMost,
  campPartErrors,
  campRosterOrder,
  campSizeRows,
  limbPoseErrors,
} from './camp-parts.ts'
import { CreaturesSchema } from './creatures.ts'
import { campBindingErrors } from './decision-camp.ts'
import {
  DecisionScriptsSchema,
  decisionScriptRules,
} from './decisionScripts.ts'
import { groupBrainRules } from './groupBrains.ts'
import { CampSchema, populationRules } from './population.ts'
import { SensesSchema, fieldCoverErrors } from './senses.ts'

import type { CampPartContext, CampParts, CampPoint } from './camp-parts.ts'
import type { DecisionScriptReferences } from './decisionScripts.ts'
import type { Camp, PopulationContext } from './population.ts'
import type { Senses } from './senses.ts'

const HERD: Camp = {
  id: 'meadow-deer',
  species: 'deer',
  count: { min: 3, max: 3 },
  area: { kind: 'disc', at: [0, 0], radius: 20 },
  group: 'herd',
  brain: 'deer-herd',
  strike: null,
  rank: 'elite',
  scale: [0.9, 1.1],
  points: [
    { at: [1, 0, 2], yaw: 0.5, variant: 'red', id: 'deer.1' },
    { at: [-4, 0, 3], scale: 1.2, seed: 9 },
    { at: [5, 1, -6] },
  ],
  shelter: {
    weather: [{ channel: 'rain', min: 0.5 }],
    tags: ['shelter'],
    reach: 40,
    models: { kinds: ['crown'], share: 0.5 },
    spread: 3,
  },
}

const CONTEXT: CampPartContext = {
  variants: new Map([['deer', ['red', 'grey']]]),
  groups: new Map([['deer-herd', 'grazer']]),
  spawns: new Set(['owl']),
  shelters: new Map([['crown', 0.8]]),
}

test('HA15: a camp takes a rank, a scale or scale range, fixed points and shelter models', (): void => {
  expect(safeParse(CampSchema, HERD).success).toBe(true)
  const parses = (extra: object): boolean =>
    safeParse(CampSchema, { ...HERD, ...extra }).success
  expect(parses({ rank: 'boss' })).toBe(false)
  expect(parses({ scale: 1.5 })).toBe(true)
  expect(parses({ scale: [1.2, 0.8] })).toBe(false)
  expect(parses({ scale: 20 })).toBe(false)
  expect(parses({ points: [] })).toBe(false)
  expect(
    parses({
      points: [
        { at: [0, 0, 0], id: 'a' },
        { at: [1, 0, 0], id: 'a' },
      ],
    }),
  ).toBe(false)
  expect(parses({ points: [{ at: [0, 0, 0], extra: 1 }] })).toBe(false)
  expect(
    parses({ shelter: { ...HERD.shelter, models: { kinds: ['tent'] } } }),
  ).toBe(false)
  expect(campPartErrors([HERD as CampParts], CONTEXT)).toEqual([])
})

test('HA15: points fix the count, stand in the area and name the species’ variants; body ids stay unique', (): void => {
  const errors = (camp: object, context: CampPartContext = CONTEXT): string[] =>
    campPartErrors([{ ...HERD, ...camp } as CampParts], context)
  expect(errors({ count: { min: 2, max: 3 } })).toEqual([
    'camp meadow-deer: a camp with points stands one body on each',
  ])
  expect(
    errors({ points: [...HERD.points!.slice(0, 2), { at: [30, 0, 0] }] }),
  ).toEqual(["camp meadow-deer: a point stands outside the camp's area"])
  expect(
    errors({
      area: { kind: 'ring', at: [0, 0], inner: 3, outer: 20 },
      points: [{ at: [1, 0, 0] }, { at: [10, 0, 0] }, { at: [0, 0, 12] }],
    }),
  ).toEqual(["camp meadow-deer: a point stands outside the camp's area"])
  expect(
    errors({
      points: [{ at: [0, 0, 0], variant: 'blue' }, ...HERD.points!.slice(1)],
    }),
  ).toEqual(['camp meadow-deer: deer has no variant blue'])
  expect(campBodyIds(HERD as CampParts)).toEqual([
    'deer.1',
    'meadow-deer.2',
    'meadow-deer.3',
  ])
  expect(
    errors({
      points: [{ at: [0, 0, 0], id: 'owl' }, ...HERD.points!.slice(1)],
    }),
  ).toEqual(['camp meadow-deer: body id owl is taken'])
  const { points: unused, ...unpointed } = HERD
  expect(unused).toHaveLength(3)
  const second = {
    ...unpointed,
    id: 'meadow',
    brain: null,
    count: { min: 1, max: 4 },
  } as CampParts
  const clash = {
    ...HERD,
    points: [{ at: [0, 0, 0], id: 'meadow.2' }, ...HERD.points!.slice(1)],
  } as CampParts
  expect(campPartErrors([second, clash], CONTEXT)).toEqual([
    'camp meadow-deer: body id meadow.2 is taken',
  ])
})

test('HA15: a camp joins a group controller with fixed points; the roster names its bodies', (): void => {
  const errors = (camp: object, context: CampPartContext = CONTEXT): string[] =>
    campPartErrors([{ ...HERD, ...camp } as CampParts], context)
  expect(errors({ group: 'pack' })).toEqual([
    "camp meadow-deer: its group pack is not its controller's kind grazer",
  ])
  expect(errors({ group: undefined })).toEqual([])
  const { points, ...drawn } = HERD
  expect(points).toHaveLength(3)
  expect(
    campPartErrors(
      [{ ...drawn, count: { min: 1, max: 3 } } as CampParts],
      CONTEXT,
    ),
  ).toEqual([
    'camp meadow-deer: a camp joins a group controller with fixed points',
  ])
  expect(campBodyRows([HERD as CampParts, drawn as CampParts])).toEqual([
    { id: 'deer.1', brain: 'deer-herd' },
    { id: 'meadow-deer.2', brain: 'deer-herd' },
    { id: 'meadow-deer.3', brain: 'deer-herd' },
  ])
  // The controller's exact roster: its authored members, then the camp bodies that name it
  const roster = (members: string[]): string[] =>
    groupBrainRules(
      [{ id: 'deer-herd', members }],
      [{ id: 'owl', brain: null }, ...campBodyRows([HERD as CampParts])],
    )
  expect(roster(['deer.1', 'meadow-deer.2', 'meadow-deer.3'])).toEqual([])
  expect(roster(['deer.1'])).toEqual(['exact ordered group roster'])
  const base: PopulationContext = {
    species: new Map([['deer', { variants: ['red'], flies: false }]]),
    strikes: new Set(),
    brains: new Set(),
    tags: undefined,
    quests: new Map(),
    movers: new Set(),
    volumes: undefined,
    flags: new Set(),
    channels: new Map([['rain', [0, 1]]]),
    days: false,
    water: false,
    spawns: new Set(),
  }
  const { shelter, points: fixed, ...camp } = HERD
  expect([shelter, fixed]).toHaveLength(2)
  expect(populationRules({ camps: [camp], spawns: [] }, base)).toEqual([
    'camp meadow-deer: brain deer-herd is not declared',
  ])
  expect(
    populationRules(
      { camps: [camp], spawns: [] },
      { ...base, groups: new Set(['deer-herd']) },
    ),
  ).toEqual([])
})

test('Codex HA15 r1: points stand in a disc or ring, inside the slots the camps before leave; sizes count', (): void => {
  const errors = (camp: object, context: CampPartContext = CONTEXT): string[] =>
    campPartErrors([{ ...HERD, ...camp } as CampParts], context)
  const { points: dropped, ...unpointedHerd } = HERD
  expect(dropped).toHaveLength(3)
  expect(errors({ area: { kind: 'volume', volume: 'glade' } })).toEqual([
    'camp meadow-deer: a camp with points has a disc or ring area',
  ])
  const first = {
    ...unpointedHerd,
    id: 'first',
    brain: null,
    count: { min: 1, max: 2 },
  } as CampParts
  expect(
    campPartErrors([first, HERD as CampParts], { ...CONTEXT, slots: 4 }),
  ).toEqual([
    'camp meadow-deer: its points fit the slots the camps before it leave',
  ])
  expect(
    campPartErrors([first, HERD as CampParts], { ...CONTEXT, slots: 5 }),
  ).toEqual([])
  // a counted spawn row's copy is taken; a camp without points keeps the old rule
  expect(
    errors(
      { points: [{ at: [0, 0, 0], id: 'old.2' }, ...HERD.points!.slice(1)] },
      {
        ...CONTEXT,
        spawns: new Set(['old', 'old.2']),
      },
    ),
  ).toEqual(['camp meadow-deer: body id old.2 is taken'])
  expect(
    campPartErrors([{ ...first, id: 'herd' }], {
      ...CONTEXT,
      spawns: new Set(['herd.2']),
    }),
  ).toEqual([])
  expect(campSizeRows([HERD as CampParts])).toEqual([
    { id: 'meadow-deer', species: 'deer', scale: 1.2, rank: 'elite' },
  ])
})

test('HA15: shelter models need a library row that shelters so', (): void => {
  const errors = (shelters: CampPartContext['shelters']): string[] =>
    campPartErrors([HERD as CampParts], { ...CONTEXT, shelters })
  expect(errors(new Map([['crown', 0.4]]))).toEqual([
    'camp meadow-deer: no models/library row shelters as crown',
  ])
  expect(errors(new Map([['roof', 1]]))).toHaveLength(1)
  expect(errors(undefined)).toEqual([])
})

test('HA15: limb pose rows name declared species, each species once', (): void => {
  expect(
    limbPoseErrors(
      [{ id: 'legs', species: ['deer', 'elk'] }],
      new Set(['deer']),
    ),
  ).toEqual(['limb pose legs: species elk is not declared'])
  const row = {
    id: 'legs',
    species: ['deer'],
    limit: 8,
    near: 40,
    head: 'head',
    collision: {},
    blend: {},
    clips: {},
  }
  // A malformed bake fails; the duplicate checks run on the list
  expect(safeParse(LimbPosesSchema, [row]).success).toBe(false)
  expect(safeParse(LimbPosesSchema, []).success).toBe(false)
})

test('Codex HA15 r1: a limb pose row reads its collision bake and holds every clip its blend names', (): void => {
  const matrix = Array.from({ length: 16 }, (): number => 0)
  const frame = (tick: number, phase: number): object => ({
    tick,
    phase,
    transforms: [matrix, matrix, matrix, matrix],
  })
  const clip = {
    name: 'walk',
    duration: 1 / 60,
    frames: [frame(0, 0), frame(1, 1)],
  }
  const collision = {
    version: 1,
    hz: 60,
    joints: [
      { parent: -1, position: [0, 0, 0] },
      { parent: 0, position: [0, 1, 0] },
      { parent: 1, position: [0, 1, 0] },
      { parent: 2, position: [0, 1, 0] },
    ],
    rest: {
      at: {},
      rootPos: { x: 0, y: 0, z: 0 },
      H: 1,
      walkStride: 1,
      chargeStride: 1,
    },
    volumes: {
      head: [0, 1, 0],
      body: { at: [0, 1, 0], pitch: 0, halfLength: 0.5 },
      fore: { at: [0, 1, 0], halfLength: 0.5 },
      ribs: [0, 1, 0],
    },
    clips: [clip],
  }
  const baked = { channels: [], x: [0, 1, 1, 0], values: [] }
  const names = ['idle', 'walk', 'run', 'death', 'hit', 'bite']
  const clips = {
    version: 1,
    clips: Object.fromEntries(names.map((name: string) => [name, baked])),
  }
  const window = [0, 1]
  const blend = {
    clips: {
      idle: 'idle',
      walk: 'walk',
      run: 'run',
      death: 'death',
      hit: 'hit',
    },
    memory: { walk: 'w', run: 'r', phase: 'p', action: 'a', held: 'h' },
    walk: window,
    run: window,
    response: [1, 1],
    hold: window,
    defaultAttack: 'bite',
    attacks: [],
    brace: 0,
    look: {
      yaw: 1,
      up: 0,
      down: 0,
      fallbackHeight: 1,
      runFade: 0,
      neckYaw: 0,
      headYaw: 0,
      headPitch: 0,
    },
  }
  const row = {
    id: 'legs',
    species: ['deer'],
    limit: 8,
    near: 40,
    head: 'head',
    collision,
    blend,
    clips,
  }
  const parses = (edit: object): boolean =>
    safeParse(LimbPosesSchema, [{ ...row, ...edit }]).success
  expect(parses({})).toBe(true)
  expect(
    parses({ collision: { ...collision, clips: [{ ...clip, frames: [] }] } }),
  ).toBe(false)
  expect(parses({ clips: { version: 1, clips: {} } })).toBe(false)
  expect(parses({ blend: { ...blend, defaultAttack: 'kick' } })).toBe(false)
})

const module = `blobs/wasm/${'b'.repeat(64)}.wasm`
const ROW = {
  abi: '2.0',
  binding: { camp: 'meadow-deer' },
  commands: [],
  id: 'elite.brain',
  module,
  on: ['start'],
  onFail: 'hold',
  pages: 1,
  params: {},
  reads: [],
  side: 'sim',
  source: 'behaviour/elite.as',
  state: [],
  stateVersion: 1,
}

test('HA15: a decision row binds to a camp, one run per body, actor-scoped state, declared camps only', (): void => {
  expect(safeParse(DecisionScriptsSchema, [ROW]).success).toBe(true)
  const slot = { name: 'seen', type: 'bool', default: false }
  expect(
    safeParse(DecisionScriptsSchema, [
      { ...ROW, state: [{ ...slot, scope: 'actor' }] },
    ]).success,
  ).toBe(true)
  expect(
    safeParse(DecisionScriptsSchema, [
      { ...ROW, state: [{ ...slot, scope: 'binding' }] },
    ]).success,
  ).toBe(false)
  const parsed = safeParse(DecisionScriptsSchema, [ROW])
  if (!parsed.success) {
    throw new Error('Missing row')
  }
  const references: DecisionScriptReferences = {
    bindings: { encounters: new Set(), quests: new Set(), zones: new Set() },
    ids: {},
    migrations: [],
    modules: new Map([[module, { abi: 2, pages: 1 }]]),
  }
  expect(decisionScriptRules(parsed.output, references)).toEqual([
    'script binding resolves in its platform section',
  ])
  expect(
    decisionScriptRules(parsed.output, {
      ...references,
      bindings: { ...references.bindings, camps: new Set(['meadow-deer']) },
    }),
  ).toEqual([])
  const scripts = (...rows: object[]): ReadonlyMap<string, unknown> =>
    new Map([['sim/scripts', rows]])
  const ELITE = { ...HERD, brain: null } as CampParts
  const bindings = (
    camps: readonly CampParts[],
    sections: ReadonlyMap<string, unknown>,
    slots?: number,
    encounters?: ReadonlySet<string>,
  ): string[] => campBindingErrors(camps, sections, slots, encounters)
  expect(bindings([ELITE], scripts(ROW))).toEqual([])
  expect(bindings([], scripts(ROW))).toEqual([
    'a decision row bound to a camp names a declared camp',
  ])
  // Codex r1: one controller per body, counted at the bodies the slots let stand, over every decision row source
  expect(bindings([HERD as CampParts], scripts(ROW))).toEqual([
    'a camp bound by a decision row has no brain of its own',
  ])
  expect(bindings([ELITE], scripts(ROW, ROW))).toEqual([
    'one decision row binds a camp',
  ])
  const { points: none, ...drawn } = HERD
  expect(none).toHaveLength(3)
  const big = [
    { ...drawn, brain: null, count: { min: 0, max: 64 } },
  ] as CampParts[]
  expect(bindings(big, scripts(ROW, { binding: { shard: true } }))).toEqual([
    'at most 64 logical decision bindings, a camp’s bodies each',
  ])
  expect(bindings(big, scripts(ROW, { binding: { shard: true } }), 8)).toEqual(
    [],
  )
  expect(
    bindings(
      big,
      new Map<string, unknown>([
        ['sim/scripts', [ROW]],
        ['actors/spawn-scripts', [{ script: { binding: { shard: true } } }]],
      ]),
    ),
  ).toEqual(['at most 64 logical decision bindings, a camp’s bodies each'])
  expect(
    bindings(
      big,
      new Map<string, unknown>([
        ['sim/scripts', [ROW]],
        ['actors/return-scripts', [{ abi: 2, binding: { shard: true } }]],
      ]),
    ),
  ).toEqual([])
})

test('Codex HA15 r2: a camp-bound body has one controller; counts and ids follow the slots earlier camps leave', (): void => {
  const ELITE = { ...HERD, brain: null } as CampParts
  const sections = (...rows: object[]): ReadonlyMap<string, unknown> =>
    new Map([['sim/scripts', rows]])
  const group = {
    binding: { spawnGroup: 'pack' },
    actors: { lead: 'deer.1' },
  }
  expect(campBindingErrors([ELITE], sections(ROW, group), undefined)).toEqual([
    'a camp-bound body has no other controller',
  ])
  expect(
    campBindingErrors([ELITE], sections(ROW), undefined, new Set(['deer.1'])),
  ).toEqual(['a camp-bound body has no other controller'])
  // Three slots, an earlier camp fixed at two: a later camp drawing 1..2 stands one at most
  const { points: none, ...drawn } = HERD
  expect(none).toHaveLength(3)
  const fixed = {
    ...HERD,
    id: 'first',
    count: { min: 2, max: 2 },
    points: HERD.points!.slice(1),
  } as CampParts
  const later = {
    ...drawn,
    id: 'later',
    brain: null,
    count: { min: 1, max: 2 },
  } as CampParts
  const withWhen = { ...fixed, when: { time: 'night' } } as CampParts
  expect(campMost([fixed, later], 3)).toEqual(
    new Map([
      ['first', 2],
      ['later', 1],
    ]),
  )
  expect(campMost([withWhen, later], 3).get('later')).toBe(2)
  expect(campMost([fixed, later], undefined).get('later')).toBe(2)
  // The fixed-id check reserves only the ids a drawn camp can stand
  const clash = {
    ...HERD,
    id: 'third',
    count: { min: 3, max: 3 },
    points: [{ at: [0, 0, 0], id: 'later.2' }, ...HERD.points!.slice(1)],
  } as CampParts
  expect(
    campPartErrors([fixed, later, clash], { ...CONTEXT, slots: 8 }),
  ).toEqual(['camp third: body id later.2 is taken'])
  expect(campPartErrors([fixed, later], { ...CONTEXT, slots: 3 })).toEqual([])
  expect(
    campPartErrors([fixed, { ...later, count: { min: 0, max: 2 } }, clash], {
      ...CONTEXT,
      slots: 3,
      spawns: new Set(),
    }).filter((error: string): boolean => error.includes('taken')),
  ).toEqual([])
})

test('Codex HA15 r2: the height check reads only camps that set a rank or scale, at the scales they stand', (): void => {
  const { points: none, rank, scale, ...plain } = HERD
  expect([none, rank, scale]).toHaveLength(3)
  expect(campSizeRows([plain as CampParts])).toEqual([])
  expect(
    campSizeRows([
      {
        ...HERD,
        scale: 2,
        points: HERD.points!.map((point: Readonly<CampPoint>): CampPoint => ({
          ...point,
          scale: 1,
        })),
      } as CampParts,
    ]),
  ).toEqual([{ id: 'meadow-deer', species: 'deer', scale: 1, rank: 'elite' }])
})

test('Codex HA15 r2: a shelter on library models alone writes tags: []', (): void => {
  const shelter = (edit: object): boolean =>
    safeParse(CampSchema, { ...HERD, shelter: { ...HERD.shelter, ...edit } })
      .success
  expect(shelter({ tags: [] })).toBe(true)
  const { models, ...tagged } = HERD.shelter!
  expect(models).toBeDefined()
  expect(
    safeParse(CampSchema, { ...HERD, shelter: { ...tagged, tags: [] } })
      .success,
  ).toBe(false)
  expect(safeParse(CampSchema, { ...HERD, shelter: tagged }).success).toBe(true)
})

test('HA20: a field cover reads a declared world field’s channel; it may then name no tags', (): void => {
  const cover = {
    id: 'grass',
    kind: 'field',
    tags: [],
    notice: 4,
    crouch: true,
    still: false,
  }
  const senses = (row: object): boolean =>
    safeParse(SensesSchema, { version: 1, cover: [row] }).success
  expect(senses(cover)).toBe(false)
  const field = {
    ...cover,
    worldField: { id: 'grass-density', channel: 0, min: 0.5 },
  }
  expect(senses(field)).toBe(true)
  expect(senses({ ...field, kind: 'volume' })).toBe(false)
  expect(
    senses({ ...field, worldField: { id: 'g', channel: 4, min: 0.5 } }),
  ).toBe(false)
  const doc = { version: 1, cover: [field] } as Senses
  expect(fieldCoverErrors(doc, [{ id: 'grass-density', channels: 1 }])).toEqual(
    [],
  )
  expect(fieldCoverErrors(doc, [])).toEqual([
    'cover grass: world field grass-density channel 0 is not declared in look.fields',
  ])
})

test('Codex HA15 r3: an empty when stands always; spawn-script slots are their own; a camp row costs its section nothing', (): void => {
  const { points: none, ...drawn } = HERD
  expect(none).toHaveLength(3)
  const fixed = {
    ...HERD,
    id: 'first',
    count: { min: 2, max: 2 },
    points: HERD.points!.slice(1),
    when: {},
  } as CampParts
  const later = {
    ...drawn,
    id: 'later',
    brain: null,
    count: { min: 1, max: 2 },
  } as CampParts
  expect(campMost([fixed, later], 3).get('later')).toBe(1)
  expect(
    campMost(
      [{ ...fixed, when: { flags: { all: [] } } } as CampParts, later],
      3,
    ).get('later'),
  ).toBe(1)
  expect(
    campMost(
      [{ ...fixed, when: { time: 'night' } } as CampParts, later],
      3,
    ).get('later'),
  ).toBe(2)
  const ELITE = { ...HERD, brain: null } as CampParts
  const director = {
    binding: { spawnGroup: 'wave' },
    actors: { lead: 'deer.1' },
  }
  expect(
    campBindingErrors(
      [ELITE],
      new Map<string, unknown>([
        ['sim/scripts', [ROW]],
        ['actors/spawn-scripts', [{ script: director }]],
      ]),
      undefined,
    ),
  ).toEqual([])
  const group = (index: number): object => ({
    ...ROW,
    id: `group.${String(index)}`,
    binding: { spawnGroup: `wave${String(index)}` },
    actors: Object.fromEntries(
      Array.from({ length: 8 }, (_unused: unknown, slot: number) => [
        `a${String(slot)}`,
        `w${String(index)}.${String(slot)}`,
      ]),
    ),
    state: [],
  })
  const rows = [
    ...Array.from({ length: 8 }, (_unused: unknown, index: number) =>
      group(index),
    ),
    ROW,
  ]
  expect(safeParse(DecisionScriptsSchema, rows).success).toBe(true)
  expect(
    safeParse(DecisionScriptsSchema, [...rows.slice(0, 8), group(8)]).success,
  ).toBe(false)
})

test('HA15: the body scheduler names its every-frame states once each, and a scripted flag', (): void => {
  const ok = (value: unknown): boolean =>
    safeParse(BodyScheduleSchema, value).success
  expect(ok({ states: ['stalk', 'charge'], scripted: true })).toBe(true)
  expect(ok({ states: [] })).toBe(true)
  expect(ok({ states: ['stalk', 'stalk'] })).toBe(false)
  expect(ok({ states: [''] })).toBe(false)
  expect(ok({ states: ['x'.repeat(129)] })).toBe(false)
  expect(
    ok({ states: Array.from({ length: 33 }, (_, i) => `s${String(i)}`) }),
  ).toBe(false)
  expect(ok({ states: [], scripted: 'yes' })).toBe(false)
  expect(ok({ states: [], every: 2 })).toBe(false)
  expect(ok({ scripted: true })).toBe(false)
  // It rides actors/creatures beside the camps, and is optional there
  const creatures = { brains: [], spawns: [] }
  expect(safeParse(CreaturesSchema, creatures).success).toBe(true)
  const scheduled = safeParse(CreaturesSchema, {
    ...creatures,
    schedule: { states: ['sidestep'], scripted: true },
  })
  expect(scheduled.success).toBe(true)
  expect(scheduled.output).toMatchObject({
    schedule: { states: ['sidestep'], scripted: true },
  })
})

test('HOST-AUDIT Wave 2: a camp stands after the spawn row it names, else before every row', (): void => {
  const rows = [{ id: 'captain' }, { id: 'owl' }]
  const bodies = (camp: string): { id: string }[] => [
    { id: `${camp}.1` },
    { id: `${camp}.2` },
  ]
  expect(
    campRosterOrder(
      rows,
      [{ id: 'herd' }, { id: 'crabs', standsAfter: 'captain' }],
      bodies,
    ).map((row: { id: string }): string => row.id),
  ).toEqual(['herd.1', 'herd.2', 'captain', 'crabs.1', 'crabs.2', 'owl'])
  expect(
    campRosterOrder(rows, [{ id: 'herd' }], bodies).map(
      (row: { id: string }): string => row.id,
    ),
    'no standsAfter: the order since 0.100',
  ).toEqual(['herd.1', 'herd.2', 'captain', 'owl'])
  const { points, shelter, ...camp } = HERD
  expect([points, shelter]).toHaveLength(2)
  const base = {
    species: new Map([['deer', { variants: ['red'], flies: false }]]),
    strikes: new Set<string>(),
    brains: new Set<string>(),
    groups: new Set(['deer-herd']),
    tags: undefined,
    quests: new Map<string, number>(),
    movers: new Set<string>(),
    volumes: undefined,
    flags: new Set<string>(),
    channels: new Map<string, readonly [number, number]>([['rain', [0, 1]]]),
    days: false,
    water: false,
    spawns: new Set<string>(),
  } as PopulationContext
  const spawns = [{ id: 'captain' }] as never
  expect(
    populationRules(
      { camps: [{ ...camp, standsAfter: 'captain' }], spawns },
      base,
    ),
  ).toEqual([])
  expect(
    populationRules(
      { camps: [{ ...camp, standsAfter: 'king' }], spawns },
      base,
    ),
  ).toEqual(['camp meadow-deer: standsAfter names no spawn row (king)'])
})

test('HOST-AUDIT Wave 2: a camp draws from the shared ai stream or its own', (): void => {
  const { points, shelter, ...camp } = HERD
  expect([points, shelter]).toHaveLength(2)
  const absent = safeParse(CampSchema, camp)
  expect(absent.success, 'absent: shared').toBe(true)
  expect(absent.output, 'no default is written').not.toHaveProperty('stream')
  const shared = safeParse(CampSchema, { ...camp, stream: 'shared' })
  expect(shared.success).toBe(true)
  expect(shared.output).toMatchObject({ stream: 'shared' })
  const own = safeParse(CampSchema, { ...camp, stream: 'own' })
  expect(own.success).toBe(true)
  expect(own.output).toMatchObject({ stream: 'own' })
  expect(safeParse(CampSchema, { ...camp, stream: 'ai' }).success).toBe(false)
})
