import { parse, safeParse } from 'valibot'
// HOST-AUDIT HA18, HA15 (format 0.119, lane pine-elites-5): the rest of an `actors/elites` file gets a home. A fight's
// Program and save mapping ride its encounter's `elite` piece; the shared rows (step, save version, streams, ordinary
// Variants, historical upgrades, the page's view) ride one shard-level `elites` row. `bounds` goes: no reader reads it.
import { expect, test } from 'vitest'

import {
  EliteFeatureSchema,
  EliteSharedSchema,
  EncounterEliteSchema,
  eliteFeatureOf,
  parseEliteFeature,
} from './eliteFeature.ts'
import { OUTPUT_SECTIONS } from './outputFields.ts'

import type { EncounterElite } from './eliteFeature.ts'
import type { RangedPageRows } from './rangedPage.ts'
import type { RoamingCombatRows } from './roamingCombat.ts'

const def = {
  id: 'alpha',
  name: 'Alpha',
  epithet: 'the First',
  lair: Object.fromEntries([
    ['x', 10],
    ['z', -4],
    ['r', 6],
  ]),
  awareR: 20,
  engageR: 14,
  leashR: 40,
  rule: 'always',
  respawnMin: 5,
  signature: 'stomp',
  phase2: 'rage',
  drop: JSON.parse(
    '{"skin":null,"skinName":"hide","weapon":"club","blurb":"a club"}',
  ) as unknown,
}
const program = {
  step: 'elite.alpha',
  roster: 'roster',
  seed: 7,
  maximum: 1,
  controlState: 'sidestep',
  bytes: '',
  script: {
    id: 'elite.alpha',
    abi: '2.0',
    side: 'sim',
    source: 'behaviour/alpha.as',
    module: `blobs/wasm/${'0'.repeat(64)}.wasm`,
    binding: { spawnGroup: 'elite.alpha' },
    pages: 1,
    onFail: 'hold',
    tick: 10,
    on: ['start', 'tick'],
    reads: ['x', 'z', 'field'],
    commands: ['spawn', 'move', 'field'],
    actors: { main: 'main' },
    spawns: { main: 'main', group: 'elite.alpha' },
    moves: { steer: 'steer' },
    strikes: {},
    fields: {
      engaged: 'engaged',
      heading: 'heading',
      speed: 'speed',
      turn: 'turn',
    },
    cues: {},
    channels: {},
    stateVersion: 1,
    state: [
      { name: 'mode', type: 'i32', default: 0, scope: 'actor' },
      { name: 'modeT', type: 'f64', default: 0, scope: 'actor' },
    ],
    params: {},
  },
  slots: [{ id: 'main', handle: 1, release: 'retain' }],
  species: [{ id: 'main', kind: 'beast', variant: 'old' }],
  sites: [{ id: 'main', slot: 'main', face: 'player', point: [10, -4] }],
  spawns: [{ id: 'main', species: 'main', site: 'main' }],
  fields: [
    { id: 'engaged', source: 'observed' },
    { id: 'heading', source: 'value' },
    { id: 'speed', source: 'value' },
    { id: 'turn', source: 'value' },
  ],
  flags: [],
  cues: [],
  channels: [],
  strikes: [],
  moves: [
    {
      id: 'steer',
      kind: 'steer',
      ground: true,
      speed: 8,
      turn: 5,
      fields: { yaw: 'heading', speed: 'speed', turn: 'turn' },
    },
  ],
}
const legacy = {
  fields: [{ field: 'modeT', slot: 'modeT', kind: 'number' }],
  rivals: [],
  actorPrefix: 'creature:',
  phase: 'p2',
  lanes: [],
  rivalMode: 3,
}
const own = {
  def,
  kind: 'beast',
  variant: 'old',
  observations: [{ field: 'engaged', source: 'engaged' }],
  forces: { stomp: 1 },
  defaultForce: 1,
  modes: ['idle', 'home'],
  mode: 'mode',
}
const shared = {
  step: 'elites',
  version: 2,
  streams: { spawn: 'elite.spawn.', fight: 'elite.', pickup: 'pickup.' },
  ordinary: { beast: ['young'] },
  view: {
    puffPool: { capacity: 4, segments: [20, 12], order: 28 },
    tellColor: [1, 1, 1],
    puffColor: [1, 1, 1],
    cues: [{ id: 'stomp', signature: true }],
  },
}
// The same fight as an `actors/elites` file writes it
const file = {
  ...shared,
  bounds: [-100, 100, -100, 100],
  fights: [
    {
      def,
      kind: 'beast',
      variant: 'old',
      main: 'main',
      spawn: 'main',
      program,
      observations: own.observations,
      forces: own.forces,
      defaultForce: 1,
      modes: own.modes,
      mode: 'mode',
      legacy,
    },
  ],
}

