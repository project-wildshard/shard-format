// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/consistent-type-definitions, eslint/max-lines, eslint/max-statements, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; part entries are type aliases (valibot entries need an index signature); the camp parts and their rules read as one; a rule walks each camp's points and ids in turn; a valibot schema nests its pipes
/**
 * HOST-AUDIT HA15 (G8), the camp parts an old roster still needed (ha-format, ninth session). A camp gains:
 *
 * - **rank** (`rank`): every body is a stronger version of its species, the spawn row's rank names and multipliers
 *   (`creature-ranks.ts`). One camp of one body, a rank, a `when` and a camp-bound decision row is an elite.
 * - **scale** (`scale`): every body's scale, a number or a seeded `[min, max]` range (0.1 to 10).
 * - **points** (`points`): fixed places, one body each, in order: body n stands at point n. A point may fix the body's
 *   `yaw`, `variant`, `scale`, `seed` and its `id` (else `<camp>.<n>`), so an old row moved onto a camp keeps its place,
 *   look and save key. With points the count is fixed (`min` = `max` = the number of points), each point stands
 *   inside the camp's disc or ring, and the area stays the camp's home (its wander and leash centre).
 * - **a group brain**: a camp's `brain` may name a declared `groups` row (a pack or herd controller). Its bodies join
 *   that controller after the row's listed members, in camp order and body order, and wander inside the camp's area
 *   (or at its shelter while the shelter holds), as the one-zone habitat's wander goals did. A group row a camp joins
 *   may list no members of its own.
 * - **shelter sources**: besides `world/tags` points, a shelter may take `models`: the placements of `models/library`
 *   rows whose `shelter` is one of these kinds (a `roof`, a tree's `crown`) at least `share`; `spread` is how far apart
 *   its bodies stand there.
 * - **limb poses** (`limbPoses` on the section): the native limb pose service as its own row, posing the bodies of the
 *   species it names near a player, which only a one-zone roster could install.
 * - **the body scheduler** (`schedule` on the section): every creature body thinks on the distance bands (its think
 *   rate falls with the distance to the nearest player), except a driven body, a scripted body (when `scripted`) or a
 *   body in one of `states`, which thinks every frame; a hidden body is absent. A population roster file's
 *   `hunt.bands` did this, so a shard of camps can drop its roster file.
 *
 * Every draw a body makes stays in its order (place, variant, yaw, seed), a given point value replacing the drawn one,
 * and a scale range draws last: a camp without these parts stands exactly the bodies it stood. Metres, radians.
 */
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  integer,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  regex,
  safeParse,
  strictObject,
  strictTuple,
  string,
  union,
} from 'valibot'

import { CREATURE_RANK_NAMES } from './creature-ranks.ts'
import { LimbCollisionBake, readLimbCollisionBake } from './limbCollision.ts'
import { BakedClipTable, LimbBlendSchema } from './limbRig.ts'
import { ModelLibrarySchema } from './model-library.ts'

import type { CreatureRank } from './creature-ranks.ts'
import type {
  LimbPopulationRows,
  LimbPopulationRowsInput,
} from './limbPopulation.ts'
import type { CheckAction, ExactOptionalSchema, GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_POINTS = 256
const MAX_COORD = 250
const MIN_SCALE = 0.1
const MAX_SCALE = 10
const MAX_SEED = 4_294_967_295
const MAX_POSE_SPECIES = 32
const MAX_POSE_ROWS = 8
const MAX_POSED = 1024
const MAX_NEAR = 500
const MAX_SCHEDULE_STATES = 32
const ID = /^[a-z][a-z0-9.:-]*$/u
/** The group kinds a camp's own `group` word names. */
const GROUP_FAMILY: Readonly<Record<string, string>> = {
  pack: 'pack',
  stalker: 'pack',
  herd: 'herd',
  grazer: 'herd',
}
const SHELTER_KINDS = ['roof', 'crown'] as const

type ShelterKind = (typeof SHELTER_KINDS)[number]
type CampScale = number | [number, number]
/**
 * HA15: a camp's keep-away. A calm body no player sees, nearer a player than `near`, moves (unseen) to a free one of
 * `places` (open ground its kind may stand on) that no player sees, at least `near` from every player and within `far`
 * of the one it kept away from: ambient life that keeps out of a walker's path, as a page's roaming life did.
 */
type CampKeepAway = {
  near: number
  far: number
  places: [number, number, number][]
}
type CampPoint = {
  at: [number, number, number]
  yaw?: number
  variant?: string
  scale?: number
  seed?: number
  id?: string
}
type ShelterModels = { kinds: ShelterKind[]; share?: number }
/** HA15: the population body scheduler (`schedule` on `actors/creatures`). */
type BodySchedule = { states: string[]; scripted?: boolean }

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}

