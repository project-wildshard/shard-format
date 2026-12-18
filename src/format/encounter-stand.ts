// oxlint-disable eslint/capitalized-comments, eslint/curly, eslint/id-length, eslint/no-continue, eslint/no-magic-numbers, eslint/no-nested-ternary, import/exports-last, import/group-exports, import/no-namespace, typescript/consistent-type-definitions, typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, unicorn/no-nested-ternary -- lane enc-home's stand rows (HA18), cut by f114 in 0.120.0 as the lane wrote them; tidying them is a follow-up row, not a reason to hold the cut
import * as v from 'valibot'

import { EliteEntryPageRowsSchema } from './eliteEntryRows.ts'

import type {
  EliteEntryPageRows,
  EliteEntryPageRowsInput,
} from './eliteEntryRows.ts'

/**
 * HOST-AUDIT HA18 (lane enc-home, format 0.120): how the engine stands an encounter's fight, on its own
 * `combat/encounters` row. Each kind holds what the native plan's fight host row held (`boss.arena`,
 * `boss.open-arena`, `boss.ground`, `encounter.patrol`), so a world that writes it needs no `server/boss` or
 * `server/patrol` section: the engine stands the same fight, in the same install place, from the row. A room fight's
 * `page` holds what its `arena-room.entry` page row held (the claims it binds, the reward model, the owner it
 * publishes), so the page stands its entry from the row too.
 */
export type EncounterStandRead =
  | { file: string; path?: string[] }
  | { section: string; path?: string[] }
  | { value: unknown }
/** A room fight's page entry: the arsenal claims it binds, its reward model and the owner it publishes. */
export type EncounterStandPage = {
  claims: string
  reward: string
  publish: string
  equipment?: 'held-finishes'
}
/** An indoor room fight (the King's kurgan): its room file, its body, its reward and the door it enters by. */
export type EncounterStandArena = {
  kind: 'arena'
  id: string
  file: string
  body: { kind: string; variant: string }
  reward: string
  entrance: [number, number, number, number]
  page?: EncounterStandPage
}
/** An open-sky fight (the Titan's): its fight and geometry files, its view, the groups it reads, its input and grants. */
export type EncounterStandOpenArena = {
  kind: 'open-arena'
  id: string
  fight: string
  geometry: string
  view: string
  groups: string
  input: { use: string; skip: string }
  target: string
  grants: { item: string; count: number }[]
  page?: EncounterStandPage
}
/** A ground fight (an open-ground boss): its roaming encounter's read and its binding. */
export type EncounterStandGround = {
  kind: 'ground'
  encounter: EncounterStandRead
  binding: unknown
}
/**
 * HOST-AUDIT HA18 (0.122.2): a patrol's elites, as the page stands them over its night: the owner it publishes, the
 * entry rows, the admission file, the models and programme owners, the ledges the wind elite perches on, and the
 * adventure, body, rock and taming its play entry binds. It holds what the `elite.construct` and `elite.entry` page
 * rows held; the night and the weather are the patrol page's own.
 */
export type EncounterStandElites<Rows = EliteEntryPageRows> = {
  owner: string
  rows: Rows
  admission: string
  models: string
  program: string
  ledges: { part: string; anchor: string }
  adventure: string
  body: string
  rock: { x: number; z: number; top: number }
  taming?: string
}
/**
 * HOST-AUDIT HA18 (0.122.2): a patrol's page: the night owner it publishes, the draws its two figures copy, the guest
 * whose declared programme its slots run, the weather owner whose clock it keeps, the dressing sites it stands at,
 * and its elites. It holds what the `timed.encounters` page row held; the rows' file is the stand's `rows`.
 */
export type EncounterStandPatrolPage<Rows = EliteEntryPageRows> = {
  owner: string
  draws: string
  guest: string
  weather: string
  sites?: string
  figures: { rider: string; captain: string; storm: 'rider' | 'captain' }
  elites?: EncounterStandElites<Rows>
}
/** A scheduled patrol (a night patrol): its step, its timed rows' file and the books and herds it reads. */
export type EncounterStandPatrol<Rows = EliteEntryPageRows> = {
  kind: 'patrol'
  step: string
  rows: string
  actors?: string
  looks: string
  herds: string
  external: EncounterStandRead
  page?: EncounterStandPatrolPage<Rows>
}
export type EncounterStand =
  | EncounterStandArena
  | EncounterStandOpenArena
  | EncounterStandGround
  | EncounterStandPatrol
