// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA15 (G8, J486): creatures and spawns. A spawn row's `when.time` (`day` or `night`) becomes the one
 * world-phase read, `when.night` (`world/days`' own `night` phases decide which phases are night, as `time` read
 * them). It fills, never moves: `time` stays beside `night` until HA15's delete step (D), since the engine reads
 * `time` until E reads `night`. A same-version repair: it writes what format 0.1.0.6 admits and runs on any file
 * whose spawn rows still lack it.
 *
 * The one-zone population files (rosters, elites, shelters, wildlife, placement and return files) are named JSON
 * files a data step cannot reach; they become `actors/creatures` camps when their shard rebuilds (Z).
 */
import { safeParse } from 'valibot'

import { CreaturesSchema } from './creatures.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const NONE = 0
const SECTION = 'actors/creatures'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The spawn rows of an `actors/creatures` section value. */
function spawnsOf(section: unknown): unknown[] {
  const creatures = isRecord(section) ? section['creatures'] : undefined
  const spawns = isRecord(creatures) ? creatures['spawns'] : undefined
  return Array.isArray(spawns) ? spawns : []
}

/** Whether a spawn row's condition still names only `time`. */
function needsNight(spawn: unknown): boolean {
  const when = isRecord(spawn) ? spawn['when'] : undefined
  return (
    isRecord(when) &&
    (when['time'] === 'day' || when['time'] === 'night') &&
    when['night'] === undefined &&
    when['phase'] === undefined
  )
}

/** Whether `world/days` declares a clock row: `night` reads it, and a file without one keeps `time` (a host clock, or
 *  day when there is none; Codex HA15 r1). */
function hasDayClock(shard: Readonly<MigratingShard>): boolean {
  const section = shard.sections.get('world/days')
  const rows = isRecord(section) ? section['rows'] : undefined
  const days = isRecord(rows) ? rows['days'] : undefined
  return Array.isArray(days) && days.length > NONE
}

/** The section with each `time` condition read as `night` beside it, when the format admits it and the file still fits
 *  the source byte cap; undefined when there is nothing to write. */
function filledSection(shard: Readonly<MigratingShard>): unknown {
  const section = shard.sections.get(SECTION)
  if (
    !hasDayClock(shard) ||
    !spawnsOf(section).some((spawn: unknown): boolean => needsNight(spawn))
  ) {
    return undefined
  }
  const next: unknown = structuredClone(section)
  for (const spawn of spawnsOf(next)) {
    if (needsNight(spawn) && isRecord(spawn) && isRecord(spawn['when'])) {
      spawn['when']['night'] = spawn['when']['time'] === 'night'
    }
  }
  const creatures = isRecord(next) ? next['creatures'] : undefined
  return safeParse(CreaturesSchema, creatures).success &&
    fitsSourceBytes(shard, SECTION, next)
    ? next
    : undefined
}

/** HA15: a spawn row's `time` read as the world-phase read's `night`. */
const spawnNight: FormatMigration = {
  id: 'ha15-spawn-night',
  to: CURRENT,
  touches: 'data',
  // The engine reads `time` until E reads `night`: the cook's preparation stays good
  affects: [],
  apply: (shard: MigratingShard): void => {
    const next = filledSection(shard)
    if (next !== undefined) {
      shard.sections.set(SECTION, next)
    }
  },
  repairs: (shard: Readonly<MigratingShard>): boolean =>
    filledSection(shard) !== undefined,
}

/** A deprecated population word: where it is and whether a file carries it. */
interface PopulationDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** The one-zone population named files: each becomes `actors/creatures` camps when its shard rebuilds. */
const POPULATION_FILES: ReadonlySet<string> = new Set([
  'actors/roster.json',
  'actors/elites.json',
  'actors/shelter.json',
  'actors/wildlife.json',
  'actors/sheep.json',
  'sim/population-metadata.json',
  'sim/enemy-placement.json',
  'sim/returns.json',
  'server/habitat.json',
  'server/population.json',
  'look/creature-looks.json',
  'poses/monkey.json',
  'sim/taming-poses.json',
])

/** Whether a listed row (a named file or a server file) is one of the population files. */
function namesPopulationFile(rows: unknown): boolean {
  return (
    Array.isArray(rows) &&
    rows.some(
      (row: unknown): boolean =>
        isRecord(row) &&
        typeof row['name'] === 'string' &&
        POPULATION_FILES.has(row['name']),
    )
  )
}

/** Whether a client or server plan lists a feature of `kind`. */
function plansKind(
  shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  kind: string,
): boolean {
  return ['client/plan', 'server/plan'].some((name: string): boolean => {
    const plan = shard.sections.get(name)
    const features = isRecord(plan) ? plan['features'] : undefined
    return (
      Array.isArray(features) &&
      features.some(
        (row: unknown): boolean => isRecord(row) && row['kind'] === kind,
      )
    )
  })
}

/** HA15: the words the population replaces (deleted at HA15's delete step). */
const POPULATION_DEPRECATIONS: readonly PopulationDeprecation[] = [
  {
    id: 'creatures.spawn-time',
    path: 'actors/creatures spawns[].when.time (HOST-AUDIT HA15, G8)',
    since: CURRENT,
    replacement:
      'when.night (the one world-phase read) or when.phase (day phases)',
    migration: 'ha15-spawn-night',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean =>
      spawnsOf(shard.sections.get(SECTION)).some((spawn: unknown): boolean => {
        const when = isRecord(spawn) ? spawn['when'] : undefined
        return isRecord(when) && when['time'] !== undefined
      }),
  },
  {
    id: 'population.files',
    path: 'the one-zone population named files: rosters, elites, shelters, wildlife and herds, placement, returns, habitat and population config (HOST-AUDIT HA15, G8)',
    since: CURRENT,
    replacement:
      'actors/creatures camps (an area, a species, a count, conditions, respawn and leash) and population (seed, slots, the attack budget, a minimum wind-up)',
    migration: undefined,
    uses: (shard: Readonly<{ index: unknown }>): boolean => {
      const { index } = shard
      const admission = isRecord(index) ? index['admission'] : undefined
      return (
        (isRecord(index) && namesPopulationFile(index['files'])) ||
        (isRecord(admission) && namesPopulationFile(admission['server']))
      )
    },
  },
  {
    id: 'population.wildlife',
    path: 'the client/plan kind population.wildlife (HOST-AUDIT HA15, G8)',
    since: CURRENT,
    replacement:
      'actors/creatures camps with group brains (packs, herds, flocks)',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => plansKind(shard, 'population.wildlife'),
  },
]

export { POPULATION_DEPRECATIONS, spawnNight }
