// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA18 (G10, J486): boss, arena, tells. An encounter arena's leash is its `reset`; Wave 3 deleted the old
 * `bounds` with its `ha18-arena-reset` repair once no kept original or engine pin carried it.
 *
 * The one-zone boss hosts, page kinds and files (a room arena, an open-ground arena, timed encounters, elite entries,
 * a boss on its ground, a wake boss, roaming combat) hold one zone's fight in named files and programs a data step
 * cannot turn into rows. They are deprecated with no migration: the zone writes encounter rows and its fight's WASM
 * when it rebuilds (Z), and the D step deletes the words.
 */
import { pageWord } from './scene-page-deprecations.ts'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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
      'combat/encounters rows with scripted: true (the fight begins when its bound decision row says), the timing rules in that row’s WASM',
  }),
  bossWord('boss.elite-entries', {
    kinds: ['elite.construct', 'elite.entry'],
    files: [],
    hosts: [],
    replacement:
      'combat/encounters rows of kind elite; openings, poise and finishers in the reserved strike and species rules (HD34); the trick in the zone’s WASM on a brain hook',
  }),
]

export { BOSS_DEPRECATIONS }