const idSchema = pipe(string(), regex(ID), maxLength(MAX_ID))
const refSchema = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const coord = bounded(-MAX_COORD, MAX_COORD)
const scaleValue = bounded(MIN_SCALE, MAX_SCALE)
const seedSchema = pipe(
  number(),
  finite(),
  integer(),
  minValue(NONE),
  maxValue(MAX_SEED),
)

/** A camp's rank: the spawn row's rank names. */
const CampRankSchema: GenericSchema<CreatureRank, CreatureRank> = picklist(
  CREATURE_RANK_NAMES,
  'unknown creature rank',
)

/** A body scale, or a seeded range with its ends in order. */
const CampScaleSchema: GenericSchema<CampScale, CampScale> = union([
  scaleValue,
  pipe(
    strictTuple([scaleValue, scaleValue]),
    check(
      (range: [number, number]): boolean => range[NONE] <= range[ONE],
      'a scale range in order',
    ),
  ),
])

const CampPointSchema: GenericSchema<CampPoint, CampPoint> = strictObject({
  at: strictTuple([coord, coord, coord]),
  yaw: exactOptional(pipe(number(), finite())),
  variant: exactOptional(refSchema),
  scale: exactOptional(scaleValue),
  seed: exactOptional(seedSchema),
  id: exactOptional(idSchema),
})

const CampKeepAwaySchema: GenericSchema<CampKeepAway, CampKeepAway> = pipe(
  strictObject({
    near: bounded(ONE, MAX_COORD),
    far: bounded(ONE, MAX_COORD),
    places: pipe(
      array(strictTuple([coord, coord, coord])),
      minLength(ONE),
      maxLength(MAX_POINTS),
    ),
  }),
  check(
    (keep: CampKeepAway): boolean => keep.far > keep.near,
    'a keep-away reaches farther than it keeps',
  ),
)

const CampPointsSchema: GenericSchema<CampPoint[], CampPoint[]> = pipe(
  array(CampPointSchema),
  minLength(ONE),
  maxLength(MAX_POINTS),
  check((points: CampPoint[]): boolean => {
    const ids = points
      .map((point: CampPoint): string | undefined => point.id)
      .filter((id: string | undefined): id is string => id !== undefined)
    return new Set(ids).size === ids.length
  }, 'each point id once'),
)

const ShelterModelsSchema: GenericSchema<ShelterModels, ShelterModels> =
  strictObject({
    kinds: pipe(
      array(picklist(SHELTER_KINDS)),
      minLength(ONE),
      maxLength(SHELTER_KINDS.length),
      check(
        (kinds: ShelterKind[]): boolean => new Set(kinds).size === kinds.length,
        'each shelter kind once',
      ),
    ),
    share: exactOptional(bounded(NONE, ONE)),
  })

type Optional<Value> = ExactOptionalSchema<GenericSchema<Value>, undefined>
type CampPartEntries = {
  readonly rank: Optional<CreatureRank>
  readonly scale: Optional<CampScale>
  readonly points: Optional<CampPoint[]>
  readonly keepAway: Optional<CampKeepAway>
}
type ShelterPartEntries = {
  readonly models: Optional<ShelterModels>
  readonly spread: Optional<number>
}

