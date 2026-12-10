// oxlint-disable eslint/max-lines -- the senses and mount rows' cases share one shard fixture
// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-non-null-assertion, typescript/no-unsafe-type-assertion -- a test: fixtures and copies
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { shardBodyRules } from './body-rules.ts'
import { CreatureSensesSchema } from './creature-layers.ts'
import { CreatureMountSchema } from './creature-mount.ts'
import { deprecationsUsed } from './deprecations.ts'
import { SensesSchema } from './senses.ts'

import type { Senses } from './senses.ts'

type Json = Record<string, unknown>

const SENSES: Senses = {
  version: 1,
  cover: [
    {
      id: 'tall-grass',
      kind: 'field',
      tags: ['grass'],
      notice: 5,
      crouch: true,
      still: true,
      except: ['sprinting'],
    },
    {
      id: 'den',
      kind: 'volume',
      tags: ['camp'],
      notice: 8,
      crouch: false,
      still: true,
    },
  ],
  stance: { crouch: 0.65, sprint: 1.5 },
  noise: [
    { id: 'gun', from: 'shot', radius: 80, fade: 4 },
    { id: 'bell', from: 'event', event: 'bell.rung', radius: 120, fade: 10 },
  ],
  ambush: { damage: 1.5, crit: 0.25 },
  safe: [
    {
      id: 'town',
      tags: ['camp'],
      mode: 'push',
      push: 6,
      grace: 3,
      layers: ['surface'],
    },
    { id: 'hearth', tags: ['camp'], mode: 'bar' },
  ],
  talk: { grace: true },
}

const MOUNT = {
  gaits: { walk: 2, canter: 8, gallop: 14 },
  riders: 1,
  turn: 180,
  jump: 1.2,
  stamina: { most: 100, drain: 12, regen: 8 },
  tame: { hold: 4, item: 'apple' },
  release: { on: ['hit', 'water'], hook: 'ride.released' },
  indoors: false,
  saddles: [{ item: 'saddle', speed: 0.1 }],
}

const SHARD = {
  rows: {
    species: [
      { id: 'horse', mount: MOUNT },
      {
        id: 'whale',
        mount: {
          gaits: { walk: 1, gallop: 4 },
          deck: { mover: 'whale-deck', carry: true, clearance: 3 },
        },
      },
    ],
  },
  items: { rows: [{ id: 'apple' }], catalogue: [{ id: 'saddle' }] },
  movers: [
    {
      id: 'whale-deck',
      execution: 'native',
      driver: {
        kind: 'follow',
        body: 'old-whale',
        offset: [0, 4, 0],
        carry: true,
        clearance: 3,
      },
    },
    { id: 'raft' },
  ],
  creatures: { spawns: [{ id: 'old-whale', species: 'whale' }] },
} as unknown as Parameters<typeof shardBodyRules>[0]

function sectionsWith(extra: Json): Map<string, unknown> {
  return new Map<string, unknown>([
    [
      'world/tags',
      {
        tags: [
          { id: 'grass', meaning: 'tall grass a player hides in' },
          { id: 'camp', meaning: 'a place foes never enter' },
          { id: 'fort', meaning: 'a tag no volume carries' },
        ],
        volumes: [
          {
            id: 'camp-ring',
            shape: { kind: 'sphere', at: [0, 0, 0], radius: 30 },
            tags: ['camp'],
          },
        ],
      },
    ],
    ['world/pages', { layers: [{ id: 'surface' }] }],
    ...Object.entries(extra),
  ])
}

function mount(extra: Json): boolean {
  return safeParse(CreatureMountSchema, { ...MOUNT, ...extra }).success
}

function used(sections: [string, unknown][], files: string[] = []): string[] {
  return deprecationsUsed({
    index: { files: files.map((name: string): Json => ({ name })) },
    sections: new Map(sections),
  }).map((row: Readonly<{ id: string }>): string => row.id)
}

