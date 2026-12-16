/**
 * HOST-AUDIT HA15 (G8, J486): creatures and spawns. A spawn row's day or night is the one world-phase read,
 * `when.night` or `when.phases`; Wave 3 deleted the old `when.time` with its `ha15-spawn-night` repair once no kept
 * original or engine pin carried it.
 *
 * The one-zone population files (rosters, elites, shelters, wildlife, placement and return files) are named JSON
 * files a data step cannot reach; they become `actors/creatures` camps when their shard rebuilds (Z).
 */
type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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
    id: 'population.files',
    path: 'the one-zone population named files: rosters, elites, shelters, wildlife and herds, placement, returns, habitat and population config (HOST-AUDIT HA15, G8)',
    since: CURRENT,
    replacement:
      'actors/creatures camps (an area, a species, a count, conditions, respawn and leash), population (seed, slots, the attack budget, a minimum wind-up) and schedule (the body scheduler: the hunt bands of a roster file)',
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

export { POPULATION_DEPRECATIONS }