/** The camp entries this module adds (spread into `CampSchema`). */
const CAMP_PART_ENTRIES: CampPartEntries = {
  rank: exactOptional(CampRankSchema),
  scale: exactOptional(CampScaleSchema),
  points: exactOptional(CampPointsSchema),
  keepAway: exactOptional(CampKeepAwaySchema),
}

/** The shelter entries this module adds (spread into a camp's `shelter`). */
const SHELTER_PART_ENTRIES: ShelterPartEntries = {
  models: exactOptional(ShelterModelsSchema),
  spread: exactOptional(bounded(NONE, MAX_COORD)),
}

/** One limb pose row: the bodies of these species near a player are posed by the native limb service. */
type LimbPoseRowInput = { id: string; species: string[] } & Omit<
  LimbPopulationRowsInput,
  'step'
>
type LimbPoseRow = { id: string; species: string[] } & Omit<
  LimbPopulationRows,
  'step'
>
const LimbPoseRowSchema: GenericSchema<LimbPoseRowInput, LimbPoseRow> =
  strictObject({
    id: idSchema,
    species: pipe(
      array(refSchema),
      minLength(ONE),
      maxLength(MAX_POSE_SPECIES),
      check(
        (ids: string[]): boolean => new Set(ids).size === ids.length,
        'each species once',
      ),
    ),
    // The most bodies posed at once, and how near a player (m) a body is posed
    limit: pipe(number(), integer(), minValue(ONE), maxValue(MAX_POSED)),
    near: bounded(NONE, MAX_NEAR),
    head: refSchema,
    collision: LimbCollisionBake,
    blend: LimbBlendSchema,
    clips: BakedClipTable,
  })

/** A limb pose row the pose service can start: its collision bake reads on the 60 Hz clock, and its clip table holds
 *  every clip the blend names (Codex r1: the animator refuses a missing clip at construction). */
function limbPoseRowReadable(row: LimbPoseRow): boolean {
  try {
    readLimbCollisionBake(row.collision)
  } catch {
    return false
  }
  const names = [
    ...Object.values(row.blend.clips),
    row.blend.defaultAttack,
    ...row.blend.attacks.map(
      (attack: Readonly<{ clip: string }>): string => attack.clip,
    ),
  ]
  return names.every((name: string): boolean =>
    Object.hasOwn(row.clips.clips, name),
  )
}

const LimbPosesSchema: GenericSchema<LimbPoseRowInput[], LimbPoseRow[]> = pipe(
  array(LimbPoseRowSchema),
  minLength(ONE),
  maxLength(MAX_POSE_ROWS),
  check(
    (rows: LimbPoseRow[]): boolean =>
      new Set(rows.map((row: LimbPoseRow): string => row.id)).size ===
      rows.length,
    'unique limb pose ids',
  ),
  check((rows: LimbPoseRow[]): boolean => {
    const species = rows.flatMap((row: LimbPoseRow): string[] => row.species)
    return new Set(species).size === species.length
  }, 'a species is posed by one limb pose row'),
  check(
    (rows: LimbPoseRow[]): boolean =>
      rows.every((row: LimbPoseRow): boolean => limbPoseRowReadable(row)),
    'a limb pose row reads its collision bake and holds every clip its blend names',
  ),
)

/** HA15: the body scheduler names each state once (the JSON schema export marks it `uniqueItems`). */
const SCHEDULE_STATES_ONCE: CheckAction<string[], string> = check(
  (states: string[]): boolean => new Set(states).size === states.length,
  'each state once',
)

/** HA15: the body scheduler: the states whose bodies think every frame, each once, and whether a scripted body does. */
const BodyScheduleSchema: GenericSchema<BodySchedule, BodySchedule> =
  strictObject({
    states: pipe(
      array(refSchema),
      maxLength(MAX_SCHEDULE_STATES),
      SCHEDULE_STATES_ONCE,
    ),
    scripted: exactOptional(boolean()),
  })