test('HA20: species senses gain timers, behind, height and light; the world rows keep their shapes', (): void => {
  expect(
    safeParse(CreatureSensesSchema, {
      notice: 12,
      sight: { range: 30, cone: 1.2 },
      alert: 0.6,
      lose: 9,
      behind: 0.55,
      height: 6,
      light: { below: 0.2, scale: 0.5 },
    }).success,
  ).toBe(true)
  const senses = (extra: Json): boolean =>
    safeParse(SensesSchema, { ...SENSES, ...extra }).success
  expect(senses({})).toBe(true)
  expect(
    senses({ cover: [{ ...SENSES.cover![0], crouch: false, still: false }] }),
  ).toBe(false)
  expect(
    senses({ cover: [{ ...SENSES.cover![0], except: ['mounted'] }] }),
  ).toBe(false)
  expect(
    senses({
      noise: [{ id: 'x', from: 'shot', event: 'y', radius: 5, fade: 1 }],
    }),
  ).toBe(false)
  expect(senses({ safe: [{ id: 'x', tags: ['camp'], mode: 'push' }] })).toBe(
    false,
  )
  expect(senses({ ambush: { damage: 0.5, crit: 0 } })).toBe(false)
})

test('HA17: a species mount gains riders, stamina, taming, release, a deck and saddles', (): void => {
  expect(mount({})).toBe(true)
  expect(mount({ release: { on: ['hit', 'hit'], hook: 'x' } })).toBe(false)
  expect(mount({ release: { on: ['dismount'], hook: 'x' } })).toBe(false)
  expect(mount({ release: { on: [] } })).toBe(false)
  expect(mount({ deck: { carry: true, clearance: 2 } })).toBe(false)
  expect(mount({ saddles: [{ item: 'a' }, { item: 'a' }] })).toBe(false)
})

/** HA17: the body rules over a horse on roads `road`, in a check holding these sections. */
function roadMount(sections: ReadonlyMap<string, unknown>): string[] {
  return shardBodyRules(
    {
      ...SHARD,
      rows: { species: [{ id: 'horse', mount: { ...MOUNT, roads: 'road' } }] },
    } as unknown as Parameters<typeof shardBodyRules>[0],
    sections,
  )
}

/** HA17: the body rules over a horse whose roads name `tag`, with one road link tagged `road`. */
function roadRules(tag: string): string[] {
  return shardBodyRules(
    {
      ...SHARD,
      rows: { species: [{ id: 'horse', mount: { ...MOUNT, roads: tag } }] },
    } as unknown as Parameters<typeof shardBodyRules>[0],
    sectionsWith({
      'world/tags': {
        tags: [
          { id: 'road', meaning: 'a road the reins keep to' },
          { id: 'stop', meaning: 'a place only points carry' },
          { id: 'shaft', meaning: 'a link straight up' },
          { id: 'deck', meaning: 'a link to a point riding a piece' },
          { id: 'stub', meaning: 'a road too short to steer on' },
        ],
        points: [
          { id: 'road.a', at: [0, 0, 0], tags: ['road', 'stop'] },
          { id: 'road.b', at: [0, 0, 40], tags: ['road'] },
          { id: 'road.c', at: [0, 6, 40], tags: ['shaft'] },
          { id: 'road.d', at: [3, 0, 0], tags: ['stub'] },
          { id: 'road.e', at: [3, 0, 4], tags: ['stub'] },
          { id: 'deck', at: [15, 0, 0], on: { piece: 'raft' }, tags: ['deck'] },
        ],
        links: [
          { from: 'road.a', to: 'road.b', tags: ['road'] },
          { from: 'road.b', to: 'road.c', tags: ['shaft'] },
          { from: 'road.a', to: 'deck', tags: ['deck'] },
          { from: 'road.a', to: 'road.d', tags: ['stub'] },
          { from: 'road.e', to: 'road.d', tags: ['stub'] },
        ],
      },
    }),
  )
}

test('HA17: a mount names its stride, its roads tag and the thrown hit', (): void => {
  const reins = {
    stride: { trot: 3, gallop: 6.4 },
    roads: 'road',
    thrown: { damage: 10, label: 'Thrown from the saddle' },
  }
  expect(mount(reins)).toBe(true)
  expect(mount({ stride: { trot: 6.4, gallop: 3 } })).toBe(false)
  expect(mount({ stride: { trot: 3 } })).toBe(false)
  expect(mount({ roads: 'Road Way' })).toBe(false)
  expect(mount({ thrown: { damage: -1, label: 'x' } })).toBe(false)
  expect(mount({ thrown: { damage: 1, label: '' } })).toBe(false)
  expect(
    mount({ thrown: { damage: 1, label: ' \n' } }),
    'a blank death line',
  ).toBe(false)
})

