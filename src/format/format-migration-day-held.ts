// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA6 (G2), 0.110: a held painted clock's row stands. Before 0.110 `ha6-day-sky` wrote a painted look's
 * clock as a running `world/days` row even when the look held it (`hold: true`); from 0.110 it writes that row
 * `mode: 'fixed'`. A file it already repaired has its row, so `ha6-day-sky` never runs on it again. This step is its
 * own id so the chain id moves and every stored copy is migrated again (api `chain_copies`).
 *
 * It sets `mode: 'fixed'` only on the row `ha6-day-sky` wrote for that look: the `day` row equal to the look's clock
 * as the old step wrote it, with no `mode` of its own. A row the author changed is left alone. A same-version repair.
 */
import { DAY_ROW, paintedRow } from './format-migration-day.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { validationSourceBytes } from './validationReceipt.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const NOT_FOUND = -1
const FIXED = 'fixed'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The held painted look's clock, when the look holds one. */
function heldClock(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const painted = shard.sections.get('look/painted')
  const look = isRecord(painted) ? painted['look'] : undefined
  if (!isRecord(look) || look['hold'] !== true) {
    return undefined
  }
  const { clock } = look
  return isRecord(clock) ? clock : undefined
}

/** Whether two JSON values are the same, key order aside. */
function sameJson(left: unknown, right: unknown): boolean {
  const decoder = new TextDecoder()
  return (
    decoder.decode(validationSourceBytes(left)) ===
    decoder.decode(validationSourceBytes(right))
  )
}

/** `world/days`' row list in `section`, when it has one. */
function daysIn(section: unknown): unknown[] | undefined {
  const rows = isRecord(section) ? section['rows'] : undefined
  const days = isRecord(rows) ? rows['days'] : undefined
  return Array.isArray(days) ? days : undefined
}

/** Where the running row the old step wrote for the held clock sits in `world/days`, or -1. */
function runningRowAt(shard: Readonly<MigratingShard>): number {
  const clock = heldClock(shard)
  const days = daysIn(shard.sections.get('world/days'))
  if (clock === undefined || days === undefined) {
    return NOT_FOUND
  }
  const old = paintedRow(clock)
  return days.findIndex(
    (row: unknown): boolean =>
      isRecord(row) &&
      row['id'] === DAY_ROW &&
      row['mode'] === undefined &&
      sameJson(row, old),
  )
}

/** The `world/days` section with that row fixed, when it still fits the source byte cap. */
function fixedSection(shard: Readonly<MigratingShard>): unknown {
  const at = runningRowAt(shard)
  if (at === NOT_FOUND) {
    return undefined
  }
  const next: unknown = structuredClone(shard.sections.get('world/days'))
  const row: unknown = daysIn(next)?.[at]
  if (!isRecord(row)) {
    return undefined
  }
  row['mode'] = FIXED
  return fitsSourceBytes(shard, 'world/days', next) ? next : undefined
}

/** HA6 (0.110): the running row a held painted clock was given becomes `fixed`. */
const heldDay: FormatMigration = {
  id: 'ha6-held-day',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const next = fixedSection(shard)
    if (next !== undefined) {
      shard.sections.set('world/days', next)
    }
  },
  repairs: (shard: Readonly<MigratingShard>): boolean =>
    fixedSection(shard) !== undefined,
}

export { heldDay }
