// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- valibot's output rows have mutable types and nothing here writes them; the section's types, schema and rules read as one
/**
 * `world/tags` (HOST-AUDIT HA8, G12; SHARDFILE-NEXT row E): tags on placed things. A shard declares each tag it uses
 * with one line of meaning; placed rows (colliders, bodies, targets, spots, spawns, movers, scene pieces, docks) carry
 * up to 8 of them in an optional `tags` list. The section also holds what has no other row to hang a tag on:
 *
 * - **points**: a tagged place (an anchor, a rest or respawn point, a site, a way stop), in the cell's frame, or in a
 *   mover's or placed piece's own frame when it rides one (`on`), so it moves with it and resolves before anything
 *   spawns there.
 * - **links**: a way graph between points, both ways unless `oneWay`, with an optional cost and tags.
 * - **volumes**: a tagged box, sphere or upright cylinder, or an endless column when the cylinder has no height (a
 *   ground-plane circle: a place open-ground search skips, a safe area, a cover circle, a zone a
 *   host reads), also optionally riding a mover or piece.
 *
 * What a tag means is the shard's: its own WASM or the row that names it. Platform code keys on a tag a row names,
 * never on a tag word of its own. Metres and radians.
 *
 * Plain data and checks, no three.js.
 */
import {
  array,
  check,
  exactOptional,
  finite,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  parse,
  safeParse,
  pipe,
  regex,
  strictObject,
  string,
  strictTuple,
  union,
  variant,
} from 'valibot'

import type { GenericSchema } from 'valibot'

/** A point or extent: x, y and z. */
type PlaceVec3 = [number, number, number]
/** What a point or volume rides: a mover (`world/movers`) or a placed piece (a collider, body or scene piece) by id. */
type PlaceAnchor = { mover: string } | { piece: string }
/** One declared tag: its id and one line saying what it marks. */
interface PlaceTag {
  id: string
  meaning: string
}
/** A tagged place. `at` is in the cell's frame, or in the frame of what it rides (`on`). */
interface PlacePoint {
  id: string
  at: PlaceVec3
  yaw?: number
  radius?: number
  tags: string[]
  on?: PlaceAnchor
}
/** One way-graph edge between two points; both ways unless `oneWay`. */
interface PlaceLink {
  from: string
  to: string
  oneWay?: true
  cost?: number
  tags?: string[]
}
/** A volume's shape: a box (half extents, turned about up), a sphere, or an upright cylinder standing on `at`; a
 * cylinder with no `height` is an endless column, holding whatever stands inside its ground circle. */
type PlaceShape =
  | { kind: 'box'; at: PlaceVec3; half: PlaceVec3; yaw?: number }
  | { kind: 'sphere'; at: PlaceVec3; radius: number }
  | { kind: 'cylinder'; at: PlaceVec3; radius: number; height?: number }
/** A tagged volume. */
interface PlaceVolume {
  id: string
  shape: PlaceShape
  tags: string[]
  on?: PlaceAnchor
}
/** The `world/tags` section. */
interface PlaceTags {
  tags: PlaceTag[]
  points?: PlacePoint[]
  links?: PlaceLink[]
  volumes?: PlaceVolume[]
}
/** What admits it: the same plain JSON. */
type PlaceTagsInput = PlaceTags

/** One placed row's tags, for the declared-tag check: where it is, in words, and its list. */
interface TaggedRow {
  readonly where: string
  readonly tags: readonly string[]
}
/** A row that stands on a tagged point by id (a spawn's `place`). */
interface PlaceReference {
  readonly where: string
  readonly place: string
}
/** The ids a point or volume may ride (a piece id must name exactly one placed row), and the rows standing on points. */
interface PlaceAnchors {
  readonly movers: readonly string[]
  readonly pieces: readonly string[]
  /** Whether the scene pieces are among `pieces`; a worker that holds no scenes leaves an unresolved piece to the full
   * check rather than refusing it. */
  readonly scenes?: boolean
  readonly references?: readonly PlaceReference[]
}

