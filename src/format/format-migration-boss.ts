// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA18 (G10, J486): boss, arena, tells. An encounter arena's `bounds` (`room`, `open`) is read as the
 * leash `reset` (`left`, `drawn`). It fills, never moves: `bounds` stays beside `reset` until HA18's delete step (D),
 * since the engine reads `bounds` until E reads `reset`. A same-version repair: it writes what format 0.1.0.6 admits
 * and runs on any file whose arenas still lack it.
 *
 * The one-zone boss hosts, page kinds and files (a room arena, an open-ground arena, timed encounters, elite entries,
 * a boss on its ground, a wake boss, roaming combat) hold one zone's fight in named files and programs a data step
 * cannot turn into rows. They are deprecated with no migration: the zone writes encounter rows and its fight's WASM
 * when it rebuilds (Z), and the D step deletes the words.
 */
import { safeParse } from 'valibot'

import { RESET_OF } from './boss-arena.ts'
import { EncountersSchema } from './encounters.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { pageWord } from './scene-page-deprecations.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const SECTION = 'combat/encounters'
const RESETS: Readonly<Record<string, string>> = RESET_OF

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The encounter rows of a `combat/encounters` section value. */
function encountersOf(section: unknown): unknown[] {
  const rows = isRecord(section) ? section['encounters'] : undefined
  return Array.isArray(rows) ? rows : []
}

/** An encounter's arena, when it has one. */
function arenaOf(encounter: unknown): JsonRecord | undefined {
  const arena = isRecord(encounter) ? encounter['arena'] : undefined
  return isRecord(arena) ? arena : undefined
}

/** Whether an arena still names only `bounds`. */
function needsReset(encounter: unknown): boolean {
  const arena = arenaOf(encounter)
  return (
    arena !== undefined &&
    typeof arena['bounds'] === 'string' &&
    Object.hasOwn(RESETS, arena['bounds']) &&
    arena['reset'] === undefined
  )
}

/** The section with each `bounds` read as `reset` beside it, when it still admits and fits the source byte cap;
 *  undefined when there is nothing to write. */
function filledSection(shard: Readonly<MigratingShard>): unknown {
  const section = shard.sections.get(SECTION)
  if (!encountersOf(section).some((row: unknown): boolean => needsReset(row))) {
    return undefined
  }
  const next: unknown = structuredClone(section)
  for (const row of encountersOf(next)) {
    const arena = arenaOf(row)
    if (needsReset(row) && arena !== undefined) {
      arena['reset'] = RESETS[String(arena['bounds'])]
    }
  }
  const rows = isRecord(next) ? next['encounters'] : undefined
  return safeParse(EncountersSchema, rows).success &&
    fitsSourceBytes(shard, SECTION, next)
    ? next
    : undefined
}

/** HA18: an arena's `bounds` read as its leash `reset`. */
const arenaReset: FormatMigration = {
  id: 'ha18-arena-reset',
  to: CURRENT,
  touches: 'data',
  // The engine reads `bounds` until E reads `reset`: the cook's preparation stays good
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

/** Whether a server family section stands a host of these names. */
function standsHost(
  sections: ReadonlyMap<string, unknown>,
  hosts: ReadonlySet<string>,
): boolean {
  const family = sections.get('server/boss')
  const rows = isRecord(family) ? family['hosts'] : undefined
  return (
    Array.isArray(rows) &&
    rows.some(
      (row: unknown): boolean =>
        isRecord(row) &&
        typeof row['host'] === 'string' &&
        hosts.has(row['host']),
    )
  )
}

/** A boss word: page kinds and named files (`pageWord`), or a host the `server/boss` family stands. */
function bossWord(
  id: string,
  words: Readonly<{
    kinds: readonly string[]
    files: readonly string[]
    hosts: readonly string[]
    replacement: string
  }>,
): ReturnType<typeof pageWord> {
  const base = pageWord(id, {
    kinds: words.kinds,
    files: words.files,
    row: 'HA18, G10',
    replacement: words.replacement,
  })
  const hosts = new Set(words.hosts)
  return {
    ...base,
    path: `${base.path}, server/boss hosts ${words.hosts.join(', ') || '(none)'}`,
    uses: (
      shard: Readonly<{
        index: unknown
        sections: ReadonlyMap<string, unknown>
      }>,
    ): boolean => base.uses(shard) || standsHost(shard.sections, hosts),
  }
}

const FIGHT_ROWS =
  "combat/encounters rows (an arena's kind and reset, resume, persist, grace, windup, hazards, phase moves, modifiers); the fight's own rules in the zone's WASM on the encounter's decision row"

/** HA18: the words the fight fields replace (deleted at HA18's delete step). */
const BOSS_DEPRECATIONS: readonly ReturnType<typeof pageWord>[] = [
  {
    id: 'encounters.arena-bounds',
    path: 'combat/encounters encounters[].arena.bounds (HOST-AUDIT HA18, G10)',
    since: CURRENT,
    replacement:
      'arena.reset: left (was room) or drawn (was open), with a leash',
    migration: 'ha18-arena-reset',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean =>
      encountersOf(shard.sections.get(SECTION)).some(
        (row: unknown): boolean => arenaOf(row)?.['bounds'] !== undefined,
      ),
  },
  bossWord('boss.arena-hosts', {
    kinds: ['arena-room.entry'],
    files: ['combat/room-entry.json'],
    hosts: ['boss.arena', 'boss.open-arena'],
    replacement: FIGHT_ROWS,
  }),
  bossWord('boss.ground', {
    kinds: [],
    files: ['quests/wake-boss.json', 'combat/roaming.json'],
    hosts: ['boss.ground'],
    replacement: FIGHT_ROWS,
  }),
  bossWord('boss.timed', {
    kinds: ['timed.encounters'],
    files: ['combat/timed-encounters.json'],
    hosts: [],
    replacement:
      'combat/encounters rows; a scripted start (a timed fight begun by a decision row) waits on the next format and engine step (HA18 E), its timing rules in WASM',
  }),
  bossWord('boss.elite-entries', {
    kinds: ['elite.construct', 'elite.entry'],
    files: [],
    hosts: [],
    replacement:
      'combat/encounters rows of kind elite; openings, poise and finishers in the reserved strike and species rules (HD34); the trick in the zone’s WASM on a brain hook',
  }),
]

export { BOSS_DEPRECATIONS, arenaReset }
