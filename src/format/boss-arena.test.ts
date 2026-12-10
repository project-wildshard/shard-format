// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion, typescript/non-nullable-type-assertion-style, eslint/max-lines, eslint/max-lines-per-function, import/max-dependencies, unicorn/no-null -- a test: fixtures and copies, read as one table per row; a null panel is the schema's own
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  boundOf,
  wholeProductRespawnRules,
  wholeProductScriptRules,
} from './boss-arena-rules.ts'
import { encounterFightRules } from './boss-arena.ts'
import { DecisionScriptsSchema } from './decisionScripts.ts'
import { deprecationsUsed } from './deprecations.ts'
import { EncountersSchema, encounterRules } from './encounters.ts'
import { arenaReset } from './format-migration-boss.ts'
import { derivePrimitives } from './primitives.ts'
import { SCRIPT_EVENTS, SCRIPT_READS } from './script-abi-ids.ts'

import type { EncounterFightContext } from './boss-arena.ts'
import type { MigratingShard } from './format-migrations.ts'

type Json = Record<string, unknown>

const fixture = JSON.parse(
  readFileSync(
    new URL('../../corpus/format-steps/ha18-arena-reset.json', import.meta.url),
    'utf8',
  ),
) as { before: { index: Json; sections: Json }; after: { sections: Json } }

const BASE: Json = {
  id: 'warden',
  entity: 'warden-body',
  kind: 'boss',
  panel: null,
  name: 'Warden',
  title: 'The Warden',
  retry: 'Try again',
  arena: { at: [0, 0, 0], radius: 30 },
  intro: 2,
  introShort: 1,
  respawn: { at: [0, 0, 0], yaw: 0 },
  phases: [
    {
      at: 1,
      name: 'one',
      caption: 'It wakes',
      speed: 3,
      stopDistance: 2,
      turnRate: 4,
    },
    {
      at: 0.5,
      name: 'two',
      caption: 'It burns',
      speed: 4,
      stopDistance: 2,
      turnRate: 4,
    },
  ],
}
const PHASES: Json[] = [
  (BASE['phases'] as Json[])[0] as Json,
  {
    ...((BASE['phases'] as Json[])[1] as Json),
    moves: ['slam'],
    hazards: ['fire'],
  },
]

const FIGHT: Json = {
  ...BASE,
  arena: {
    at: [0, 2, 0],
    radius: 30,
    kind: 'route',
    route: { points: ['gate', 'ridge', 'gate'], speed: 6 },
    reset: 'drawn',
    leash: 60,
  },
  phases: PHASES,
  resume: { mode: 'keep', keep: 300 },
  persist: ['wounds', 'place'],
  grace: 2,
  windup: 0.6,
  hazards: [
    {
      id: 'fire',
      shape: 'ring',
      at: [0, 0, 0],
      radius: 20,
      inner: 15,
      strike: 'burn',
      every: 3,
    },
    {
      id: 'pool',
      shape: 'volume',
      tags: ['pit'],
      strike: 'burn',
      every: 1,
      lasts: 30,
    },
  ],
  modifiers: {
    rows: [
      { id: 'thick-hide', label: 'Thick Hide', hp: 1.33 },
      { id: 'mean', label: 'Mean', damage: 1.25, windup: 1.2 },
    ],
    pick: 1,
    key: 'daily',
  },
}

const CONTEXT: EncounterFightContext = {
  strikes: new Set(['burn', 'slam']),
  movers: new Set(['ferry']),
  pages: new Map([
    ['hold', 'interior'],
    ['meadow', 'ground'],
  ]),
  tags: new Set(['pit']),
  points: new Set(['gate', 'ridge']),
  volumeTags: new Set(['pit']),
  windup: 0.45,
  bound: new Map([['warden', new Set(['warden-body'])]]),
}

function parses(row: Json): boolean {
  return safeParse(EncountersSchema, [row]).success
}