const NONE = 0
const ONE = 1
/** Tags on one row (SHARDFILE-NEXT E1: at most 8 short ids). */
const MAX_ROW_TAGS = 8
const MAX_TAGS = 256
const MAX_POINTS = 1024
const MAX_LINKS = 4096
const MAX_VOLUMES = 512
const MAX_TAG = 64
const MAX_ID = 128
const MAX_MEANING = 200
const MAX_REACH = 10_000
const MAX_EXTENT = 2000
const MAX_COST = 1_000_000
/** A tag id: lower case words joined by `.` or `-` (`rest`, `way.lift`, `no-build`). */
const TAG = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u
/** A point or volume id. */
const ID = /^[a-z][a-z0-9.:_-]*$/u
/** What a place rides: a mover's or a placed row's id, in that row's own grammar. */
const ANCHOR = /^[A-Za-z][A-Za-z0-9.:_-]*$/u
/** One line with something on it. */
const LINE = /^\S[^\n\r\u2028\u2029]*$/u
/** The least extent a volume may have, so it holds something. */
const LEAST = 0.001

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}
function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}
function tagsUnique(values: string[]): boolean {
  return unique(values)
}
function declaredUnique(rows: PlaceTag[]): boolean {
  return unique(rows.map((row: PlaceTag): string => row.id))
}

const tagId = pipe(string(), regex(TAG), maxLength(MAX_TAG))
const id = pipe(string(), regex(ID), maxLength(MAX_ID))
/** A point or volume id, for any row that names one (a spawn's `place`). */
const PlaceIdSchema: GenericSchema<string, string> = id
const coordinate = bounded(-MAX_REACH, MAX_REACH)
const vec3 = strictTuple([coordinate, coordinate, coordinate])
const extent = bounded(NONE, MAX_EXTENT)
const size = bounded(LEAST, MAX_EXTENT)
const anchorId = pipe(string(), regex(ANCHOR), maxLength(MAX_ID))
const TURN = Math.PI + Math.PI
const angle = bounded(-TURN, TURN)

/** A placed row's optional `tags`: 1 to 8 distinct declared tag ids (G12). Every tagged schema imports this one. */
const PlaceTagListSchema: GenericSchema<string[], string[]> = pipe(
  array(tagId),
  minLength(ONE, 'a tags list names at least one tag'),
  maxLength(MAX_ROW_TAGS, `a row has at most ${String(MAX_ROW_TAGS)} tags`),
  check(tagsUnique, 'a row names each tag once'),
)
const anchor = union([
  strictObject({ mover: anchorId }),
  strictObject({ piece: anchorId }),
])
const declared = strictObject({
  id: tagId,
  meaning: pipe(
    string(),
    regex(LINE, 'a meaning is one line'),
    maxLength(MAX_MEANING),
  ),
})
const point = strictObject({
  id,
  at: vec3,
  yaw: exactOptional(angle),
  radius: exactOptional(extent),
  tags: PlaceTagListSchema,
  on: exactOptional(anchor),
})
const oneWay = literal(true)
const cost = bounded(NONE, MAX_COST)
const link = pipe(
  strictObject({
    from: id,
    to: id,
    oneWay: exactOptional(oneWay),
    cost: exactOptional(cost),
    tags: exactOptional(PlaceTagListSchema),
  }),
  check(
    (row: { from: string; to: string }): boolean => row.from !== row.to,
    'a link joins two different points',
  ),
)
const shape = variant('kind', [
  strictObject({
    kind: literal('box'),
    at: vec3,
    half: strictTuple([size, size, size]),
    yaw: exactOptional(angle),
  }),
  strictObject({ kind: literal('sphere'), at: vec3, radius: size }),
  strictObject({
    kind: literal('cylinder'),
    at: vec3,
    radius: size,
    height: exactOptional(size),
  }),
])
const volume = strictObject({
  id,
  shape,
  tags: PlaceTagListSchema,
  on: exactOptional(anchor),
})