/** A stand as written: a patrol's elite rows before their defaults. */
export type EncounterStandInput =
  | EncounterStandArena
  | EncounterStandOpenArena
  | EncounterStandGround
  | EncounterStandPatrol<EliteEntryPageRowsInput>
/** Every stand kind, in the install order the engine ranks them (ground and arena fights, then the patrol, then the open arena). */
export const ENCOUNTER_STAND_KINDS = [
  'ground',
  'arena',
  'patrol',
  'open-arena',
] as const

const key = v.pipe(v.string(), v.minLength(1), v.maxLength(240))
const path = v.pipe(v.array(key), v.maxLength(16))
const number = v.pipe(v.number(), v.finite())
const read: v.GenericSchema<EncounterStandRead> = v.union([
  v.strictObject({ file: key, path: v.exactOptional(path) }),
  v.strictObject({ section: key, path: v.exactOptional(path) }),
  v.strictObject({ value: v.unknown() }),
])
const page: v.GenericSchema<EncounterStandPage> = v.strictObject({
  claims: key,
  reward: key,
  publish: key,
  equipment: v.exactOptional(v.literal('held-finishes')),
})
// the same as the native plan's open-arena grants (nativeAssembly.ts)
const grant = v.strictObject({ item: key, count: number })
const elites = v.strictObject({
  owner: key,
  rows: EliteEntryPageRowsSchema,
  admission: key,
  models: key,
  program: key,
  ledges: v.strictObject({ part: key, anchor: key }),
  adventure: key,
  body: key,
  rock: v.strictObject({ x: number, z: number, top: number }),
  taming: v.exactOptional(key),
})
const patrolPage = v.strictObject({
  owner: key,
  draws: key,
  guest: key,
  weather: key,
  sites: v.exactOptional(key),
  figures: v.strictObject({
    rider: key,
    captain: key,
    storm: v.picklist(['rider', 'captain']),
  }),
  elites: v.exactOptional(elites),
})

export const EncounterStandSchema: v.GenericSchema<
  EncounterStandInput,
  EncounterStand
> = v.variant('kind', [
  v.strictObject({
    kind: v.literal('arena'),
    id: key,
    file: key,
    body: v.strictObject({ kind: key, variant: key }),
    reward: key,
    entrance: v.tuple([number, number, number, number]),
    page: v.exactOptional(page),
  }),
  v.strictObject({
    kind: v.literal('open-arena'),
    id: key,
    fight: key,
    geometry: key,
    view: key,
    groups: key,
    input: v.strictObject({ use: key, skip: key }),
    target: key,
    grants: v.pipe(v.array(grant), v.maxLength(16)),
    page: v.exactOptional(page),
  }),
  v.strictObject({
    kind: v.literal('ground'),
    encounter: read,
    binding: v.unknown(),
  }),
  v.strictObject({
    kind: v.literal('patrol'),
    step: key,
    rows: key,
    actors: v.exactOptional(key),
    looks: key,
    herds: key,
    external: read,
    page: v.exactOptional(patrolPage),
  }),
])

/** The stands' ids and page owners are each the row's own: no two rows stand the same host id, step or page owner. */
export function encounterStandsApart(
  rows: readonly Readonly<{ stand?: EncounterStand | undefined }>[],
): boolean {
  const ids: string[] = [],
    publish: string[] = []
  for (const { stand } of rows) {
    if (stand === undefined) continue
    ids.push(
      stand.kind === 'arena' || stand.kind === 'open-arena'
        ? stand.id
        : stand.kind === 'patrol'
          ? stand.step
          : 'ground',
    )
    if (
      (stand.kind === 'arena' || stand.kind === 'open-arena') &&
      stand.page !== undefined
    )
      publish.push(stand.page.publish)
  }
  return (
    new Set(ids).size === ids.length && new Set(publish).size === publish.length
  )
}
