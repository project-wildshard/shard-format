/**
 * HOST-AUDIT HA17: the roads a mount's `roads` tag names. The `world/tags` links carrying a tag, in declared order, chain
 * into lines (a link from the last one's end extends it), between world points only (a point riding a mover or piece is
 * in that frame, not the world's); the engine's reins read them the same way (`taggedRoads`).
 */
import { safeParse } from 'valibot'

import { PlaceTagsSchema } from './place-tags.ts'

/** The shortest road the reins can steer on, in metres: they look 5 m ahead and want 3 m more road beyond
 *  (engine `roadSteer`). */
const LEAST_ROAD = 8
type Link = Readonly<{ from: string; to: string; tags?: readonly string[] }>
type Spot = Readonly<{ east: number; north: number }>
type Ground = ReadonlyMap<string, Spot>

/** The world points by id, on the ground: a point riding a mover or piece is left out. */
function groundOf(
  points: readonly Readonly<{
    id: string
    at: readonly [number, number, number]
    on?: unknown
  }>[],
): Ground {
  return new Map(
    points
      .filter((row): boolean => row.on === undefined)
      .map(({ id, at: [east, , north] }): [string, Spot] => [
        id,
        { east, north },
      ]),
  )
}

/** A link's run across the ground, or undefined when an end is not a world point. */
function runOf(ground: Ground, link: Link): number | undefined {
  const from = ground.get(link.from)
  const to = ground.get(link.to)
  return from === undefined || to === undefined
    ? undefined
    : Math.hypot(to.east - from.east, to.north - from.north)
}

/** The longest line, in metres across the ground, the tag's links chain into. */
function longestRoad(
  ground: Ground,
  links: readonly Link[],
  tag: string,
): number {
  let most = 0
  let line = 0
  let end: string | undefined = undefined
  for (const link of links) {
    const run = (link.tags ?? []).includes(tag)
      ? runOf(ground, link)
      : undefined
    if (run !== undefined) {
      line = link.from === end ? line + run : run
      end = link.to
      most = Math.max(most, line)
    }
  }
  return most
}

/** The tags whose `world/tags` links make a road a mount can keep to (one line runs `LEAST_ROAD`), or undefined when
 *  the check holds no sections. An empty context is none: the sdk reads a project's declaration before its output
 *  emits any section (`projectOutputContext`), and the product's admission then holds every emitted one. */
function roadTagsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined || sections.size === 0) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  if (!parsed.success) {
    return new Set()
  }
  const ground = groundOf(parsed.output.points ?? [])
  const links: readonly Link[] = parsed.output.links ?? []
  const tags = new Set(
    links.flatMap((link: Link): readonly string[] => link.tags ?? []),
  )
  return new Set(
    [...tags].filter(
      (tag): boolean => longestRoad(ground, links, tag) >= LEAST_ROAD,
    ),
  )
}

export { roadTagsOf }
