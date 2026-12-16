// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA7 (G5, lane ha7-5): a `look/toon` section's rest has its homes on `look/look`: `look.style.fog`,
 * `look.style.shadows`, `look.ground` and `look.backdrop` (`look-world-rows.ts`). Its light is already the style's
 * toon preset (`ha7-look-style`) and its day the first `world/days` row (`ha6-day-sky`).
 *
 * It fills, never moves: the rows are written only while the section names no light, the look's style is the toon
 * preset and names no fog or shadows, the look names no ground or backdrop, and the first `world/days` row draws the
 * toon sky; the section stays until HA7's delete step (D). A same-version repair: format 0.118 admits the rows.
 * `affects: []`: the engine draws the same section from either home (the engine's ha7-5 test).
 */
import { fitsSourceBytes } from './format-migration-fit.ts'
import { drawsToonDome } from './look-day-rules.ts'
import { toonLookRows } from './look-world-rows.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const LOOK = 'look/look'
const TOON = 'look/toon'
const FIRST = 0

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function recordAt(value: unknown, key: string): JsonRecord | undefined {
  const inner = isRecord(value) ? value[key] : undefined
  return isRecord(inner) ? inner : undefined
}

/** The first `world/days` row. */
function firstDay(shard: Readonly<MigratingShard>): unknown {
  const days = recordAt(shard.sections.get('world/days'), 'rows')?.['days']
  return Array.isArray(days) ? days[FIRST] : undefined
}

/** Whether the look is free for the rows: a toon style with no fog or shadows, and no ground or backdrop. */
function free(look: JsonRecord | undefined): look is JsonRecord {
  const style = recordAt(look, 'style')
  return (
    look !== undefined &&
    style !== undefined &&
    recordAt(style, 'lighting')?.['preset'] === 'toon' &&
    style['fog'] === undefined &&
    style['shadows'] === undefined &&
    look['ground'] === undefined &&
    look['backdrop'] === undefined
  )
}

/** The look with the section's rows, when the look holds none of them yet and `look/look` still fits the source cap. */
function filled(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(LOOK)
  const look = recordAt(section, 'look')
  const rows =
    free(look) && drawsToonDome(firstDay(shard))
      ? toonLookRows(shard.sections.get(TOON))
      : undefined
  if (rows === undefined || look === undefined || !isRecord(section)) {
    return undefined
  }
  const next = {
    ...look,
    style: { ...recordAt(look, 'style'), fog: rows.fog, shadows: rows.shadows },
    ground: rows.ground,
    backdrop: rows.backdrop,
  }
  return fitsSourceBytes(shard, LOOK, { ...section, look: next })
    ? next
    : undefined
}

/** HA7: a `look/toon` section's fog, shadows, ground and sky become `look/look` rows. */
const toonRows: FormatMigration = {
  id: 'ha7-toon',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const next = filled(shard)
    const section = shard.sections.get(LOOK)
    if (next !== undefined && isRecord(section)) {
      section['look'] = next
    }
  },
  repairs: (shard: MigratingShard): boolean => filled(shard) !== undefined,
}

/** HA7: the toon section the rows replace (deleted at HA7's D step). */
const TOON_DEPRECATIONS: readonly Readonly<{
  id: string
  path: string
  since: string
  replacement: string
  migration: string
  uses: (shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>) => boolean
}>[] = [
  {
    id: 'look.toon-section',
    path: 'section look/toon (HOST-AUDIT HA7, G5)',
    since: CURRENT,
    replacement:
      "look/look look.style.fog and look.style.shadows, look.ground and look.backdrop (its light the style's toon preset, its day the first world/days row)",
    migration: 'ha7-toon',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => shard.sections.has(TOON),
  },
]

export { TOON_DEPRECATIONS, toonRows }
