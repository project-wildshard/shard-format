// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA10 (G4, J486): one water. A sea's `waves: true` meant the format's one lagoon swell (`WAVES`); the one
 * water says its swell as data (`swell`, `water-motion.ts`), which every reader (the drawn surface, a boat, a swimmer)
 * shares. This step writes that swell on a sea that says `waves: true` and has none.
 *
 * It fills, never moves: `waves` stays until HA10's delete step (D), so an engine that still reads the flag rides the
 * same swell. A same-version repair: it writes what format 0.1.0.6 admits and runs on any file that still lacks it.
 */
import { fitsSourceBytes } from './format-migration-fit.ts'
import { LAGOON_SWELL } from './water-motion.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const SECTION = 'world/water'
const NONE = 0

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The seas in `world/water` that say `waves: true` and carry no swell. */
function bareSeas(shard: Readonly<MigratingShard>): JsonRecord[] {
  const section = shard.sections.get(SECTION)
  const rows = isRecord(section) ? section['water'] : undefined
  return (Array.isArray(rows) ? rows : []).filter(
    (row: unknown): row is JsonRecord =>
      isRecord(row) &&
      row['kind'] === 'sea' &&
      row['waves'] === true &&
      row['swell'] === undefined,
  )
}

/** The section with every bare sea's swell written, when there is one and the file still fits the source byte cap (the
 *  byte-cap fix); undefined otherwise. */
function swelled(shard: Readonly<MigratingShard>): unknown {
  if (bareSeas(shard).length === NONE) {
    return undefined
  }
  const next = structuredClone(shard.sections.get(SECTION))
  for (const sea of bareSeas({
    ...shard,
    sections: new Map([[SECTION, next]]),
  })) {
    sea['swell'] = structuredClone(LAGOON_SWELL)
  }
  return fitsSourceBytes(shard, SECTION, next) ? next : undefined
}

/** HA10: a sea's `waves: true` gains the swell it meant. */
const seaSwell: FormatMigration = {
  id: 'ha10-sea-swell',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const next = swelled(shard)
    if (next !== undefined) {
      shard.sections.set(SECTION, next)
    }
  },
  repairs: (shard: MigratingShard): boolean => swelled(shard) !== undefined,
}

/** A deprecated water word: where it is and whether a file carries it. */
interface WaterDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string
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
    migration: 'ha10-sea-swell',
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

export { seaSwell, WATER_DEPRECATIONS }
