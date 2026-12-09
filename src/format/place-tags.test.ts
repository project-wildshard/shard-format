import { readFileSync, readdirSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { emptyShardfile } from './empty-shardfile.ts'
import { shardPlaceTagRules } from './place-tag-rules.ts'
import {
  PlaceTagsSchema,
  linksTagged,
  parsePlaceTags,
  placesTagged,
} from './place-tags.ts'
import { PLATFORM_DATA_SECTIONS } from './platformDataSections.ts'
import { RuntimeSpawnsSchema } from './runtimeSpawns.ts'
import { WorldTargetsSchema } from './worldTargets.ts'

import type { PlaceTags } from './place-tags.ts'
import type { Shardfile } from './shardSchema.ts'

// HOST-AUDIT HA8 (G12): tags on placed things; `world/tags` declares them, placed rows carry them.
const IDENTITY = {
  slug: 'tag-test',
  name: 'Tag test',
  author: 'Test',
  saveRevision: 1,
  seed: 3,
}
const section: PlaceTags = {
  tags: [
    { id: 'rest', meaning: 'a place a player wakes after a fall' },
    { id: 'way.lift', meaning: 'a stop on the lift line' },
    { id: 'no-build', meaning: 'open-ground search never lands here' },
  ],
  points: [
    { id: 'camp', at: [10, 2, -4], yaw: 1.2, tags: ['rest'] },
    { id: 'lift.low', at: [0, 0, 0], tags: ['way.lift'] },
    {
      id: 'lift.high',
      at: [0, 4, 1],
      tags: ['way.lift'],
      on: { mover: 'lift' },
    },
  ],
  links: [{ from: 'lift.low', to: 'lift.high', cost: 3, tags: ['way.lift'] }],
  volumes: [
    {
      id: 'shaft',
      shape: { kind: 'cylinder', at: [0, 0, 0], radius: 2, height: 12 },
      tags: ['no-build'],
    },
    {
      id: 'cover',
      shape: { kind: 'cylinder', at: [20, 0, 20], radius: 6 },
      tags: ['rest'],
    },
    {
      id: 'deck',
      shape: { kind: 'box', at: [0, 1, 0], half: [2, 0.5, 2], yaw: 0.3 },
      tags: ['no-build'],
      on: { piece: 'crate' },
    },
  ],
}

test('HA8: world/tags admits declared tags, tagged points, a way graph and volumes', (): void => {
  expect(parsePlaceTags(section)).toEqual(section)
  expect(Object.hasOwn(PLATFORM_DATA_SECTIONS, 'world/tags')).toBe(true)
  expect(placesTagged(section, 'way.lift')).toEqual(['lift.low', 'lift.high'])
  expect(placesTagged(section, 'no-build')).toEqual(['shaft', 'deck'])
  expect(linksTagged(section, 'way.lift')).toEqual([
    'lift.low>lift.high',
    'lift.high>lift.low',
  ])
  expect(parsePlaceTags({ tags: [] })).toEqual({ tags: [] })
})

const [camp] = section.points ?? []
const REFUSED: readonly unknown[] = [
  { ...section, points: [{ ...camp, tags: ['undeclared'] }] },
  { ...section, points: [{ ...camp, tags: [] }] },
  { ...section, points: [{ ...camp, tags: ['rest', 'rest'] }] },
  {
    ...section,
    points: [
      { ...camp, tags: Array.from({ length: 9 }, (): string => 'rest') },
    ],
  },
  { ...section, points: [{ ...camp, on: { mover: 'a', piece: 'b' } }] },
  { ...section, links: [{ from: 'camp', to: 'nowhere' }] },
  { ...section, links: [{ from: 'camp', to: 'camp' }] },
  {
    ...section,
    links: [
      { from: 'camp', to: 'lift.low' },
      { from: 'camp', to: 'lift.low' },
    ],
  },
  {
    ...section,
    volumes: [
      {
        id: 'camp',
        shape: { kind: 'sphere', at: [0, 0, 0], radius: 1 },
        tags: ['rest'],
      },
    ],
  },
  { ...section, tags: [...section.tags, { id: 'rest', meaning: 'twice' }] },
  { ...section, tags: [{ id: 'Rest', meaning: 'capital' }] },
  { ...section, tags: [{ id: 'rest', meaning: '' }] },
  { ...section, tags: [{ id: 'rest', meaning: 'two\nlines' }] },
  { ...section, tags: [{ id: 'rest', meaning: '   ' }] },
  { ...section, points: [{ ...camp, at: [0, 0, 0, 0] }] },
  {
    ...section,
    volumes: [
      {
        id: 'dot',
        shape: { kind: 'sphere', at: [0, 0, 0], radius: 0 },
        tags: ['rest'],
      },
    ],
  },
  {
    ...section,
    links: [
      { from: 'lift.low', to: 'lift.high' },
      { from: 'lift.high', to: 'lift.low', oneWay: true },
    ],
  },
]

test('HA8: world/tags refuses what it cannot mean', (): void => {
  for (const value of REFUSED) {
    expect(safeParse(PlaceTagsSchema, value).success).toBe(false)
  }
})

test('HA8: placed rows carry tags world/tags declares', (): void => {
  const spawns = safeParse(RuntimeSpawnsSchema, {
    homes: [
      {
        id: 'wolf.a',
        kind: 'wolf',
        look: 'grey',
        at: [1, 2],
        yaw: 0,
        respawn: 30,
        tags: ['rest'],
      },
    ],
    bosses: [],
  })
  expect(spawns.success).toBe(true)
  const targets = safeParse(WorldTargetsSchema, {
    targets: [],
    spots: [{ id: 'perch', at: [0, 1, 0], yaw: 0, tags: ['rest'] }],
  })
  expect(targets.success).toBe(true)
  const shard: Shardfile = Object.assign(emptyShardfile(IDENTITY), {
    movers: [{ id: 'lift', tags: ['way.lift'] }],
    runtime: spawns.success ? { spawns: spawns.output } : undefined,
  })
  const sections = new Map<string, unknown>([
    ['world/tags', section],
    ['world/targets', targets.success ? targets.output : undefined],
  ])
  // No world/scenes in this map (a worker's): an unresolved piece is left to the full check
  expect(shardPlaceTagRules(shard, sections)).toEqual([])
  sections.set('world/scenes', {})
  expect(shardPlaceTagRules(shard, sections)).toContain(
    'world/tags place deck rides the piece crate, which no placed row declares',
  )
})

test('HA8: an undeclared tag, a missing mover and a malformed section are named', (): void => {
  const shard: Shardfile = Object.assign(emptyShardfile(IDENTITY), {
    movers: [{ id: 'ferry', tags: ['dock'] }],
  })
  const tags = { ...section, volumes: [] }
  expect(shardPlaceTagRules(shard, new Map([['world/tags', tags]]))).toEqual([
    'mover ferry names the tag dock, which world/tags does not declare',
    'world/tags place lift.high rides the mover lift, which world/movers does not declare',
  ])
  expect(shardPlaceTagRules(shard, new Map())).toEqual([
    'mover ferry names the tag dock, which world/tags does not declare',
  ])
  expect(
    shardPlaceTagRules(shard, new Map([['world/tags', { tags: 1 }]])),
  ).toEqual(['world/tags parses'])
})

test('HA8: a piece id must name one placed row; a spawn stands on a declared point', (): void => {
  const base = emptyShardfile(IDENTITY)
  const shard: Shardfile = Object.assign(base, {
    props: {
      ...base.props,
      colliders: [{ id: 'crate' }],
      bodies: [{ id: 'crate' }],
    },
    movers: [{ id: 'lift' }],
    creatures: {
      ...base.creatures,
      spawns: [
        { id: 'wolf', place: 'den' },
        { id: 'hare', place: 'camp' },
      ],
    },
  })
  expect(shardPlaceTagRules(shard, new Map([['world/tags', section]]))).toEqual(
    [
      'world/tags place deck rides the piece crate, which more than one placed row declares',
      'creature spawn wolf stands on the place den, which world/tags does not declare as a point',
    ],
  )
})

// HA8 / SHARDFILE-NEXT E3: platform code keys on a tag a row names, never on a tag word of its own. This holds the
// format's tag modules; the engine's lint (the E step) holds engine code.
/** Each literal comparison in the format's tag modules, across line breaks too. */
function literalTagLines(): string[] {
  const folder = import.meta.dirname
  const literal = /(?:===|!==|\.includes\(|\.has\()\s*['"`]/gu
  const names = readdirSync(folder).filter(
    (name: string): boolean =>
      name.startsWith('place-') &&
      name.endsWith('.ts') &&
      !name.endsWith('.test.ts'),
  )
  return names.flatMap((name: string): string[] =>
    (readFileSync(`${folder}/${name}`, 'utf8').match(literal) ?? []).map(
      (hit: string): string => `${name}: ${hit}`,
    ),
  )
}

test('HA8: format code never compares a tag against a literal', (): void => {
  expect(literalTagLines()).toEqual([])
})