/** What a camp holds that these rules read. */
type CampParts = {
  readonly id: string
  readonly species: string
  readonly count: Readonly<{ min: number; max: number }>
  readonly area: Readonly<
    | { kind: 'disc'; at: readonly [number, number]; radius: number }
    | {
        kind: 'ring'
        at: readonly [number, number]
        inner: number
        outer: number
      }
    | { kind: 'volume'; volume: string }
  >
  readonly brain: string | null
  readonly group?: string
  readonly when?: unknown
  readonly rank?: CreatureRank
  readonly scale?: CampScale
  readonly points?: readonly Readonly<CampPoint>[]
  readonly shelter?: Readonly<{ models?: Readonly<ShelterModels> }>
}

/** What the camp part rules read of the rest of the file. */
interface CampPartContext {
  /** Each declared species' variant ids. */
  readonly variants: ReadonlyMap<string, readonly string[]>
  /** Each declared group controller's kind. */
  readonly groups: ReadonlyMap<string, string>
  /** Every id a spawn row stands: its own, and a counted row's copies (`<id>.<2..max>`). */
  readonly spawns: ReadonlySet<string>
  /** The population's `slots`, if it caps the camps. */
  readonly slots?: number | undefined
  /** The shelter kinds and their greatest share among `models/library` rows, or undefined with no sections. */
  readonly shelters: ReadonlyMap<ShelterKind, number> | undefined
}

type BodyRow = { id: string; brain: string | null }
type SizeRow = {
  id: string
  species: string
  scale: number
  rank?: CreatureRank
}

/** The ids one camp's bodies may take: a point's own id, else `<camp>.<n>` from 1, up to its most bodies. */
function campBodyIds(camp: CampParts): string[] {
  const ids: string[] = []
  for (let index = ONE; index <= camp.count.max; index += ONE) {
    ids.push(camp.points?.[index - ONE]?.id ?? `${camp.id}.${String(index)}`)
  }
  return ids
}

/** The bodies a camp with points always stands, each with its camp's brain: what a group roster or an encounter may
 *  name (a camp without points stands a drawn number, so none of its bodies is named). */
function campBodyRows(camps: readonly CampParts[]): BodyRow[] {
  return camps
    .filter((camp: CampParts): boolean => camp.points !== undefined)
    .flatMap((camp: CampParts): BodyRow[] =>
      campBodyIds(camp).map((id: string): BodyRow => ({
        id,
        brain: camp.brain,
      })),
    )
}

/** Each camp's largest body scale (its range's top or a point's own) with its rank, for the height check. */
function campSizeRows(camps: readonly CampParts[]): SizeRow[] {
  // Codex HA15 r2: a camp that sets no rank or scale keeps 0.99.0's rule (no spawn height check), and a camp
  // default every point overrides is never stood at
  const sized = camps.filter(
    (camp: CampParts): boolean =>
      camp.rank !== undefined ||
      camp.scale !== undefined ||
      (camp.points ?? []).some(
        (point: Readonly<CampPoint>): boolean => point.scale !== undefined,
      ),
  )
  return sized.map((camp: CampParts): SizeRow => {
    const own =
      typeof camp.scale === 'number' ? camp.scale : (camp.scale?.[ONE] ?? ONE)
    const scale =
      camp.points === undefined
        ? own
        : Math.max(
            ...camp.points.map(
              (point: Readonly<CampPoint>): number => point.scale ?? own,
            ),
          )
    const row: SizeRow = { id: camp.id, species: camp.species, scale }
    if (camp.rank !== undefined) {
      row.rank = camp.rank
    }
    return row
  })
}

/** Codex HA15 r3: a condition with no predicate (`{}`, empty flags) holds always. */
function always(when: unknown): boolean {
  return (
    when === undefined ||
    (typeof when === 'object' &&
      when !== null &&
      Object.entries(when).every(
        ([key, value]: [string, unknown]): boolean =>
          key === 'flags' &&
          typeof value === 'object' &&
          value !== null &&
          Object.values(value).every(
            (list: unknown): boolean =>
              Array.isArray(list) && list.length === NONE,
          ),
      ))
  )
}

