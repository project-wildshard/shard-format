// oxlint-disable typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-assertion, typescript/prefer-readonly-parameter-types, max-lines-per-function, max-statements, import/max-dependencies, unicorn/consistent-function-scoping, unicorn/no-null, max-lines -- a test: rows read from JSON, copies edited, a brain or strike of null as the format writes it
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { SHARDFILE_ADMISSION_LIMITS } from './admissionLimits.ts'
import { CreaturesSchema } from './creatures.ts'
import { deprecationsUsed } from './deprecations.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { spawnNight } from './format-migration-population.ts'
import { campBudgetErrors } from './population-rules.ts'
import {
  AttackBudgetSchema,
  CampSchema,
  LeashSchema,
  PopulationSchema,
  populationRules,
} from './population.ts'
import { validationSourceBytes } from './validationReceipt.ts'

import type { MigratingShard } from './format-migrations.ts'
import type { Camp, PopulationContext } from './population.ts'

type Json = Record<string, unknown>

const fixture = JSON.parse(
  readFileSync(
    new URL('../../corpus/format-steps/ha15-spawn-night.json', import.meta.url),
    'utf8',
  ),
) as { before: { index: Json; sections: Json }; after: { sections: Json } }

function shardOf(sections: Json, index: Json = {}): MigratingShard {
  return {
    index: structuredClone(index),
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

const PACK: Camp = {
  id: 'ridge-wolves',
  species: 'wolf',
  variants: ['grey'],
  rare: [{ variant: 'white', chance: 0.06 }],
  count: { min: 3, max: 5 },
  area: { kind: 'ring', at: [10, -20], inner: 4, outer: 18 },
  level: [3, 6],
  group: 'pack',
  brain: null,
  strike: 'bite',
  when: {
    night: true,
    weather: [{ channel: 'fog', min: 0.4 }],
    water: { max: 0.5 },
    indoor: false,
    height: { min: 10 },
    flags: { clear: ['wolves-gone'] },
  },
  respawn: { after: 120, scope: 'camp', away: 40, unseen: true },
  leash: {
    radius: 30,
    mode: 'guard',
    stretch: { scale: 1.6, add: 12, seconds: 8 },
    stall: 2.5,
    guard: { damageTaken: 0.25 },
    mend: 0.07,
  },
  seed: 7,
  moves: ['walk', 'swim'],
}

const CONTEXT: PopulationContext = {
  species: new Map([
    ['wolf', { variants: ['grey', 'white'], flies: false }],
    ['wyrm', { variants: ['sand'], flies: false }],
  ]),
  strikes: new Set(['bite']),
  brains: new Set(['stalk']),
  tags: new Set(['den', 'shelter']),
  quests: new Map([['hunt', 3]]),
  movers: new Set(['barge']),
  volumes: new Set(['den']),
  flags: new Set(['wolves-gone']),
  channels: new Map<string, readonly [number, number]>([
    ...['overcast', 'rain', 'wet', 'wind', 'fog'].map(
      (id: string): [string, readonly [number, number]] => [id, [0, 1]],
    ),
    ['dust', [0, 20]],
  ]),
  days: true,
  water: true,
  spawns: new Set(['boss']),
}

test('a camp, the population and its attack budget admit; each rule refuses its bad shape', (): void => {
  expect(safeParse(CampSchema, PACK).success).toBe(true)
  expect(
    safeParse(PopulationSchema, {
      seed: 42,
      slots: 200,
      budget: {
        attackers: 2,
        bands: [{ below: 4, attackers: 1 }],
        counts: ['melee', 'ranged', 'cast', 'adds'],
        kinds: [{ kind: 'cast', attackers: 1 }],
        ring: { inner: 6, outer: 10 },
        rouse: 3,
      },
      windup: { min: 0.65 },
      leash: { radius: 25, mode: 'return', mend: 0.1 },
    }).success,
  ).toBe(true)
  const camp = (extra: Json): boolean =>
    safeParse(CampSchema, { ...PACK, ...extra }).success
  expect(camp({ area: { kind: 'ring', at: [0, 0], inner: 9, outer: 9 } })).toBe(
    false,
  )
  expect(camp({ area: { kind: 'disc', at: [0, 0], radius: 0 } })).toBe(false)
  expect(camp({ area: { kind: 'volume', volume: 'den' } })).toBe(true)
  expect(
    camp({ area: { kind: 'volume', volume: 'den' }, mover: 'barge' }),
  ).toBe(false)
  expect(camp({ count: { min: 6, max: 5 } })).toBe(false)
  expect(camp({ level: [6, 3] })).toBe(false)
  expect(
    camp({
      rare: [
        { variant: 'white', chance: 0.6 },
        { variant: 'grey', chance: 0.6 },
      ],
    }),
  ).toBe(false)
  expect(camp({ when: { night: true, phase: ['dusk'] } })).toBe(false)
  expect(camp({ when: { water: {} } })).toBe(false)
  expect(camp({ when: { flags: { set: ['a'], clear: ['a'] } } })).toBe(false)
  expect(camp({ moves: ['walk', 'walk'] })).toBe(false)
  expect(camp({ moves: ['burrow', 'breach'] })).toBe(true)
  expect(camp({ respawn: { after: 0.5, scope: 'body' } })).toBe(false)
  // HA15: a camp's return fades as a spawn row's `respawnWhen.fade`, 0 to 60 s
  expect(
    camp({ respawn: { after: 45, scope: 'body', away: 30, fade: 1.5 } }),
  ).toBe(true)
  expect(camp({ respawn: { after: 45, scope: 'body', fade: 61 } })).toBe(false)
  expect(camp({ respawn: { after: 45, scope: 'body', fade: -1 } })).toBe(false)
  const leash = (value: Json): boolean => safeParse(LeashSchema, value).success
  expect(leash({ radius: 20, mode: 'guard' })).toBe(false)
  expect(
    leash({ radius: 20, mode: 'return', guard: { damageTaken: 0.5 } }),
  ).toBe(false)
  expect(leash({ radius: 20, mode: 'reset' })).toBe(true)
  const budget = (value: Json): boolean =>
    safeParse(AttackBudgetSchema, { attackers: 2, ...value }).success
  expect(
    budget({
      bands: [
        { below: 6, attackers: 1 },
        { below: 4, attackers: 1 },
      ],
    }),
  ).toBe(false)
  expect(budget({ bands: [{ below: 4, attackers: 3 }] })).toBe(false)
  expect(budget({ ring: { inner: 8, outer: 6 } })).toBe(false)
  expect(safeParse(PopulationSchema, { windup: { min: 0 } }).success).toBe(
    false,
  )
  // Codex HA15 r1: the HD40 floor is stated whenever a population is; a kind cap is counted and inside the budget
  expect(safeParse(PopulationSchema, { seed: 1 }).success).toBe(false)
  expect(budget({ kinds: [{ kind: 'melee', attackers: 3 }] })).toBe(false)
  expect(
    budget({ counts: ['melee'], kinds: [{ kind: 'cast', attackers: 1 }] }),
  ).toBe(false)
  expect(budget({ from: 'strike' })).toBe(false)
  // A disc or ring stays inside the cell
  expect(camp({ area: { kind: 'disc', at: [240, 0], radius: 20 } })).toBe(false)
  expect(
    camp({ area: { kind: 'ring', at: [0, -240], inner: 2, outer: 11 } }),
  ).toBe(false)
  expect(camp({ group: 'swarm' })).toBe(false)
  expect(
    camp({
      shelter: {
        weather: [{ channel: 'rain', min: 0.6 }],
        tags: ['shelter'],
        reach: 60,
        back: 20,
      },
    }),
  ).toBe(true)
})

test('Codex HA15 r1: a camp names a declared quest stage, shelter tags and weather inside its range', (): void => {
  const errors = populationRules(
    {
      camps: [
        {
          ...PACK,
          when: {
            quest: { id: 'hunt', stage: 4 },
            weather: [{ channel: 'dust', min: 12 }],
          },
          shelter: {
            weather: [{ channel: 'fog', max: 3 }],
            tags: ['barn'],
            reach: 40,
          },
        },
        { ...PACK, id: 'other', when: { quest: { id: 'lost', stage: 1 } } },
      ],
      spawns: [],
    },
    CONTEXT,
  )
  expect(errors).toEqual([
    'camp ridge-wolves: quest hunt has no stage 4',
    'camp ridge-wolves shelter: weather band on fog is outside its range',
    'camp ridge-wolves: shelter tag barn is not declared',
    'camp other: quest lost is not declared',
  ])
})

test('the creatures section takes camps, a population, leashes and the new conditions', (): void => {
  const creatures = {
    brains: [],
    groups: [],
    spawns: [
      {
        id: 'warden',
        species: 'wolf',
        variant: 'grey',
        brain: null,
        strike: null,
        seed: 1,
        scale: 1,
        at: [0, 0, 0],
        yaw: 0,
        when: {
          phase: ['dusk', 'night'],
          weather: [{ channel: 'rain', min: 0.5 }],
        },
        leash: { radius: 25, mode: 'reset' },
      },
    ],
    camps: [PACK],
    population: { seed: 3, windup: { min: 0.5 } },
  }
  expect(safeParse(CreaturesSchema, creatures).success).toBe(true)
  expect(
    safeParse(CreaturesSchema, { ...creatures, camps: [PACK, PACK] }).success,
  ).toBe(false)
})

test('a camp and a condition name only what the file declares', (): void => {
  expect(populationRules({ camps: [PACK], spawns: [] }, CONTEXT)).toEqual([])
  const errors = populationRules(
    {
      camps: [
        {
          ...PACK,
          id: 'boss',
          species: 'wyrm',
          variants: ['grey'],
          rare: undefined as never,
          strike: 'claw',
          brain: 'roam',
          group: 'herd',
          mover: 'raft',
          moves: ['fly'],
          when: {
            weather: [{ channel: 'mist', min: 0.2 }],
            flags: { set: ['unknown'] },
          },
        } as Camp,
        { ...PACK, id: 'den-wolves', area: { kind: 'volume', volume: 'cave' } },
      ],
      spawns: [
        { id: 'owl', when: { time: 'night', night: false } },
        { id: 'lark', when: { time: 'day', phase: ['day'] } },
      ],
    },
    { ...CONTEXT, days: false, water: false },
  )
  expect(errors).toEqual([
    'creature spawn owl: time and night disagree',
    'creature spawn owl: a night or phase condition needs a world/days clock',
    'creature spawn lark: a condition names time or phases, not both',
    'creature spawn lark: a night or phase condition needs a world/days clock',
    'camp boss: wyrm has no variant grey',
    'camp boss: a flying camp needs a species with flight',
    'camp boss: brain roam is not declared',
    'camp boss: strike claw is not declared',
    'camp boss: mover raft is not declared',
    'camp boss: a spawn row already has this id',
    'camp boss: weather channel mist is not declared',
    'camp boss: flag unknown is not a declared quest flag',
    'camp den-wolves: volume cave is not a world/tags volume',
    'camp den-wolves: a night or phase condition needs a world/days clock',
    'camp den-wolves: a water depth condition needs a world/water body',
  ])
  const flier = populationRules(
    { camps: [{ ...PACK, moves: ['fly'] }], spawns: [] },
    CONTEXT,
  )
  expect(flier).toEqual([
    'camp ridge-wolves: a flying camp needs a species with flight',
  ])
})

test('HA15: a spawn row’s time becomes night beside it; twice is once; a file the format refuses is left alone', (): void => {
  const shard = shardOf(fixture.before.sections, fixture.before.index)
  expect(spawnNight.repairs?.(shard)).toBe(true)
  spawnNight.apply(shard)
  expect(shard.sections.get('actors/creatures')).toEqual(
    fixture.after.sections['actors/creatures'],
  )
  expect(spawnNight.repairs?.(shard)).toBe(false)
  const broken = structuredClone(fixture.before.sections) as Json
  ;(broken['actors/creatures'] as Json)['creatures'] = {
    ...((broken['actors/creatures'] as Json)['creatures'] as Json),
    extra: true,
  }
  expect(spawnNight.repairs?.(shardOf(broken))).toBe(false)
  // Codex HA15 r1: with no world/days clock a file keeps `time` (a host clock, or day), never a `night` it would refuse
  const clockless = structuredClone(fixture.before.sections) as Json
  delete clockless['world/days']
  expect(spawnNight.repairs?.(shardOf(clockless))).toBe(false)
  // Ten bytes under the cap before the step; the two `night` fields it writes take it past
  const used = [...Object.values(fixture.before.sections), { text: '' }].reduce(
    (sum: number, value: unknown): number =>
      sum + validationSourceBytes(value).length,
    0,
  )
  const huge = shardOf({
    ...fixture.before.sections,
    filler: {
      text: 'x'.repeat(SHARDFILE_ADMISSION_LIMITS.sourceBytes - used - 10),
    },
  })
  expect(
    fitsSourceBytes(
      huge,
      'actors/creatures',
      fixture.before.sections['actors/creatures'],
    ),
  ).toBe(true)
  expect(spawnNight.repairs?.(huge)).toBe(false)
})

test('HA15 deprecations: the time condition, the population files and the wildlife kind', (): void => {
  const used = deprecationsUsed({
    index: {
      files: [{ name: 'actors/roster.json' }],
      admission: { server: [{ name: 'server/habitat.json' }] },
    },
    sections: new Map<string, unknown>([
      ...Object.entries(fixture.before.sections),
      [
        'client/plan',
        { features: [{ kind: 'population.wildlife', file: 'a' }] },
      ],
    ]),
  }).map((row: Readonly<{ id: string }>): string => row.id)
  expect(used).toContain('creatures.spawn-time')
  expect(used).toContain('population.files')
  expect(used).toContain('population.wildlife')
})

test('Codex HA15 r2: references take any declared id; shelter has a reach', (): void => {
  const camp = (extra: Json): boolean =>
    safeParse(CampSchema, { ...PACK, ...extra }).success
  expect(camp({ area: { kind: 'volume', volume: 'covered_yard' } })).toBe(true)
  expect(camp({ variants: ['Grey'], strike: 'Bite' })).toBe(true)
  expect(
    camp({
      shelter: { weather: [{ channel: 'rain', min: 0.5 }], tags: ['shelter'] },
    }),
  ).toBe(false)
})

test('Codex HA15 r3: an empty condition holds always; a conditional camp fits the slots left', (): void => {
  const camps = [
    { ...PACK, id: 'a', count: { min: 6, max: 8 }, when: {} },
    { ...PACK, id: 'b', count: { min: 6, max: 8 }, when: { flags: {} } },
    { ...PACK, id: 'c', count: { min: 4, max: 4 }, when: { night: true } },
  ]
  const budget = (slots: number): string[] =>
    campBudgetErrors({
      camps,
      population: { slots, windup: { min: 0.3 } },
    } as unknown as Parameters<typeof campBudgetErrors>[0])
  expect(budget(10)).toEqual([
    'population slots below the bodies camps always hold',
    'a conditional camp past the slots the always-held camps leave',
  ])
  expect(budget(16)).toEqual([])
  expect(budget(15)).toEqual([
    'a conditional camp past the slots the always-held camps leave',
  ])
  expect(
    safeParse(CampSchema, {
      ...PACK,
      when: {
        quest: { id: 'Night_Hunt', stage: 0 },
        flags: { set: ['Found_Key'] },
      },
    }).success,
  ).toBe(true)
})
