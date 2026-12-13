// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA18 (G10): the cross-section half of the fight fields (`boss-arena.ts`). An arena names a declared mover,
 * `world/tags` tags and an interior or cave page; a hazard a declared strike and tags; a phase declared strikes; and a
 * fight's least wind-up stands at or above the population's (HD40).
 */
import {
  finite,
  maxValue,
  minValue,
  number,
  pipe,
  safeParse,
  strictObject,
  tuple,
} from 'valibot'

import { volumeTagsOf } from './body-rules.ts'
import { encounterFightRules } from './boss-arena.ts'
import { CreatureStrikesSchema } from './creatures.ts'
import { PlaceTagsSchema } from './place-tags.ts'
import { idsOf, tagsOf } from './population-rules.ts'
import { readScenePages } from './scene-pages.ts'

import type { BrainProgram } from './encounter-brain.ts'
import type { ScenePage } from './scene-pages.ts'
import type { Shardfile } from './shardSchema.ts'

/** The `world/pages` page kinds by id, or undefined when this check holds no sections. */
function pagesOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlyMap<string, string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const pages = readScenePages(sections.get('world/pages'))?.pages ?? []
  return new Map(
    pages.map((page: Readonly<ScenePage>): [string, string] => [
      page.id,
      page.kind,
    ]),
  )
}

/** The `world/tags` point ids, or undefined when this check holds no sections. */
function pointsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  const points = parsed.success ? (parsed.output.points ?? []) : []
  return idsOf(points)
}

