// HOST-AUDIT HA15 (lane ha15-3, 0.119): a species row may carry its kind's sim record, the species program's row, so an
// engine raises a body its population never boots (an encounter's riders, an arena guest) from the row, where a shard
// shipped the record in its own species book (`actors/sheep.json`).
import { expect, test } from 'vitest'

import { parseRows } from './rows.ts'

const HA15_SIM_RIDER = {
  id: 'species.fixture.rider',
  kind: 'rider',
  label: 'Rider',
  aggressive: true,
  blood: false,
  chargeDamage: 20,
  chargeSpeed: 13,
  lockable: true,
  tick: 'ai',
  walkSpeed: 8.5,
  sounds: { call: 'horse_snort', callEvery: [30, 70], hurt: 'horse_squeal' },
  variants: [
    {
      id: 'rider',
      label: 'Rider',
      rarity: 'rare',
      scale: [1, 1.04],
      weight: 1,
      hp: 70,
    },
    {
      id: 'captain',
      label: 'Captain',
      rarity: 'legendary',
      scale: [1.12, 1.12],
      weight: 0,
      hp: 800,
    },
  ],
} as const

const mods = {
  speed: 1,
  chargeDist: 1,
  damageTaken: 1,
  chargeDamage: 20,
  relentless: false,
}

/** One species row (the rider), with `sim` when given. */
function ha15SimRows(sim?: unknown): Record<string, unknown> {
  return {
    strikes: [],
    weather: [],
    days: [],
    looks: [],
    compendiums: [],
    loot: [],
    species: [
      {
        id: 'fixture.rider',
        kind: 'rider',
        label: 'Rider',
        aggressive: true,
        lockable: true,
        dims: {
          bodyY: 1.1,
          bodyHalfLen: 0.78,
          bodyRadius: 0.3,
          headRadius: 0.2,
          legLen: 1.08,
          feet: [],
          halfWidth: 0.27,
        },
        variants: [
          {
            id: 'rider',
            label: 'Rider',
            rarity: 'rare',
            weight: 1,
            scale: [1, 1.04],
            hp: 70,
            mods,
          },
          {
            id: 'captain',
            label: 'Captain',
            rarity: 'legendary',
            weight: 0,
            scale: [1.12, 1.12],
            hp: 800,
            mods,
          },
        ],
        ...(sim === undefined ? {} : { sim }),
      },
    ],
  }
}

test('HA15: a species row carries its sim record', (): void => {
  const rows = parseRows(ha15SimRows(HA15_SIM_RIDER))
  expect(rows.species[0]?.sim).toEqual(HA15_SIM_RIDER)
})

test('HA15: a row without a sim record parses as before', (): void => {
  const rows = parseRows(ha15SimRows())
  expect(rows.species[0]).not.toHaveProperty('sim')
})

test("HA15: the sim record is the row's own kind, raising only the row's variants", (): void => {
  expect((): unknown =>
    parseRows(ha15SimRows({ ...HA15_SIM_RIDER, kind: 'wolf' })),
  ).toThrow('species sim: fixture.rider')
  const ghost = {
    id: 'ghost',
    label: 'Ghost',
    weight: 0,
    rarity: 'rare',
    scale: [1, 1],
  }
  expect((): unknown =>
    parseRows(ha15SimRows({ ...HA15_SIM_RIDER, spawnOnly: [ghost] })),
  ).toThrow('species sim: fixture.rider')
  expect((): unknown =>
    parseRows(ha15SimRows({ ...HA15_SIM_RIDER, walkSpeed: 'fast' })),
  ).toThrow()
})
