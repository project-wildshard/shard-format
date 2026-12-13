/* oxlint-disable max-lines-per-function, max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- HA29 fixtures: made-up posts and saves, compared whole */
import { readFileSync } from 'node:fs'

import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { spawnPosts } from './format-migration-places.ts'
import { MigrationsSchema } from './migrations.ts'
import {
  placeRenamesSince,
  restoreSavedPlace,
  SavedPlaceSchema,
  shardWaypointRules,
  WaypointsSchema,
} from './waypoints.ts'

import type { MigratingShard } from './format-migrations.ts'

const STEP = new URL(
  '../../corpus/format-steps/ha29-spawn-posts.json',
  import.meta.url,
)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { index: Record<string, unknown>; sections: Record<string, unknown> }
}

// HOST-AUDIT HA29 (G26, G21): respawn points, checkpoints and travel posts as rows; saves hold them by id.
const posts = [
  { id: 'camp', kind: 'respawn', at: [0, 1, 0], yaw: 90, start: true },
  { id: 'bridge', kind: 'checkpoint', at: [40, 2, -10], radius: 4 },
  {
    id: 'dock',
    kind: 'travel',
    place: 'pier',
    network: 'boats',
    radius: 3,
    label: 'post.dock',
  },
  {
    id: 'tower',
    kind: 'travel',
    at: [-60, 12, 30],
    network: 'boats',
    unlock: { by: 'flag', flag: 'towerOpen', scope: 'shared' },
  },
] as const

test('HA29: posts admit as one set, and refuse a broken one', (): void => {
  expect(
    safeParse(WaypointsSchema, { posts, save: { place: 'position' } }).success,
  ).toBe(true)
  expect(safeParse(WaypointsSchema, { posts: [] }).success).toBe(true)
  const [camp, bridge, dock] = posts
  const refused = [
    [bridge],
    [camp, { ...camp }],
    [camp, { ...bridge, start: true }],
    [camp, { id: 'x', kind: 'checkpoint', at: [0, 0, 0] }],
    [camp, { id: 'x', kind: 'respawn', at: [0, 0, 0], place: 'pier' }],
    [camp, { id: 'x', kind: 'respawn' }],
    [camp, { ...bridge, network: 'boats' }],
    [camp, { ...dock, unlock: { by: 'flag' } }],
    [camp, { ...dock, unlock: { by: 'reach', flag: 'towerOpen' } }],
    [camp, { ...dock, kind: 'shrine' }],
    [{ ...camp, unlock: { by: 'reach' } }],
    [camp, { id: 'y', kind: 'travel', at: [0, 0, 0], network: 'boats' }],
    [camp, { ...dock, unlock: { by: 'flag', flag: 'towerOpen' } }],
    [camp, { ...bridge, encounter: 'fight' }],
    [{ ...camp, encounter: 'fight' }],
  ]
  for (const rows of refused) {
    expect(safeParse(WaypointsSchema, { posts: rows }).success).toBe(false)
  }
})

test('HA29: a post names a declared tagged point and a declared bool flag in its scope', (): void => {
  const state = { shared: [{ name: 'towerOpen', type: 'bool' }], player: [] }
  const sections = new Map<string, unknown>([
    ['world/waypoints', { posts }],
    ['world/tags', { tags: [], points: [{ id: 'pier' }] }],
  ])
  expect(shardWaypointRules(sections, state)).toEqual([])
  sections.set('world/tags', { tags: [], points: [] })
  const wrong = {
    shared: [{ name: 'towerOpen', type: 'i32' }],
    player: [{ name: 'towerOpen', type: 'bool' }],
  }
  expect(shardWaypointRules(sections, wrong)).toEqual([
    'waypoint dock stands on the place pier, which world/tags does not declare as a point',
    'waypoint tower unlocks by the flag towerOpen, which state/state does not declare as a shared bool',
  ])
  sections.set('world/waypoints', { posts: [{ id: 'Bad' }] })
  expect(shardWaypointRules(sections, state)).toEqual([
    'world/waypoints parses',
  ])
  expect(shardWaypointRules(new Map(), state)).toEqual([])
})

const steps = [
  { from: 2, to: 3, fields: [], places: [{ from: 'b', to: 'a' }] },
  {
    from: 1,
    to: 2,
    fields: [],
    places: [
      { from: 'a', to: 'b' },
      { from: 'old-bridge', to: 'bridge' },
    ],
  },
]
const reader = {
  version: 3,
  steps,
  posts: [...posts, { id: 'a', kind: 'checkpoint', at: [0, 0, 0], radius: 2 }],
  stamp: 'w1',
}

