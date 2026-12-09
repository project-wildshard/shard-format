// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- valibot's output rows have mutable types and nothing here writes them; the posts and the save that names them read as one
/**
 * HOST-AUDIT HA29 (G26 with G21): where a player comes back. `world/waypoints` declares the places a save may name
 * and the engine may put a player:
 *
 * - **posts**: each an id, a kind and where it stands (`at` and `yaw`, or a `world/tags` point by `place`):
 *   `respawn` (where a fallen player stands up; one is the `start`), `checkpoint` (reached by walking into its
 *   `radius`, it becomes the player's respawn) and `travel` (a post a player may travel between, once reached, within
 *   its `network`). `unlock` says how a post opens: `reach` (walk into it), `flag` (a declared state field turns true)
 *   or `open` (always).
 * - **save**: how a save holds a player's place. `place: 'post'` keeps the last post's id (a reload stands there),
 *   `place: 'position'` keeps the position too (a reload stands where they were, settled on open ground, else at the
 *   last post). The posts reached are kept by id.
 *
 * `SavedPlaceSchema` is that save, versioned; `restoreSavedPlace` reads an old one against the current posts (renamed
 * ids through `state/migrations`' `places`, unknown ones dropped, the start when nothing is left). Physics and saves
 * stay the engine's: open-ground checks, the settle after a teleport and Unstuck read these rows.
 *
 * Plain data and checks, no engine.
 */
import {
  array,
  check,
  exactOptional,
  finite,
  integer,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  regex,
  safeParse,
  string,
  strictObject,
  strictTuple,
} from 'valibot'