/** The most bodies each camp can stand: its `count.max`, under the `slots` the camps before it leave when each of
 *  them stands its least (a camp whose `when` can fail may stand none). Without slots, its `count.max`. */
function campMost(
  camps: readonly CampParts[],
  slots: number | undefined,
): Map<string, number> {
  const most = new Map<string, number>()
  let least = NONE
  for (const camp of camps) {
    const room =
      slots === undefined ? camp.count.max : Math.max(NONE, slots - least)
    most.set(camp.id, Math.min(camp.count.max, room))
    least += always(camp.when) ? camp.count.min : NONE
  }
  return most
}

/** Whether a point stands inside its camp's disc or ring. */
function insideArea(
  area: CampParts['area'],
  at: readonly [number, number, number],
): boolean {
  if (area.kind === 'volume') {
    return false
  }
  const [east, , south] = at
  const far = Math.hypot(east - area.at[NONE], south - area.at[ONE])
  return area.kind === 'disc'
    ? far <= area.radius
    : far >= area.inner && far <= area.outer
}

/** A camp's points: the fixed count, a disc or ring holding each, each variant the species has, and room in the
 *  population's slots after every camp before it at its most (Codex r1: the slots never drop a fixed body). */
function pointErrors(
  camp: CampParts,
  context: CampPartContext,
  before: number,
): string[] {
  const where = `camp ${camp.id}`
  const { points } = camp
  if (points === undefined) {
    return []
  }
  const errors: string[] = []
  if (camp.count.min !== points.length || camp.count.max !== points.length) {
    errors.push(`${where}: a camp with points stands one body on each`)
  }
  if (camp.area.kind === 'volume') {
    errors.push(`${where}: a camp with points has a disc or ring area`)
  } else if (
    points.some(
      (point: Readonly<CampPoint>): boolean => !insideArea(camp.area, point.at),
    )
  ) {
    errors.push(`${where}: a point stands outside the camp's area`)
  }
  if (context.slots !== undefined && before + points.length > context.slots) {
    errors.push(`${where}: its points fit the slots the camps before it leave`)
  }
  const variants = context.variants.get(camp.species) ?? []
  for (const point of points) {
    if (point.variant !== undefined && !variants.includes(point.variant)) {
      errors.push(`${where}: ${camp.species} has no variant ${point.variant}`)
    }
  }
  return errors
}

/** A camp whose brain names a group controller has points (the roster names them) and a group word that agrees. */
function groupErrors(camp: CampParts, context: CampPartContext): string[] {
  const kind = camp.brain === null ? undefined : context.groups.get(camp.brain)
  if (kind === undefined) {
    return []
  }
  return [
    ...(camp.points === undefined
      ? [`camp ${camp.id}: a camp joins a group controller with fixed points`]
      : []),
    ...(camp.group !== undefined && GROUP_FAMILY[kind] !== camp.group
      ? [
          `camp ${camp.id}: its group ${camp.group} is not its controller's kind ${kind}`,
        ]
      : []),
  ]
}

/** A shelter on model placements needs a library row that shelters so. */
function shelterErrors(camp: CampParts, context: CampPartContext): string[] {
  const models = camp.shelter?.models
  const { shelters } = context
  if (models === undefined || shelters === undefined) {
    return []
  }
  const least = models.share ?? NONE
  return models.kinds.some(
    (kind: ShelterKind): boolean => (shelters.get(kind) ?? -ONE) >= least,
  )
    ? []
    : [
        `camp ${camp.id}: no models/library row shelters as ${models.kinds.join(' or ')}`,
      ]
}

/** A camp with points takes body ids no spawn row, counted copy or other camp's body may take (Codex r1: a camp
 *  without points keeps the old rule, its id apart from the spawn rows'). */