test('HA29: a save is renamed up to the shard version once, and reading it again changes nothing', (): void => {
  expect(safeParse(MigrationsSchema, steps.toReversed()).success).toBe(true)
  const saved = parse(SavedPlaceSchema, {
    version: 1,
    post: 'a',
    at: [41, 2, -9],
    yaw: 1.5,
    stamp: 'w1',
    reached: ['old-bridge', 'dock', 'gone', 'a'],
  })
  const restored = restoreSavedPlace(saved, reader)
  expect(restored).toEqual({
    version: 3,
    post: 'a',
    at: [41, 2, -9],
    yaw: 1.5,
    stamp: 'w1',
    reached: ['bridge', 'dock', 'a'],
  })
  expect(restoreSavedPlace(restored, reader)).toEqual(restored)
  expect(placeRenamesSince(steps, { written: 2, target: 3 })).toEqual([
    [{ from: 'b', to: 'a' }],
  ])
  expect((): unknown =>
    restoreSavedPlace({ version: 4, reached: [] }, reader),
  ).toThrow('newer')
})

test('HA29: the respawn falls back to the last checkpoint reached, then the start; a new world stamp drops the position', (): void => {
  const gone = restoreSavedPlace(
    {
      version: 3,
      post: 'nowhere',
      at: [1, 1, 1],
      stamp: 'w0',
      reached: ['bridge', 'dock'],
    },
    reader,
  )
  expect(gone).toEqual({
    version: 3,
    post: 'bridge',
    reached: ['bridge', 'dock'],
  })
  const travel = restoreSavedPlace(
    { version: 3, post: 'dock', reached: [] },
    reader,
  )
  expect(travel).toEqual({ version: 3, post: 'camp', reached: [] })
  const loose = restoreSavedPlace(
    { version: 3, at: [5, 0, 5], stamp: 'w1', reached: [] },
    reader,
  )
  expect(loose).toEqual({
    version: 3,
    post: 'camp',
    at: [5, 0, 5],
    stamp: 'w1',
    reached: [],
  })
  expect(
    restoreSavedPlace(
      { version: 1, reached: ['dock'] },
      { version: 1, steps: [], posts: [] },
    ),
  ).toEqual({ version: 1, reached: [] })
  const order = restoreSavedPlace(
    { version: 3, reached: ['old-bridge', 'a', 'bridge'] },
    reader,
  )
  expect(order).toEqual({
    version: 3,
    post: 'bridge',
    reached: ['a', 'bridge'],
  })
  const unstamped = restoreSavedPlace(
    { version: 3, post: 'camp', at: [1, 1, 1], reached: [] },
    { version: reader.version, steps, posts: reader.posts },
  )
  expect(unstamped).toEqual({ version: 3, post: 'camp', reached: [] })
  const twice = [
    {
      from: 1,
      to: 2,
      fields: [],
      places: [
        { from: 'a', to: 'b' },
        { from: 'a', to: 'c' },
      ],
    },
  ]
  expect(safeParse(MigrationsSchema, twice).success).toBe(false)
})

test('HA29: the old start and encounter respawns become posts once', (): void => {
  const shard: MigratingShard = {
    index: structuredClone(fixture.before.index),
    sections: new Map(Object.entries(structuredClone(fixture.before.sections))),
    mounts: new Map(),
  }
  const long = {
    id: 'x'.repeat(121),
    kind: 'boss',
    respawn: { at: [0, 0, 0], yaw: 0 },
  }
  const spawn = shard.sections.get('world/spawn') as { spawn: { yaw: number } }
  spawn.spawn.yaw = 361
  const fights = shard.sections.get('combat/encounters') as {
    encounters: unknown[]
  }
  fights.encounters.push(long)
  expect(spawnPosts.repairs?.(shard)).toBe(true)
  spawnPosts.apply(shard)
  expect(spawnPosts.repairs?.(shard)).toBe(false)
  expect(
    safeParse(WaypointsSchema, shard.sections.get('world/waypoints')).success,
  ).toBe(true)
  expect(shard.sections.has('world/spawn')).toBe(true)
  const turned = shard.sections.get('world/waypoints') as {
    posts: { yaw?: number }[]
  }
  // An old yaw of any size keeps its facing, folded into one turn.
  expect(turned.posts[0]?.yaw).toBeCloseTo(361 - 2 * Math.PI * 57, 12)
  const written = shard.sections.get('world/waypoints') as {
    posts: { id: string }[]
  }
  // The over-long encounter's post stays behind; the start and the boss move.
  expect(written.posts.map((post: { id: string }): string => post.id)).toEqual([
    'start',
    'sample.boss.respawn',
  ])
  // HA29 D: every encounter row loses its `respawn`, the refused one's too, so nothing names the deleted field
  expect(
    fights.encounters.some((row: unknown): boolean =>
      JSON.stringify(row).includes('"respawn"'),
    ),
  ).toBe(false)
  const used = deprecationsUsed({ index: {}, sections: shard.sections })
  expect(used.map((row: { id: string }): string => row.id)).not.toContain(
    'combat.encounter-respawn',
  )
})