import type { GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_POSTS = 512
const MAX_ID = 128
const MAX_COORD = 100_000
const MAX_RADIUS = 500
const MAX_TURN = 360
const MAX_VERSION = 2_147_483_647
const MAX_REACHED = 4096
const ID = /^[a-z][a-z0-9.:_-]*$/u
const FIELD = /^[A-Za-z][A-Za-z0-9._-]*$/u

/** How a post opens to a player: walking into it, a declared state flag turning true (`flag` names it), or always. */
interface PostUnlock {
  by: 'flag' | 'open' | 'reach'
  /** The `bool` state field that opens it, and which state holds it (a player's own, or the shared world's). */
  flag?: string
  scope?: 'player' | 'shared'
}
/** A place the engine may put a player. It stands at a position (`at`, facing `yaw`) or on a `world/tags` point
 *  (`place`), exactly one. */
interface WaypointPost {
  id: string
  kind: 'checkpoint' | 'respawn' | 'travel'
  at?: [number, number, number]
  yaw?: number
  place?: string
  /** The respawn a player with no other stands at (exactly one respawn post is the start). */
  start?: true
  /** The trigger's reach, metres (a checkpoint or travel post reached by walking in). */
  radius?: number
  /** Travel posts reach the others in their network. */
  network?: string
  /** How it opens; absent: a respawn post is open, a checkpoint or travel post opens when reached (so it has a
   *  radius). */
  unlock?: PostUnlock
  /** A respawn post used only while the player fights this encounter (its retry), not as their respawn after. */
  encounter?: string
  /** A label key (`ui/strings`) the travel and map UI shows. */
  label?: string
}
/** How a save holds a player's place. */
interface WaypointSave {
  place: 'position' | 'post'
}
/** The `world/waypoints` section. */
interface Waypoints {
  posts: WaypointPost[]
  save?: WaypointSave
}
/** What a save keeps of a player's place, by id. */
interface SavedPlace {
  version: number
  /** The player's respawn: a respawn or checkpoint post. */
  post?: string
  /** Where they stood, when the save keeps positions. */
  at?: [number, number, number]
  yaw?: number
  /** The world stamp the position was saved against; a different stamp drops the position, never the posts. */
  stamp?: string
  /** The posts reached (checkpoints, travel posts). */
  reached: string[]
}

const real = pipe(number(), finite())
const bounded = (low: number, high: number): GenericSchema<number, number> =>
  pipe(real, minValue(low), maxValue(high))
const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const field = pipe(string(), regex(FIELD), maxLength(MAX_ID))
const coord = bounded(-MAX_COORD, MAX_COORD)
const vec3: GenericSchema<[number, number, number], [number, number, number]> =
  strictTuple([coord, coord, coord])
const yaw = bounded(-MAX_TURN, MAX_TURN)
const radius = bounded(ONE / MAX_RADIUS, MAX_RADIUS)
const version = pipe(real, integer(), minValue(ONE), maxValue(MAX_VERSION))

const unlock: GenericSchema<PostUnlock, PostUnlock> = strictObject({
  by: picklist(['reach', 'flag', 'open']),
  flag: exactOptional(field),
  scope: exactOptional(picklist(['player', 'shared'])),
})

const postFields = {
  id,
  kind: picklist(['respawn', 'checkpoint', 'travel']),
  at: exactOptional(vec3),
  yaw: exactOptional(yaw),
  place: exactOptional(id),
  start: exactOptional(literal(true)),
  radius: exactOptional(radius),
  network: exactOptional(id),
  unlock: exactOptional(unlock),
  encounter: exactOptional(id),
  label: exactOptional(field),
}

/** How a post opens, its kind's default when it says none. */
function unlockOf(row: Readonly<WaypointPost>): PostUnlock['by'] {
  return row.unlock?.by ?? (row.kind === 'respawn' ? 'open' : 'reach')
}

/** Why a post's opening does not hold, or nothing. */
function unlockProblem(row: Readonly<WaypointPost>): string | undefined {
  const by = unlockOf(row)
  const named =
    row.unlock?.flag !== undefined || row.unlock?.scope !== undefined
  if (
    (by === 'flag') !== named ||
    (by === 'flag' &&
      (row.unlock?.flag === undefined || row.unlock.scope === undefined))
  ) {
    return `waypoint ${row.id} names a flag and its scope exactly when it unlocks by flag`
  }
  if (by === 'reach' && row.radius === undefined) {
    return `waypoint ${row.id} opens when reached, within a radius`
  }
  return row.start === true && by !== 'open'
    ? `waypoint ${row.id} is the start, so it is open`
    : undefined
}

/** Why one post is not whole, or nothing. */
function postProblem(row: Readonly<WaypointPost>): string | undefined {
  if ((row.at === undefined) === (row.place === undefined)) {
    return `waypoint ${row.id} stands at a position or a tagged place, exactly one`
  }
  if (
    (row.start === true || row.encounter !== undefined) &&
    row.kind !== 'respawn'
  ) {
    return `waypoint ${row.id} is the start or an encounter's, so it is a respawn post`
  }
  if (row.start === true && row.encounter !== undefined) {
    return `waypoint ${row.id} is the start, so it serves no one encounter`
  }
  if (row.kind !== 'travel' && row.network !== undefined) {
    return `waypoint ${row.id} has a network, so it is a travel post`
  }
  return unlockProblem(row)
}

/** Why the posts do not read as one set, or nothing: ids once, exactly one start. */
function postsProblems(rows: readonly WaypointPost[]): string[] {
  const ids = rows.map((row: WaypointPost): string => row.id)
  const starts = rows.filter((row: WaypointPost): boolean => row.start === true)
  const problems = rows
    .map((row: WaypointPost): string | undefined => postProblem(row))
    .filter((line: string | undefined): line is string => line !== undefined)
  if (new Set(ids).size !== ids.length) {
    problems.push('waypoint ids are unique')
  }
  if (rows.length > NONE && starts.length !== ONE) {
    problems.push('exactly one respawn post is the start')
  }
  return problems
}

function postsWhole(rows: WaypointPost[]): boolean {
  return postsProblems(rows).length === NONE
}

const post: GenericSchema<WaypointPost, WaypointPost> = strictObject(postFields)
const saveRow = strictObject({ place: picklist(['post', 'position']) })
const WaypointsSchema: GenericSchema<Waypoints, Waypoints> = strictObject({
  posts: pipe(
    array(post),
    maxLength(MAX_POSTS),
    check(postsWhole, 'whole waypoint posts'),
  ),
  save: exactOptional(saveRow),
})

const reachedIds = pipe(array(id), maxLength(MAX_REACHED))
const SavedPlaceSchema: GenericSchema<SavedPlace, SavedPlace> = strictObject({
  version,
  post: exactOptional(id),
  at: exactOptional(vec3),
  yaw: exactOptional(yaw),
  stamp: exactOptional(field),
  reached: reachedIds,
})

/** A saved post id renamed by a state migration step (`state/migrations` `places`). */
interface PlaceRename {
  from: string
  to: string
}
const placeRename: GenericSchema<PlaceRename, PlaceRename> = pipe(
  strictObject({ from: id, to: id }),
  check(
    (row: PlaceRename): boolean => row.from !== row.to,
    'a place rename changes the id',
  ),
)
const PlaceRenamesSchema: GenericSchema<PlaceRename[], PlaceRename[]> = pipe(
  array(placeRename),
  minLength(ONE),
  maxLength(MAX_POSTS),
  check(
    (rows: PlaceRename[]): boolean =>
      new Set(rows.map((row: PlaceRename): string => row.from)).size ===
      rows.length,
    'each saved place is renamed once',
  ),
)

/** Each post's problems against the whole file: a `place` that `world/tags` does not declare, a flag `state/state`
 *  does not declare. */
function waypointRules(
  section: Readonly<Waypoints> | undefined,
  known: Readonly<{
    places: ReadonlySet<string>
    flags: Readonly<{
      player: ReadonlySet<string>
      shared: ReadonlySet<string>
    }>
  }>,
): string[] {
  return (section?.posts ?? []).flatMap((row: WaypointPost): string[] => {
    const lines: string[] = []
    if (row.place !== undefined && !known.places.has(row.place)) {
      lines.push(
        `waypoint ${row.id} stands on the place ${row.place}, which world/tags does not declare as a point`,
      )
    }
    const { flag, scope } = row.unlock ?? {}
    if (
      flag !== undefined &&
      scope !== undefined &&
      !known.flags[scope].has(flag)
    ) {
      lines.push(
        `waypoint ${row.id} unlocks by the flag ${flag}, which state/state does not declare as a ${scope} bool`,
      )
    }
    return lines
  })
}

/** The place renames a save written at `written` takes to reach `target`: each step from `written` up to `target`,
 *  in order. */
function placeRenamesSince(
  steps: readonly Readonly<{
    from: number
    to: number
    places?: PlaceRename[]
  }>[],
  span: Readonly<{ written: number; target: number }>,
): PlaceRename[][] {
  return (
    steps
      .filter(
        (step: { from: number; to: number }): boolean =>
          step.from >= span.written && step.to <= span.target,
      )
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the filtered copy; the lib target has no toSorted
      .sort(
        (left: { from: number }, right: { from: number }): number =>
          left.from - right.from,
      )
      .map(
        (step: { places?: PlaceRename[] }): PlaceRename[] => step.places ?? [],
      )
  )
}

/** A declared state field: its name and type. */
interface StateField {
  readonly name: string
  readonly type: string
}

/** The names of the `bool` fields in one state list. */
function boolNames(fields: readonly StateField[]): Set<string> {
  return new Set(
    fields
      .filter((row: StateField): boolean => row.type === 'bool')
      .map((row: StateField): string => row.name),
  )
}

/** Whether a section carries a list of points with ids (`world/tags`' shape, read loosely). */
function isPointList(value: unknown): value is { points: { id: string }[] } {
  if (typeof value !== 'object' || value === null || !('points' in value)) {
    return false
  }
  const { points } = value
  return (
    Array.isArray(points) &&
    points.every(
      (row: unknown): boolean =>
        typeof row === 'object' &&
        row !== null &&
        'id' in row &&
        typeof row.id === 'string',
    )
  )
}

/** The posts' rules against the whole file: `place` names a `world/tags` point, a flag names a declared state field. */
function shardWaypointRules(
  sections: ReadonlyMap<string, unknown> | undefined,
  state: Readonly<{
    shared: readonly StateField[]
    player: readonly StateField[]
  }>,
): string[] {
  const raw = sections?.get('world/waypoints')
  if (raw === undefined) {
    return []
  }
  const parsed = safeParse(WaypointsSchema, raw)
  if (!parsed.success) {
    return ['world/waypoints parses']
  }
  const tags = sections?.get('world/tags')
  const points = isPointList(tags) ? tags.points : []
  return waypointRules(parsed.output, {
    places: new Set(points.map((row: { id: string }): string => row.id)),
    flags: { player: boolNames(state.player), shared: boolNames(state.shared) },
  })
}

/** A saved id through every step's renames, in order. */
function renamed(
  name: string,
  renames: readonly (readonly PlaceRename[])[],
): string {
  let current = name
  for (const step of renames) {
    const from = current
    current =
      step.find((row: PlaceRename): boolean => row.from === from)?.to ?? from
  }
  return current
}

/** The current shard a save is read against: its state version, its steps, its posts and its world stamp. */
interface PlaceReader {
  readonly version: number
  readonly steps: readonly Readonly<{
    from: number
    to: number
    places?: PlaceRename[]
  }>[]
  readonly posts: readonly Readonly<{
    id: string
    kind: string
    start?: true
    encounter?: string
  }>[]
  readonly stamp?: string
}

/** Each name once, where it last stands (a later reach is the newer one). */
function lastOccurrences(names: readonly string[]): string[] {
  const order = new Set<string>()
  for (const name of names) {
    order.delete(name)
    order.add(name)
  }
  return [...order]
}

/** The respawn a save keeps: its own post when it is still a respawn or checkpoint post, else the last checkpoint it
 *  reached that still stands, else the start. */
function respawnOf(
  own: string | undefined,
  reached: readonly string[],
  posts: PlaceReader['posts'],
): string | undefined {
  const respawns = new Set(
    posts
      .filter(
        (row: { kind: string; encounter?: string }): boolean =>
          (row.kind === 'respawn' || row.kind === 'checkpoint') &&
          row.encounter === undefined,
      )
      .map((row: { id: string }): string => row.id),
  )
  if (own !== undefined && respawns.has(own)) {
    return own
  }
  const checkpoints = new Set(
    posts
      .filter((row: { kind: string }): boolean => row.kind === 'checkpoint')
      .map((row: { id: string }): string => row.id),
  )
  let checkpoint: string | undefined = undefined
  for (const name of reached) {
    if (checkpoints.has(name)) {
      checkpoint = name
    }
  }
  return (
    checkpoint ??
    posts.find((row: { start?: true }): boolean => row.start === true)?.id
  )
}

/** The restored place with the saved position and facing, when it was saved against this world stamp. */
function withPosition(
  place: Readonly<SavedPlace>,
  saved: Readonly<SavedPlace>,
  stamp: string | undefined,
): SavedPlace {
  const out: SavedPlace = structuredClone(place)
  if (saved.at === undefined || stamp === undefined || saved.stamp !== stamp) {
    return out
  }
  out.at = [...saved.at]
  out.stamp = stamp
  if (saved.yaw !== undefined) {
    out.yaw = saved.yaw
  }
  return out
}

/** An old save read against the current shard. A save newer than the shard's state is refused. Its ids go through
 *  each later step's renames in order, the ones no post carries are dropped, its respawn is kept while it is still a
 *  respawn or checkpoint post (else the last checkpoint reached, else the start), and its position is kept only
 *  against the same world stamp. It comes back at the shard's version, so reading it again changes nothing. */
function restoreSavedPlace(
  saved: Readonly<SavedPlace>,
  reader: Readonly<PlaceReader>,
): SavedPlace {
  if (saved.version > reader.version) {
    throw new Error('Saved place is newer than this shard')
  }
  const renames = placeRenamesSince(reader.steps, {
    written: saved.version,
    target: reader.version,
  })
  const ids = new Set(reader.posts.map((row: { id: string }): string => row.id))
  const kept = saved.reached
    .map((name: string): string => renamed(name, renames))
    .filter((name: string): boolean => ids.has(name))
  const reached = lastOccurrences(kept)
  const own =
    saved.post === undefined ? undefined : renamed(saved.post, renames)
  const respawn = respawnOf(own, reached, reader.posts)
  return withPosition(
    respawn === undefined
      ? { version: reader.version, reached }
      : { version: reader.version, post: respawn, reached },
    saved,
    reader.stamp,
  )
}

export {
  placeRenamesSince,
  PlaceRenamesSchema,
  postsProblems,
  restoreSavedPlace,
  SavedPlaceSchema,
  shardWaypointRules,
  waypointRules,
  WaypointsSchema,
}
export type {
  PlaceReader,
  PlaceRename,
  PostUnlock,
  SavedPlace,
  WaypointPost,
  Waypoints,
  WaypointSave,
}