function piece(row: unknown): EncounterElite {
  return parse(EncounterEliteSchema, row)
}

test("HA18 (0.119, lane pine-elites-5): a fight's program and save mapping ride its encounter's elite piece", (): void => {
  expect(
    safeParse(EncounterEliteSchema, { ...own, program, legacy }).success,
  ).toBe(true)
  // 0.118's piece stands as it was
  expect(safeParse(EncounterEliteSchema, own).success).toBe(true)
  expect(
    safeParse(EncounterEliteSchema, {
      ...own,
      program,
      legacy: { ...legacy, phase: '' },
    }).success,
  ).toBe(false)
  // No main or spawn: the program's body of the fight's kind and variant is its main
  expect(
    safeParse(EncounterEliteSchema, { ...own, program, legacy, main: 'main' })
      .success,
  ).toBe(false)
})

test('HA18 (0.119, lane pine-elites-5): the shared rows ride one shard-level elites row, with no bounds', (): void => {
  expect(safeParse(EliteSharedSchema, shared).success).toBe(true)
  expect(
    safeParse(EliteSharedSchema, { ...shared, bounds: file.bounds }).success,
  ).toBe(false)
  expect(safeParse(EliteSharedSchema, { ...shared, fights: [] }).success).toBe(
    false,
  )
  // The file needs bounds no more
  const { bounds: _bounds, ...unbounded } = file
  expect(safeParse(EliteFeatureSchema, unbounded).success).toBe(true)
})

test("HA18 (0.119, lane pine-elites-5): the encounters and the shared row make the file's rows", (): void => {
  const elites = parse(EliteSharedSchema, shared)
  const encounters = [
    { id: 'boss' },
    { id: 'fight.alpha', elite: piece({ ...own, program, legacy }) },
  ]
  const { bounds: _bounds, ...rows } = parseEliteFeature(file)
  expect(parseEliteFeature(eliteFeatureOf({ elites, encounters }))).toEqual(
    rows,
  )
  // The same fight, key for key, in the file's order
  expect(JSON.stringify(eliteFeatureOf({ elites, encounters })?.fights)).toBe(
    JSON.stringify(file.fights),
  )
  // No shared row: the file (if any) is the home
  expect(eliteFeatureOf({ encounters })).toBeUndefined()
  // A shared row needs every elite piece whole
  expect((): unknown =>
    eliteFeatureOf({ elites, encounters: [{ elite: piece(own) }] }),
  ).toThrow(/program/u)
  const stranger = {
    ...program,
    species: [{ id: 'main', kind: 'beast', variant: 'young' }],
  }
  expect((): unknown =>
    eliteFeatureOf({
      elites,
      encounters: [{ elite: piece({ ...own, program: stranger, legacy }) }],
    }),
  ).toThrow(/main/u)
})

test('HA18 (0.119, lane pine-elites-5): a page with the shared row names no elites file', (): void => {
  // A type check: each page's `elites` may be left out
  const ranged: Pick<RangedPageRows, 'elites'> = {},
    roaming: Pick<RoamingCombatRows, 'elites'> = {}
  expect([ranged, roaming]).toEqual([{}, {}])
})

test("HA18 (0.119, lane pine-elites-5): the elites row rides the encounters' section", (): void => {
  expect(
    OUTPUT_SECTIONS.find(
      (row: Readonly<{ name: string }>): boolean =>
        row.name === 'combat/encounters',
    )?.fields,
  ).toEqual(['encounters', 'elites'])
})