/** Codex HA18 r1: `combat/strikes` and the native `actors/strikes`, as the decision registry reads them. */
function strikesOf(
  shard: Readonly<Shardfile>,
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> {
  const native = safeParse(
    CreatureStrikesSchema,
    sections?.get('actors/strikes'),
  )
  return new Set([
    ...idsOf(shard.rows.strikes),
    ...(native.success ? idsOf(native.output) : []),
  ])
}

/** A raw record's field, or undefined. */
function fieldOf(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? Reflect.get(value, key)
    : undefined
}

/** The actor ids a raw decision row names. */
function actorsOf(row: unknown): string[] {
  const actors = fieldOf(row, 'actors')
  return typeof actors === 'object' && actors !== null
    ? Object.values(actors).filter(
        (actor: unknown): actor is string => typeof actor === 'string',
      )
    : []
}

/** Codex HA18 r3: engine refuses any row bound to an encounter that does not own its actor, so each row must. */
function ownedBy(
  before: ReadonlySet<string> | undefined,
  named: readonly string[],
): Set<string> {
  return new Set(
    before === undefined
      ? named
      : named.filter((actor: string): boolean => before.has(actor)),
  )
}

/** The actor ids every `sim/scripts` decision row bound to each encounter name names, or undefined when the section is not in
 *  hand (a worker, or an SDK project before its scripts compile). Read raw: the rows' own schema runs in their check. */
function boundOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlyMap<string, ReadonlySet<string>> | undefined {
  const rows: unknown = sections?.get('sim/scripts')
  if (!Array.isArray(rows)) {
    return undefined
  }
  const bound = new Map<string, Set<string>>()
  for (const row of rows) {
    const encounter = fieldOf(fieldOf(row, 'binding'), 'encounter')
    if (typeof encounter === 'string') {
      bound.set(encounter, ownedBy(bound.get(encounter), actorsOf(row)))
    }
  }
  return bound
}

/** HA18 (0.113): one `actors/return-scripts` module row by its id, if it has one: its ABI, lane, pages and I/O bytes. */
function programOf(row: unknown): [string, BrainProgram] | undefined {
  const id = fieldOf(row, 'id')
  if (typeof id !== 'string') {
    return undefined
  }
  return [
    id,
    {
      abi: fieldOf(row, 'abi'),
      lane: fieldOf(row, 'lane'),
      pages: fieldOf(row, 'pages'),
      ioBytes: fieldOf(row, 'ioBytes'),
    },
  ]
}

/** HA18 (0.113): the `actors/return-scripts` rows a brain may name, by id, with their v2 projection's names. */
function programsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlyMap<string, BrainProgram> | undefined {
  const rows: unknown = sections?.get('actors/return-scripts')
  if (!Array.isArray(rows)) {
    return undefined
  }
  const programs = new Map<string, BrainProgram>()
  for (const row of rows) {
    const entry = programOf(row)
    if (entry !== undefined) {
      programs.set(...entry)
    }
  }
  return programs
}

/** Codex HA18 r2: a whole product holds every section it ships, so one with no `sim/scripts` binds no fight. */
function wholeProductScriptRules(
  shard: Readonly<Pick<Shardfile, 'encounters'>>,
  sections: ReadonlyMap<string, unknown>,
): string[] {
  return sections.has('sim/scripts')
    ? []
    : shard.encounters
        .filter((row): boolean => row.scripted ?? false)
        .map(
          (row): string =>
            `encounter ${row.id} is scripted: a sim/scripts decision row binds it and names its actor`,
        )
}

/** The yaw a post faces when it names none (the engine's waypoint reader). */
const POST_YAW = 0
const COORD_LIMIT = 250
/** HA29 D: the bounds the deleted encounter `respawn` held (a point inside the cell, a finite yaw); the engine hands
 *  the post's pose to the fight as its retry place, so a post at a point keeps them. */
const coord = pipe(
  number(),
  finite(),
  minValue(-COORD_LIMIT),
  maxValue(COORD_LIMIT),
)
const RetryPose = strictObject({
  at: tuple([coord, coord, coord]),
  yaw: pipe(number(), finite()),
})

/** Codex r2/r3: a post at a point is an encounter's retry place (the engine hands the fight its pose), so it keeps
 *  the old field's bounds; a post on a `world/tags` place resolves at run. */
function postBoundsRules(
  row: Readonly<Shardfile['encounters'][number]>,
  post: unknown,
): string[] {
  const at: unknown = fieldOf(post, 'at')
  if (at === undefined) {
    return []
  }
  const respawn = { at, yaw: fieldOf(post, 'yaw') ?? POST_YAW }
  return safeParse(RetryPose, respawn).success
    ? []
    : [
        `encounter ${row.id}: its respawn post ${String(fieldOf(post, 'id'))} lies outside an encounter's respawn bounds`,
      ]
}

/** HOST-AUDIT HA29: an encounter that names no `respawn` retries at the `world/waypoints` respawn post naming it, so a
 *  whole product that ships one carries that post. */
function wholeProductRespawnRules(
  shard: Readonly<Pick<Shardfile, 'encounters'>>,
  sections: ReadonlyMap<string, unknown>,
): string[] {
  const posts: unknown = fieldOf(sections.get('world/waypoints'), 'posts')
  const respawns: readonly unknown[] = (
    Array.isArray(posts) ? posts : []
  ).filter((post: unknown): boolean => fieldOf(post, 'kind') === 'respawn')
  // HA29 D: no encounter names its own `respawn`, so every one needs its post
  return shard.encounters.flatMap((row): string[] => {
    const named = respawns.filter(
      (post: unknown): boolean => fieldOf(post, 'encounter') === row.id,
    )
    const [post, second] = named
    if (post === undefined) {
      return [
        `encounter ${row.id} names no respawn: a world/waypoints respawn post names it`,
      ]
    }
    // Codex r2: the engine takes the first post, so a second would make the order matter
    if (second !== undefined) {
      return [
        `encounter ${row.id}: ${String(named.length)} world/waypoints respawn posts name it, one may`,
      ]
    }
    return postBoundsRules(row, post)
  })
}

/** HA18's rules over a whole file. */
function shardEncounterFightRules(
  shard: Readonly<Shardfile>,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  return encounterFightRules(shard.encounters, {
    strikes: strikesOf(shard, sections),
    // Codex HA18 r1: an arena rides a native mover, as a mount's deck does
    movers: idsOf(
      shard.movers.filter(
        (mover: Readonly<{ execution?: string }>): boolean =>
          mover.execution === 'native',
      ),
    ),
    points: pointsOf(sections),
    volumeTags: volumeTagsOf(sections),
    pages: pagesOf(sections),
    tags: tagsOf(sections),
    windup: shard.creatures.population?.windup.min,
    bound: boundOf(sections),
    programs: programsOf(sections),
  })
}

export {
  boundOf,
  shardEncounterFightRules,
  wholeProductRespawnRules,
  wholeProductScriptRules,
}
