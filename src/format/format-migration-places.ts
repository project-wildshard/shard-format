// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA29 (G26 with G21, J486): where a player comes back is `world/waypoints`' posts. A shard whose start is
 * `world/spawn`, and whose encounters say where a fallen fighter stands up (`combat/encounters` rows' `respawn`),
 * gets the same places as posts: the start as the start respawn post, each encounter's as a respawn post for that
 * encounter.
 *
 * It fills, never moves: the posts are written only while the file has no `world/waypoints`, and only when the format
 * admits them; `world/spawn` and the encounter `respawn` stay until HA29's delete step (D), so an engine that still
 * reads them puts players where it did. A same-version repair: it writes what format 0.1.0.6 admits and runs on any
 * file that still lacks the posts. Boss profiles' and arena rooms' respawn poses live in named files the chain does
 * not reach; those shards write their posts when they rebuild.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { WaypointsSchema } from './waypoints.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const SECTION = 'world/waypoints'
const START = 'start'
const SCHEMA = `wildshard:${SECTION}@1`
const NONE = 0

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const HALF_TURN = Math.PI
const FULL_TURN = HALF_TURN + HALF_TURN

/** A yaw in radians folded into one turn about zero (the same facing; old yaws were any finite number). */
function turned(yaw: unknown): unknown {
  return typeof yaw === 'number'
    ? yaw - FULL_TURN * Math.round(yaw / FULL_TURN)
    : yaw
}

/** The start post `world/spawn` stands for. */
function startPost(shard: Readonly<MigratingShard>): JsonRecord[] {
  const section = shard.sections.get('world/spawn')
  const spawn = isRecord(section) ? section['spawn'] : undefined
  if (!isRecord(spawn)) {
    return []
  }
  return [
    {
      id: START,
      kind: 'respawn',
      at: [spawn['x'], spawn['y'], spawn['z']],
      yaw: turned(spawn['yaw']),
      start: true,
    },
  ]
}

/** Each encounter's respawn as a respawn post for that encounter. */
function encounterPosts(shard: Readonly<MigratingShard>): JsonRecord[] {
  const section = shard.sections.get('combat/encounters')
  const rows = isRecord(section) ? section['encounters'] : undefined
  return (Array.isArray(rows) ? rows : []).flatMap(
    (row: unknown): JsonRecord[] => {
      const respawn = isRecord(row) ? row['respawn'] : undefined
      if (
        !isRecord(row) ||
        !isRecord(respawn) ||
        typeof row['id'] !== 'string'
      ) {
        return []
      }
      return [
        {
          id: `${row['id']}.respawn`,
          kind: 'respawn',
          at: respawn['at'],
          yaw: turned(respawn['yaw']),
          encounter: row['id'],
        },
      ]
    },
  )
}

/** The posts the old places stand for, when the format admits them. */
function postsOf(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const start = startPost(shard)
  // An encounter respawn the format refuses (its id too long, say) stays behind alone; the rest still move.
  const fits = (post: JsonRecord): boolean =>
    safeParse(WaypointsSchema, { posts: [...start, post] }).success
  const posts = [
    ...start,
    ...encounterPosts(shard).filter((post: JsonRecord): boolean => fits(post)),
  ]
  const section = { posts }
  // The byte-cap fix: the new section is written only while the file still fits
  return posts.length > NONE &&
    safeParse(WaypointsSchema, section).success &&
    fitsSourceBytes(shard, SECTION, section)
    ? section
    : undefined
}

/** Whether any encounter row still names its own `respawn` (deleted at HA29's D step). */
function namesRespawn(shard: Readonly<MigratingShard>): boolean {
  const section = shard.sections.get('combat/encounters')
  const rows = isRecord(section) ? section['encounters'] : undefined
  return (
    Array.isArray(rows) &&
    rows.some(
      (row: unknown): boolean => isRecord(row) && row['respawn'] !== undefined,
    )
  )
}

/** HA29: the old start and encounter respawns become `world/waypoints` posts, and (HA29 D) the encounter rows lose
 *  their `respawn`, which the format no longer admits; a respawn whose post the format refuses is dropped with it. */
const spawnPosts: FormatMigration = {
  id: 'ha29-spawn-posts',
  to: CURRENT,
  /** 2 (format 0.113, HA29 D): the step also strips each row's `respawn`, so 0.112's copies run again. */
  revision: 2,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const section = shard.sections.has(SECTION) ? undefined : postsOf(shard)
    const rows: unknown = shard.index['sections']
    if (section !== undefined && Array.isArray(rows)) {
      shard.sections.set(SECTION, section)
      // The new section's index row; the rebuild writes its bytes and hash.
      rows.push({
        name: SECTION,
        path: `sections/${SECTION}.json`,
        schema: SCHEMA,
        hash: '',
        bytes: NONE,
      })
    }
    const fights = shard.sections.get('combat/encounters')
    const rows2 = isRecord(fights) ? fights['encounters'] : undefined
    for (const row of Array.isArray(rows2) ? rows2 : []) {
      if (isRecord(row)) {
        delete row['respawn']
      }
    }
  },
  repairs: (shard: MigratingShard): boolean =>
    namesRespawn(shard) ||
    (Array.isArray(shard.index['sections']) &&
      !shard.sections.has(SECTION) &&
      postsOf(shard) !== undefined),
}

/** A deprecated place word: where it is and whether a file carries it. */
interface PlaceDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string
  readonly uses: (
    shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** HA29 D: the encounter `respawn` is deleted (no engine-pinned head names one since Brasscap r22), so no place word is
 *  deprecated now. `world/spawn` is not deprecated yet: every product carries it (the format defaults it), so it goes when
 *  the SDK writes the start post instead. */
const PLACE_DEPRECATIONS: readonly PlaceDeprecation[] = []

export { PLACE_DEPRECATIONS, spawnPosts }
