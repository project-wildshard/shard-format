// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA6 (G2), 0.110: a held painted clock's row stands. Before 0.110 `ha6-day-sky` wrote a painted look's
 * clock as a running `world/days` row even when the look held it (`hold: true`); from 0.110 it writes that row
 * `mode: 'fixed'`. A file it already repaired has its row, so `ha6-day-sky` never runs on it again. This step is its
 * own id so the chain id moves and every stored copy is migrated again (api `chain_copies`).
 *
 * It sets `mode: 'fixed'` only on the row `ha6-day-sky` wrote for that look: the clock the old step picked is the held
 * painted one, and `world/days` holds one row, the `day` row equal to that clock as the old step wrote it (with the
 * clock's own mode, if any), not yet `fixed`. A row the author changed, or a list the author added to, is left alone. An author's own lone row
 * written byte for byte as the old step would have is not told apart; it becomes fixed too, as the look holds its
 * clock. A same-version repair.
 */
import { DAY_ROW, oldClock, paintedRow } from './format-migration-day.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { validationSourceBytes } from './validationReceipt.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const NOT_FOUND = -1
const FIRST = 0
const ONE = 1
const FIXED = 'fixed'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The clock `ha6-day-sky` reads, when it is a held painted look's: the same pick the old step made (a keyed sky,
 *  then a toon day, then the painted clock). */
function heldClock(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const old = oldClock(shard)
  return old?.dome === 'none' && old.hold === true ? old.clock : undefined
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

/** Where the row the old step wrote for the held clock sits in `world/days`, or -1. The old step wrote only into an
 *  empty list, so the row is the only one; it kept the clock's own mode (absent or `running`), never `fixed`. */
function runningRowAt(shard: Readonly<MigratingShard>): number {
  const clock = heldClock(shard)
  const days = daysIn(shard.sections.get('world/days'))
  if (clock === undefined || days?.length !== ONE) {
    return NOT_FOUND
  }
  const [row] = days
  return isRecord(row) &&
    row['id'] === DAY_ROW &&
    row['mode'] !== FIXED &&
    sameJson(row, paintedRow(clock))
    ? FIRST
    : NOT_FOUND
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
