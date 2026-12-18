/** HOST-AUDIT HA10: the sea `waves` flag the swell replaces. Each is a deprecation: both validators warn on it and the corpus counts
 *  its kept users. The chain step that wrote the new shape went with the chain in 0.122.0. */

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const SECTION = 'world/water'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A deprecated water word: where it is and whether a file carries it. */
interface WaterDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: undefined
  readonly uses: (
    shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** HA10: the sea's swell flag, which the swell replaces (deleted at HA10's D step). */
const WATER_DEPRECATIONS: readonly WaterDeprecation[] = [
  {
    id: 'water.sea-waves',
    path: 'world/water sea row waves (HOST-AUDIT HA10, G4)',
    since: CURRENT,
    replacement: 'the sea row swell: its waves as data',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const section = shard.sections.get(SECTION)
      const rows = isRecord(section) ? section['water'] : undefined
      return (
        Array.isArray(rows) &&
        rows.some(
          (row: unknown): boolean =>
            isRecord(row) && row['kind'] === 'sea' && row['waves'] === true,
        )
      )
    },
  },
]

export { WATER_DEPRECATIONS }