function shardOf(sections: Json, index: Json = {}): MigratingShard {
  return {
    index: structuredClone(index),
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

test('HA18: an encounter takes arena kinds, resume, persist, grace, windup, hazards, phase moves and modifiers', (): void => {
  expect(parses(BASE)).toBe(true)
  expect(parses(FIGHT)).toBe(true)
  const arenas: Json[] = [
    {
      at: [0, 0, 0],
      radius: 20,
      kind: 'interior',
      page: 'hold',
      reset: 'left',
    },
    { at: [0, 0, 0], radius: 20, kind: 'mover', mover: 'ferry' },
    { at: [0, 0, 0], radius: 20, kind: 'volume', tags: ['pit'] },
  ]
  for (const arena of arenas) {
    expect(parses({ ...BASE, arena })).toBe(true)
  }
  expect(encounterFightRules([FIGHT as never], CONTEXT)).toEqual([])
})

test('HA18: an arena carries only its kind’s field; resume, hazards and modifiers hold together', (): void => {
  const refused: Json[] = [
    { ...BASE, arena: { at: [0, 0, 0], radius: 20, kind: 'interior' } },
    {
      ...BASE,
      arena: {
        at: [0, 0, 0],
        radius: 20,
        kind: 'mover',
        mover: 'ferry',
        page: 'hold',
      },
    },
    { ...BASE, arena: { at: [0, 0, 0], radius: 20, page: 'hold' } },
    {
      ...BASE,
      arena: {
        at: [0, 0, 0],
        radius: 20,
        kind: 'route',
        route: { points: ['gate'], speed: 6 },
      },
    },
    {
      ...BASE,
      arena: {
        at: [0, 0, 0],
        radius: 20,
        kind: 'mover',
        mover: 'ferry',
        tags: ['pit'],
      },
    },
    // A leash only when drawn, and never inside the arena
    { ...BASE, arena: { at: [0, 0, 0], radius: 20, reset: 'left', leash: 40 } },
    {
      ...BASE,
      arena: { at: [0, 0, 0], radius: 20, reset: 'drawn', leash: 10 },
    },
    { ...BASE, resume: { mode: 'keep' } },
    { ...BASE, resume: { mode: 'full', keep: 30 } },
    { ...BASE, persist: ['wounds', 'wounds'] },
    {
      ...FIGHT,
      hazards: [
        { id: 'fire', shape: 'ring', radius: 20, strike: 'burn', every: 3 },
      ],
    },
    {
      ...FIGHT,
      hazards: [
        {
          id: 'fire',
          shape: 'ring',
          radius: 10,
          inner: 15,
          strike: 'burn',
          every: 3,
        },
      ],
    },
    {
      ...FIGHT,
      hazards: [
        {
          id: 'fire',
          shape: 'disc',
          radius: 10,
          tags: ['pit'],
          strike: 'burn',
          every: 3,
        },
      ],
    },
    { ...BASE, phases: PHASES },
    {
      ...BASE,
      modifiers: {
        rows: [{ id: 'x', label: 'X', hp: 2 }],
        pick: 2,
        key: 'run',
      },
    },
    {
      ...BASE,
      modifiers: { rows: [{ id: 'x', label: 'X' }], pick: 1, key: 'run' },
    },
    // Codex HA18 r1: a reset that disagrees with the old bounds
    {
      ...BASE,
      arena: { at: [0, 0, 0], radius: 20, bounds: 'room', reset: 'drawn' },
    },
    // HD40: a modifier never shortens a wind-up
    {
      ...BASE,
      modifiers: {
        rows: [{ id: 'x', label: 'X', windup: 0.5 }],
        pick: 1,
        key: 'run',
      },
    },
  ]
  for (const row of refused) {
    expect(parses(row)).toBe(false)
  }
})

test('HA18: the fight names declared strikes, movers, tags and interior pages; its floor meets the population’s', (): void => {
  const stray = {
    ...FIGHT,
    arena: { at: [0, 0, 0], radius: 20, kind: 'interior', page: 'meadow' },
    windup: 0.3,
    hazards: [
      {
        id: 'fire',
        shape: 'volume',
        tags: ['lake'],
        strike: 'freeze',
        every: 3,
      },
    ],
  }
  expect(encounterFightRules([stray as never], CONTEXT)).toEqual([
    'encounter warden hazard strike freeze',
    'encounter warden hazard tag lake',
    'encounter warden arena page meadow is a declared interior or cave page',
    'encounter warden hazard fire: no world/tags volume carries its tags',
    "encounter warden windup at or above the population's least wind-up (HD40)",
  ])
  // Codex HA18 r1: a route's points are declared, an arena's tags are carried by a volume
  const lost = {
    ...FIGHT,
    arena: {
      ...(FIGHT['arena'] as Json),
      route: { points: ['gate', 'cliff'], speed: 6 },
    },
  }
  expect(encounterFightRules([lost as never], CONTEXT)).toEqual([
    'encounter warden route point cliff',
  ])
  const loose = { ...BASE, arena: { at: [0, 0, 0], radius: 20, tags: ['pit'] } }
  expect(
    encounterFightRules([loose as never], {
      ...CONTEXT,
      volumeTags: new Set(),
    }),
  ).toEqual(['encounter warden arena: no world/tags volume carries its tags'])
  const mover = {
    ...BASE,
    arena: { at: [0, 0, 0], radius: 20, kind: 'mover', mover: 'raft' },
  }
  expect(encounterFightRules([mover as never], CONTEXT)).toEqual([
    'encounter warden arena mover raft',
  ])
  // A worker with no sections checks no tags or pages
  expect(
    encounterFightRules([stray as never], {
      ...CONTEXT,
      pages: undefined,
      tags: undefined,
      points: undefined,
      volumeTags: undefined,
    }),
  ).toEqual([
    'encounter warden hazard strike freeze',
    "encounter warden windup at or above the population's least wind-up (HD40)",
  ])
  expect(encounterRules([FIGHT as never], ['warden-body'], [])).toEqual([])
})

test('HA18: bounds becomes reset beside it; twice is once; the arena primitive still switches on', (): void => {
  const shard = shardOf(fixture.before.sections, fixture.before.index)
  expect(arenaReset.repairs?.(shard)).toBe(true)
  arenaReset.apply(shard)
  expect(shard.sections.get('combat/encounters')).toEqual(
    fixture.after.sections['combat/encounters'],
  )
  expect(arenaReset.repairs?.(shard)).toBe(false)
  const broken = structuredClone(fixture.before.sections)
  ;((broken['combat/encounters'] as Json)['encounters'] as Json[]).push({
    id: 'bad',
  })
  expect(arenaReset.repairs?.(shardOf(broken))).toBe(false)
  const reset = {
    encounters: [
      { ...BASE, arena: { at: [0, 0, 0], radius: 20, reset: 'left' } },
    ],
  }
  expect(
    derivePrimitives(new Map([['combat/encounters', reset]])).map(
      (row: Readonly<{ name: string }>): string => row.name,
    ),
  ).toContain('boss.arena')
})

/** The deprecation ids a file of these sections and index uses. */
function used(sections: Json, index: Json = {}): string[] {
  return deprecationsUsed({
    index,
    sections: new Map(Object.entries(sections)),
  }).map((row: Readonly<{ id: string }>): string => row.id)
}

test('HA18 deprecations: bounds is mended; the one-zone boss hosts and kinds are named', (): void => {
  const encounters = {
    encounters: [
      { ...BASE, arena: { at: [0, 0, 0], radius: 20, bounds: 'room' } },
    ],
  }
  expect(used({ 'combat/encounters': encounters })).toContain(
    'encounters.arena-bounds',
  )
  expect(used({ 'combat/encounters': { encounters: [FIGHT] } })).not.toContain(
    'encounters.arena-bounds',
  )
  expect(
    used({
      'server/boss': { version: 1, hosts: [{ host: 'boss.open-arena' }] },
    }),
  ).toEqual(['boss.arena-hosts'])
  expect(
    used({ 'server/boss': { version: 1, hosts: [{ host: 'boss.ground' }] } }),
  ).toEqual(['boss.ground'])
  expect(
    used({ 'server/boss': { version: 1, hosts: [{ host: 'boss.other' }] } }),
  ).toEqual([])
  expect(
    used({
      'client/plan': {
        features: [{ kind: 'timed.encounters' }, { kind: 'elite.entry' }],
      },
    }),
  ).toEqual(['boss.timed', 'boss.elite-entries'])
  expect(used({}, { files: [{ name: 'combat/roaming.json' }] })).toEqual([
    'boss.ground',
  ])
})

test('HA20 and HA18 ids: senses events and world reads, subscribed and read by a decision row', (): void => {
  expect([
    SCRIPT_EVENTS['senses.noticed'],
    SCRIPT_EVENTS['senses.seen'],
    SCRIPT_EVENTS['senses.lost'],
  ]).toEqual([21, 22, 23])
  expect([
    SCRIPT_READS.worldLight,
    SCRIPT_READS.waterLevel,
    SCRIPT_READS.weatherShare,
    SCRIPT_READS.night,
  ]).toEqual([27, 28, 29, 30])
  const row = {
    id: 'hunt-watch',
    abi: '2.0',
    side: 'sim',
    module: `blobs/wasm/${'a'.repeat(64)}.wasm`,
    source: 'behaviour/watch.as',
    binding: { quest: 'hunt' },
    onFail: 'hold',
    on: ['senses.noticed', 'senses.seen', 'senses.lost'],
    reads: ['worldLight', 'waterLevel', 'weatherShare', 'night'],
    commands: ['flag'],
    stateVersion: 1,
    state: [],
    params: {},
  }
  expect(safeParse(DecisionScriptsSchema, [row]).success).toBe(true)
})

const SCRIPTED = { ...FIGHT, scripted: true }
const UNBOUND = [
  'encounter warden is scripted: a sim/scripts decision row binds it and names its actor',
]
const OWNERLESS = new Map([['warden', new Set<string>()]])

/** A raw `sim/scripts` row: its binding and its actors. */
function scriptRow(binding: Json, actors: Json): Json {
  return { binding, actors }
}

test('HA18 follow-up: a scripted fight waits for its own decision row, and is never resident', (): void => {
  expect(parses(SCRIPTED)).toBe(true)
  expect(encounterFightRules([SCRIPTED] as never, CONTEXT)).toEqual([])
  expect(
    encounterFightRules([SCRIPTED] as never, { ...CONTEXT, bound: new Map() }),
  ).toEqual(UNBOUND)
  // Codex r1: the bound row must own the encounter's body
  expect(
    encounterFightRules([SCRIPTED] as never, { ...CONTEXT, bound: OWNERLESS }),
  ).toEqual(UNBOUND)
  // A worker, or a project before its scripts compile, cannot see the rows
  const { bound: _bound, ...unseen } = CONTEXT
  expect(encounterFightRules([SCRIPTED] as never, unseen as never)).toEqual([])
})

test('HA18 follow-up: only a fight that is scripted needs a bound row, and it is never resident', (): void => {
  expect(parses({ ...SCRIPTED, start: 'resident' })).toBe(false)
  expect(parses({ ...SCRIPTED, start: 'spawned' })).toBe(true)
  expect(parses({ ...FIGHT, scripted: false })).toBe(false)
  expect(
    encounterFightRules([FIGHT] as never, { ...CONTEXT, bound: new Map() }),
  ).toEqual([])
})

test('HA18 flags: a fight names the flag that wakes it and the flag its win raises', (): void => {
  const wakes = { ...FIGHT, start: 'spawned', flags: { wake: 'used:altar' } }
  expect(parses(wakes)).toBe(true)
  expect(parses({ ...FIGHT, flags: { won: 'dead:warden' } })).toBe(true)
  expect(
    parses({ ...SCRIPTED, flags: { wake: 'used:altar', won: 'dead:warden' } }),
  ).toBe(true)
  // At least one flag, never one flag for both, no other key
  expect(parses({ ...FIGHT, flags: {} })).toBe(false)
  expect(parses({ ...FIGHT, flags: { wake: 'same', won: 'same' } })).toBe(false)
  expect(parses({ ...FIGHT, flags: { wake: '' } })).toBe(false)
  expect(parses({ ...FIGHT, flags: { lost: 'dead:player' } })).toBe(false)
  expect(encounterFightRules([wakes] as never, CONTEXT)).toEqual([])
})

test('Codex HA18 flags r1: one encounter writes a won flag', (): void => {
  const won = { ...FIGHT, flags: { won: 'dead:warden' } }
  const other = { ...won, id: 'other', entity: 'other-body' }
  expect(safeParse(EncountersSchema, [won, other]).success).toBe(false)
  expect(
    safeParse(EncountersSchema, [
      won,
      { ...other, flags: { won: 'dead:other' } },
    ]).success,
  ).toBe(true)
})

test('HA18 follow-up: the bound actors are read from the sim/scripts rows in hand', (): void => {
  expect(boundOf(new Map())).toBeUndefined()
  const rows = [
    scriptRow({ encounter: 'warden' }, { body: 'warden-body' }),
    scriptRow({ encounter: 'warden' }, { body: 'warden-body', extra: 'add-1' }),
    scriptRow({ encounter: 'split' }, { body: 'split-body' }),
    scriptRow({ encounter: 'split' }, {}),
    scriptRow({ encounter: 'empty' }, {}),
    scriptRow({ zone: 'warden' }, { body: 'other' }),
  ]
  const bound = boundOf(new Map([['sim/scripts', rows]]))
  // Every row bound to an encounter names the actor, as engine's setup requires of each
  expect(bound?.get('warden')).toEqual(new Set(['warden-body']))
  expect(bound?.get('split')).toEqual(new Set())
  expect(bound?.get('empty')).toEqual(new Set())
  expect(bound?.size).toBe(3)
})

test('Codex HA18 r2: a whole product with no sim/scripts binds no scripted fight', (): void => {
  const shard = { encounters: [SCRIPTED, { ...FIGHT, id: 'plain' }] }
  expect(wholeProductScriptRules(shard as never, new Map())).toEqual(UNBOUND)
  expect(
    wholeProductScriptRules(shard as never, new Map([['sim/scripts', []]])),
  ).toEqual([])
})

test('HOST-AUDIT HA29: an encounter may name no respawn, when a whole product posts one for it', (): void => {
  const { respawn: _respawn, ...posted } = FIGHT
  expect(safeParse(EncountersSchema, [posted]).success).toBe(true)
  const shard = { encounters: [posted, FIGHT] }
  const post = {
    id: 'retry',
    kind: 'respawn',
    at: [0, 2, 20],
    yaw: 0,
    encounter: FIGHT['id'],
  }
  expect(wholeProductRespawnRules(shard as never, new Map())).toEqual([
    `encounter ${String(FIGHT['id'])} names no respawn: a world/waypoints respawn post names it`,
  ])
  expect(
    wholeProductRespawnRules(
      shard as never,
      new Map([['world/waypoints', { posts: [post] }]]),
    ),
  ).toEqual([])
  expect(
    wholeProductRespawnRules(
      shard as never,
      new Map([
        ['world/waypoints', { posts: [{ ...post, kind: 'checkpoint' }] }],
      ]),
    ),
  ).toHaveLength(1)
})

test('HOST-AUDIT HA29: a post naming another encounter does not count', (): void => {
  const { respawn: _respawn, ...posted } = FIGHT
  const shard = { encounters: [posted] }
  const other = {
    id: 'other',
    kind: 'respawn',
    at: [0, 2, 20],
    yaw: 0,
    encounter: 'den',
  }
  expect(
    wholeProductRespawnRules(
      shard as never,
      new Map([['world/waypoints', { posts: [other] }]]),
    ),
  ).toHaveLength(1)
})

test('HOST-AUDIT HA29 (Codex r2): one post per encounter, inside the respawn bounds', (): void => {
  const { respawn: _respawn, ...posted } = FIGHT
  const shard = { encounters: [posted] }
  const post = {
    id: 'retry',
    kind: 'respawn',
    at: [0, 2, 20],
    yaw: 0,
    encounter: FIGHT['id'],
  }
  const rules = (rows: readonly unknown[]): string[] =>
    wholeProductRespawnRules(
      shard as never,
      new Map([['world/waypoints', { posts: rows }]]),
    )
  expect(rules([post, { ...post, id: 'again' }])).toEqual([
    `encounter ${String(FIGHT['id'])}: 2 world/waypoints respawn posts name it, one may`,
  ])
  expect(rules([{ ...post, at: [251, 2, 20] }])).toEqual([
    `encounter ${String(FIGHT['id'])}: its respawn post retry lies outside an encounter's respawn bounds`,
  ])
})

test('HOST-AUDIT HA29 (Codex r3): a post with no yaw faces 0; a tag place resolves at run', (): void => {
  const { respawn: _respawn, ...posted } = FIGHT
  const shard = { encounters: [posted] }
  const rules = (post: Readonly<Record<string, unknown>>): string[] =>
    wholeProductRespawnRules(
      shard as never,
      new Map([
        [
          'world/waypoints',
          {
            posts: [
              { id: 'retry', kind: 'respawn', encounter: FIGHT['id'], ...post },
            ],
          },
        ],
      ]),
    )
  expect(rules({ at: [0, 2, 20] })).toEqual([])
  expect(rules({ place: 'arena.gate' })).toEqual([])
})