/** The arcs a link walks: `from` to `to`, and back unless it is one way. */
function arcsOf(row: PlaceLink): string[] {
  const out = `${row.from}>${row.to}`
  return row.oneWay === true ? [out] : [out, `${row.to}>${row.from}`]
}
/** Every link joins declared points, and no two links walk the same arc. */
function linksJoinPoints(row: PlaceTags): boolean {
  const points = new Set(
    (row.points ?? []).map((value: PlacePoint): string => value.id),
  )
  const links = row.links ?? []
  return (
    links.every(
      (value: PlaceLink): boolean =>
        points.has(value.from) && points.has(value.to),
    ) && unique(links.flatMap((value: PlaceLink): string[] => arcsOf(value)))
  )
}
/** Points and volumes share one id space, so a query by id answers one place. */
function placeIdsUnique(row: PlaceTags): boolean {
  return unique([
    ...(row.points ?? []).map((value: PlacePoint): string => value.id),
    ...(row.volumes ?? []).map((value: PlaceVolume): string => value.id),
  ])
}
/** The section's own rows name declared tags only. */
function ownTagsDeclared(row: PlaceTags): boolean {
  const tags = new Set(row.tags.map((value: PlaceTag): string => value.id))
  const used = [
    ...(row.points ?? []).flatMap((value: PlacePoint): string[] => value.tags),
    ...(row.links ?? []).flatMap(
      (value: PlaceLink): string[] => value.tags ?? [],
    ),
    ...(row.volumes ?? []).flatMap(
      (value: PlaceVolume): string[] => value.tags,
    ),
  ]
  return used.every((tag: string): boolean => tags.has(tag))
}

const declaredList = pipe(
  array(declared),
  maxLength(MAX_TAGS, `a shard declares at most ${String(MAX_TAGS)} tags`),
  check(declaredUnique, 'declared tag ids are unique'),
)
const pointList = pipe(array(point), maxLength(MAX_POINTS))
const linkList = pipe(array(link), maxLength(MAX_LINKS))
const volumeList = pipe(array(volume), maxLength(MAX_VOLUMES))
const fields = strictObject({
  tags: declaredList,
  points: exactOptional(pointList),
  links: exactOptional(linkList),
  volumes: exactOptional(volumeList),
})

/** The `world/tags` section (HA8, G12): declared tags, tagged points, a way graph and tagged volumes. */
const PlaceTagsSchema: GenericSchema<PlaceTagsInput, PlaceTags> = pipe(
  fields,
  check(placeIdsUnique, 'tagged point and volume ids are unique'),
  check(
    linksJoinPoints,
    'a link joins declared points, and no two links walk one arc',
  ),
  check(ownTagsDeclared, 'a tagged point, link or volume names a declared tag'),
)

/** Refuse a malformed `world/tags` section, naming the bound it breaks. */
function parsePlaceTags(input: unknown): PlaceTags {
  return parse(PlaceTagsSchema, input)
}

/** Each placed row's tag that `world/tags` does not declare. */
function undeclaredTags(
  section: PlaceTags | undefined,
  rows: readonly TaggedRow[],
): string[] {
  const known = new Set(
    (section?.tags ?? []).map((value: PlaceTag): string => value.id),
  )
  return rows.flatMap((row: TaggedRow): string[] =>
    row.tags
      .filter((tag: string): boolean => !known.has(tag))
      .map(
        (tag: string): string =>
          `${row.where} names the tag ${tag}, which world/tags does not declare`,
      ),
  )
}