function bodyIdErrors(
  camps: readonly CampParts[],
  context: CampPartContext,
): string[] {
  const errors: string[] = []
  const seen = new Map<string, number>()
  // Codex HA15 r2: a drawn camp reserves only the ids of the bodies the slots let it stand
  const most = campMost(camps, context.slots)
  for (const id of [
    ...context.spawns,
    ...camps.flatMap((camp: CampParts): string[] =>
      camp.points === undefined
        ? campBodyIds(camp).slice(NONE, most.get(camp.id))
        : campBodyIds(camp),
    ),
  ]) {
    seen.set(id, (seen.get(id) ?? NONE) + ONE)
  }
  for (const camp of camps) {
    if (camp.points !== undefined) {
      for (const id of campBodyIds(camp)) {
        if ((seen.get(id) ?? NONE) > ONE) {
          errors.push(`camp ${camp.id}: body id ${id} is taken`)
        }
      }
    }
  }
  return errors
}

/** HA15's camp part rules over every camp: points, group controllers, shelter models and fixed body ids. */
function campPartErrors(
  camps: readonly CampParts[],
  context: CampPartContext,
): string[] {
  let before = NONE
  const errors: string[] = []
  for (const camp of camps) {
    errors.push(
      ...pointErrors(camp, context, before),
      ...groupErrors(camp, context),
      ...shelterErrors(camp, context),
    )
    before += camp.count.max
  }
  return [...errors, ...bodyIdErrors(camps, context)]
}

/** The shelter kinds `models/library` rows declare, each at its greatest share, or undefined with no sections. */
function sheltersOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlyMap<ShelterKind, number> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(ModelLibrarySchema, sections.get('models/library'))
  const shelters = new Map<ShelterKind, number>()
  for (const row of parsed.success ? parsed.output.models : []) {
    if (row.shelter !== undefined) {
      shelters.set(
        row.shelter.kind,
        Math.max(shelters.get(row.shelter.kind) ?? NONE, row.shelter.share),
      )
    }
  }
  return shelters
}

/** A limb pose row poses declared species only. */
function limbPoseErrors(
  rows: readonly Readonly<{ id: string; species: readonly string[] }>[],
  species: ReadonlySet<string>,
): string[] {
  return rows.flatMap(
    (row: Readonly<{ id: string; species: readonly string[] }>): string[] =>
      row.species
        .filter((id: string): boolean => !species.has(id))
        .map(
          (id: string): string =>
            `limb pose ${row.id}: species ${id} is not declared`,
        ),
  )
}

/** HOST-AUDIT Wave 2: the creature roster in creation order. Each camp's bodies come right after the row its
 *  `standsAfter` names, in camp order; a camp naming none stands before every row, as since 0.100. */
function campRosterOrder<Row extends Readonly<{ id: string }>>(
  rows: readonly Row[],
  camps: readonly Readonly<{ id: string; standsAfter?: string }>[],
  bodiesOf: (camp: string) => readonly Row[],
): Row[] {
  const after = (id?: string): Row[] =>
    camps
      .filter(
        (camp: Readonly<{ standsAfter?: string }>): boolean =>
          camp.standsAfter === id,
      )
      .flatMap((camp: Readonly<{ id: string }>): readonly Row[] =>
        bodiesOf(camp.id),
      )
  return [
    ...after(),
    ...rows.flatMap((row: Row): Row[] => [row, ...after(row.id)]),
  ]
}

export {
  always,
  campRosterOrder,
  BodyScheduleSchema,
  SCHEDULE_STATES_ONCE,
  CAMP_PART_ENTRIES,
  CampPointSchema,
  CampRankSchema,
  CampScaleSchema,
  LimbPoseRowSchema,
  LimbPosesSchema,
  SHELTER_KINDS,
  SHELTER_PART_ENTRIES,
  campBodyIds,
  campBodyRows,
  campMost,
  campPartErrors,
  campSizeRows,
  limbPoseErrors,
  sheltersOf,
}
export type {
  BodySchedule,
  CampKeepAway,
  CampPartContext,
  CampParts,
  CampPoint,
  CampScale,
  LimbPoseRow,
  LimbPoseRowInput,
  ShelterKind,
  ShelterModels,
}