test('HA17: a roads tag lays 8 m of road on world points', (): void => {
  expect(roadRules('road')).toEqual([])
  // an empty context is the declaration read before any section is emitted; a product with sections and no world/tags
  // lays no road
  expect(roadMount(new Map())).toEqual([])
  expect(roadMount(new Map([['client/plan', {}]]))).toEqual([
    'species horse mount: road tag road lays no road (8 m of world/tags links between world points)',
  ])
  for (const tag of ['lane', 'stop', 'shaft', 'deck', 'stub']) {
    expect(roadRules(tag)).toEqual([
      `species horse mount: road tag ${tag} lays no road (8 m of world/tags links between world points)`,
    ])
  }
})

test('HA17: a mount names where its rider stands down and what spooks it', (): void => {
  const spook = {
    signals: ['scare', 'lightning'],
    near: 12,
    far: 35,
    long: 2.2,
    short: 1.5,
    bite: { signal: 'rider-bitten', seconds: 0.9 },
  }
  expect(mount({ dismount: { side: 1.15, thrown: 2.2 }, spook })).toBe(true)
  expect(mount({ dismount: { side: -1 } })).toBe(false)
  expect(mount({ spook: { ...spook, near: 40 } })).toBe(false)
  expect(mount({ spook: { ...spook, signals: [] } })).toBe(false)
  expect(mount({ spook: { ...spook, signals: ['scare', 'scare'] } })).toBe(
    false,
  )
  expect(mount({ spook: { ...spook, long: 31 } })).toBe(false)
})

test('HA17: a spook names creature events, a bite its own', (): void => {
  const spook = { signals: ['scare'], near: 12, far: 35, long: 2.2, short: 1.5 }
  // A creature event name is up to 128 long (the group step's `event`)
  expect(mount({ spook: { ...spook, signals: ['e'.repeat(128)] } })).toBe(true)
  expect(mount({ spook: { ...spook, signals: ['e'.repeat(129)] } })).toBe(false)
  expect(
    mount({
      spook: {
        ...spook,
        signals: ['scare', 'rider-bitten'],
        bite: { signal: 'rider-bitten', seconds: 0.9 },
      },
    }),
    'a bite is its own signal',
  ).toBe(false)
})

test('HA20 and HA17: rows name only what the file declares', (): void => {
  expect(
    shardBodyRules(SHARD, sectionsWith({ 'actors/senses': SENSES })),
  ).toEqual([])
  const lost = {
    ...SENSES,
    cover: [
      {
        id: 'yard',
        kind: 'volume',
        tags: ['fort'],
        notice: 3,
        crouch: true,
        still: false,
      },
    ],
    safe: [{ id: 'keep', tags: ['moat'], mode: 'bar', layers: ['attic'] }],
  }
  const stray = {
    ...SHARD,
    rows: {
      species: [
        {
          id: 'yak',
          mount: {
            ...MOUNT,
            tame: { hold: 1, item: 'hay' },
            deck: { mover: 'raft', carry: false, clearance: 2 },
          },
        },
      ],
    },
  } as unknown as Parameters<typeof shardBodyRules>[0]
  expect(
    shardBodyRules(stray, sectionsWith({ 'actors/senses': lost })),
  ).toEqual([
    'actors/senses cover yard: no world/tags volume carries its tags',
    'actors/senses safe keep: tag moat is not declared',
    'actors/senses safe keep: layer attic is not declared',
    'actors/senses safe keep: no world/tags volume carries its tags',
    'species yak mount: item hay is not declared',
    'species yak mount: native mover raft is not declared',
  ])
  expect(
    shardBodyRules(SHARD, sectionsWith({ 'actors/senses': { version: 2 } })),
  ).toEqual(['actors/senses parses'])
})

test('HA20 and HA17 deprecations: the stealth and riding words', (): void => {
  expect(used([['player/stealth', {}]])).toContain('senses.stealth')
  expect(
    used([['client/plan', { features: [{ kind: 'taming.entry' }] }]]),
  ).toContain('mounts.riding')
  expect(used([['server/riding', {}]])).toContain('mounts.riding')
  expect(used([], ['sim/taming-poses.json'])).toContain('mounts.riding')
  expect(used([])).not.toContain('mounts.riding')
})

/** The world senses row with `extra` over the full one. */
function worldSenses(extra: Json): boolean {
  return safeParse(SensesSchema, { ...SENSES, ...extra }).success
}

