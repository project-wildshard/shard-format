// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA18 (G10): the cross-section half of the fight fields (`boss-arena.ts`). An arena names a declared mover,
 * `world/tags` tags and an interior or cave page; a hazard a declared strike and tags; a phase declared strikes; and a
 * fight's least wind-up stands at or above the population's (HD40).
 */
import { safeParse } from 'valibot'

import { volumeTagsOf } from './body-rules.ts'
import { encounterFightRules } from './boss-arena.ts'
import { CreatureStrikesSchema } from './creatures.ts'
import { PlaceTagsSchema } from './place-tags.ts'
import { idsOf, tagsOf } from './population-rules.ts'
import { readScenePages } from './scene-pages.ts'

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
  })
}

export { shardEncounterFightRules }