/** How many placed rows carry each id. */
function countIds(ids: readonly string[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()
  for (const value of ids) {
    counts.set(value, (counts.get(value) ?? NONE) + ONE)
  }
  return counts
}

/** The movers, how many placed rows carry each piece id, and whether the scene pieces are among them. */
interface AnchorIndex {
  readonly movers: ReadonlySet<string>
  readonly pieces: ReadonlyMap<string, number>
  readonly scenes: boolean
}

/** Why a piece anchor does not resolve to exactly one placed row, or nothing. */
function pieceProblem(
  place: string,
  piece: string,
  index: AnchorIndex,
): string | undefined {
  const count = index.pieces.get(piece) ?? NONE
  if (count === NONE && !index.scenes) {
    return undefined
  }
  if (count === NONE) {
    return `world/tags place ${place} rides the piece ${piece}, which no placed row declares`
  }
  return count > ONE
    ? `world/tags place ${place} rides the piece ${piece}, which more than one placed row declares`
    : undefined
}

/** Why one place's anchor does not resolve, or nothing. */
function anchorProblem(
  place: { readonly id: string; readonly on?: PlaceAnchor },
  index: AnchorIndex,
): string | undefined {
  const { on } = place
  if (on === undefined) {
    return undefined
  }
  if ('mover' in on) {
    return index.movers.has(on.mover)
      ? undefined
      : `world/tags place ${place.id} rides the mover ${on.mover}, which world/movers does not declare`
  }
  return pieceProblem(place.id, on.piece, index)
}

/** Each row that stands on a point naming one `world/tags` does not declare. */
function unknownPoints(
  section: PlaceTags | undefined,
  references: readonly PlaceReference[],
): string[] {
  const points = new Set(
    (section?.points ?? []).map((value: PlacePoint): string => value.id),
  )
  return references
    .filter((row: PlaceReference): boolean => !points.has(row.place))
    .map(
      (row: PlaceReference): string =>
        `${row.where} stands on the place ${row.place}, which world/tags does not declare as a point`,
    )
}

/** Why a placed row's tags or a place's anchor do not resolve: an undeclared tag, a mover or piece that is not there
 * (or a piece id more than one placed row carries), or a row standing on a point that is not declared. */
function placeTagRules(
  section: PlaceTags | undefined,
  rows: readonly TaggedRow[],
  anchors: PlaceAnchors,
): string[] {
  const index: AnchorIndex = {
    movers: new Set(anchors.movers),
    pieces: countIds(anchors.pieces),
    scenes: anchors.scenes ?? true,
  }
  const places: readonly { readonly id: string; readonly on?: PlaceAnchor }[] =
    [...(section?.points ?? []), ...(section?.volumes ?? [])]
  const anchorErrors = places
    .map(
      (place: {
        readonly id: string
        readonly on?: PlaceAnchor
      }): string | undefined => anchorProblem(place, index),
    )
    .filter((line: string | undefined): line is string => line !== undefined)
  return [
    ...undeclaredTags(section, rows),
    ...anchorErrors,
    ...unknownPoints(section, anchors.references ?? []),
  ]
}

/** The ids of every point and volume carrying `tag`, in section order: the format half of a query by tag. */
function placesTagged(section: PlaceTags, tag: string): string[] {
  const places: readonly {
    readonly id: string
    readonly tags: readonly string[]
  }[] = [...(section.points ?? []), ...(section.volumes ?? [])]
  return places
    .filter((place: { readonly tags: readonly string[] }): boolean =>
      place.tags.includes(tag),
    )
    .map((place: { readonly id: string }): string => place.id)
}

/** The links carrying `tag`, as `from>to` arcs in section order (both ways unless one way). */
function linksTagged(section: PlaceTags, tag: string): string[] {
  return (section.links ?? [])
    .filter((row: PlaceLink): boolean => row.tags?.includes(tag) === true)
    .flatMap((row: PlaceLink): string[] => arcsOf(row))
}

/** HA19 (0.116): the section's points by id with their radius (a quest spot's prompt reads it), or undefined when the
 *  check holds no sections. */
function placePointRadii(
  section: unknown,
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlyMap<string, number | undefined> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, section)
  const points = parsed.success ? (parsed.output.points ?? []) : []
  return new Map(
    points.map((row: PlacePoint): [string, number | undefined] => [
      row.id,
      row.radius,
    ]),
  )
}

export {
  placePointRadii,
  MAX_ROW_TAGS,
  PlaceIdSchema,
  PlaceTagListSchema,
  PlaceTagsSchema,
  parsePlaceTags,
  linksTagged,
  placeTagRules,
  placesTagged,
}
export type {
  PlaceAnchor,
  PlaceAnchors,
  PlaceLink,
  PlaceReference,
  PlacePoint,
  PlaceShape,
  PlaceTag,
  PlaceTags,
  PlaceTagsInput,
  PlaceVec3,
  PlaceVolume,
  TaggedRow,
}