test('ha-engine questions: no tame.calm or safe weather (no meaning), ambush.crit reserved', (): void => {
  expect(mount({ tame: { hold: 4, calm: 2 } })).toBe(false)
  expect(
    worldSenses({
      safe: [{ id: 'x', tags: ['camp'], mode: 'bar', weather: true }],
    }),
  ).toBe(false)
  // Still required, so older engine parsers keep loading the row (Codex)
  expect(worldSenses({ ambush: { damage: 2 } })).toBe(false)
  expect(worldSenses({ ambush: { damage: 2, crit: 0.25 } })).toBe(true)
})

test('HA20: a touch crouch disc needs a crouch to toggle', (): void => {
  const disc = { icon: '⤓', label: 'Crouch' }
  expect(worldSenses({ crouchDisc: disc })).toBe(true)
  expect(worldSenses({ crouchDisc: { icon: '⤓', label: '' } })).toBe(true)
  expect(worldSenses({ crouchDisc: { icon: '', label: 'Crouch' } })).toBe(false)
  expect(worldSenses({ crouchDisc: { icon: 'x'.repeat(65), label: '' } })).toBe(
    false,
  )
  expect(
    worldSenses({ crouchDisc: { icon: '⤓', label: 'x'.repeat(257) } }),
  ).toBe(false)
  expect(worldSenses({ crouchDisc: { ...disc, spot: 'up0' } })).toBe(false)
})

test('HA20: a crouch disc is refused where nothing reads a crouch', (): void => {
  const disc = { icon: '⤓', label: 'Crouch' }
  // No stance row and no crouch cover: nothing reads a crouch, so the disc is refused
  const { stance: _stance, cover, ...rest } = SENSES
  const still = cover!.filter((row): boolean => !row.crouch)
  expect(
    safeParse(SensesSchema, { ...rest, cover: still, crouchDisc: disc })
      .success,
  ).toBe(false)
  expect(safeParse(SensesSchema, { ...rest, cover: still }).success).toBe(true)
  // A stance row alone reads a crouch
  expect(
    safeParse(SensesSchema, {
      ...rest,
      cover: still,
      stance: { crouch: 0.5, sprint: 1.5 },
      crouchDisc: disc,
    }).success,
  ).toBe(true)
  // A crouch cover row alone reads one too
  expect(
    safeParse(SensesSchema, { ...rest, cover, crouchDisc: disc }).success,
  ).toBe(true)
})

// HOST-AUDIT HA17: the deck rides a follow mover on one body of its own species, with the deck's carry and clearance
type BodyShard = Parameters<typeof shardBodyRules>[0]
const FOLLOW = {
  kind: 'follow',
  body: 'old-whale',
  offset: [0, 4, 0],
  carry: true,
  clearance: 3,
}
const DECK =
  "species whale mount: deck mover whale-deck follows one whale spawn with the deck's carry and clearance"

/** SHARD with the whale deck's mover on `driver`, beside a counted pod, a horse and a runtime actor. */
function deckMover(driver: Json): BodyShard {
  return {
    ...SHARD,
    movers: [{ id: 'whale-deck', execution: 'native', driver }, { id: 'raft' }],
    creatures: {
      spawns: [
        { id: 'old-whale', species: 'whale' },
        { id: 'pod', species: 'whale', count: { per: 2, max: 4 } },
        { id: 'mare', species: 'horse' },
      ],
    },
    runtime: { spawns: { actors: [{ id: 'keeper' }] } },
  } as unknown as BodyShard
}

/** The body rules' errors for the whale deck on `driver`. */
function deckErrors(driver: Json): string[] {
  return shardBodyRules(deckMover(driver), sectionsWith({}))
}

test('HA17: a deck rides a follow mover on one spawn of its species, with its carry and clearance', (): void => {
  expect(shardBodyRules(SHARD, sectionsWith({}))).toEqual([])
  expect(deckErrors(FOLLOW)).toEqual([])
  for (const stray of [
    { ...FOLLOW, carry: false },
    { ...FOLLOW, clearance: 2 },
    { ...FOLLOW, body: 'mare' },
    { ...FOLLOW, body: 'keeper' },
    { kind: 'static' },
  ]) {
    expect(deckErrors(stray)).toEqual([DECK])
  }
})

test('HA17: a follow driver names one declared body', (): void => {
  // A spawn with a count is many bodies; an undeclared body is none
  expect(deckErrors({ ...FOLLOW, body: 'pod' })).toEqual([
    DECK,
    'mover whale-deck: follow body pod is not a declared single body',
  ])
  expect(deckErrors({ ...FOLLOW, body: 'ghost' })).toContain(
    'mover whale-deck: follow body ghost is not a declared single body',
  )
})
