// oxlint-disable unicorn/max-nested-calls, eslint/id-length -- valibot schemas nest their pieces; x and z are the ground's axes
/**
 * HOST-AUDIT HA17 (G9): a mount's page session, on its species `mount` row. Any zone with a mount writes it in place of
 * a `riding.session` plan row with its `riding/session.json`, a `riding/mounted-figure.json` and a `taming.entry` row:
 * the programs the page runs (the approach, the breaking, the ride, their initial values) and the reins' look, the
 * preset (mode, labels, taming and action rows), where a bonded mount rests and the taming rail, the naming panel, the
 * owner other plan rows name it by, the taming it publishes, and the figure seated on it. Its speeds, thrown hit and
 * roads are the mount's own `gaits`, `thrown` and `roads`; a mount whose server never throws its rider (no `thrown`)
 * names the page's thrown hit on its session instead.
 */
import {
  check,
  exactOptional,
  integer,
  intersect,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  pipe,
  record,
  regex,
  strictObject,
  string,
  unknown,
} from 'valibot'

import { MOUNT_RIDE_FIELDS } from './creature-mount-ride.ts'
import { isJsonData } from './json.ts'
import { MountedSpecimenSeatSchema } from './mountedSpecimenRows.ts'
import { ReturnProgramSchema } from './namedJsonContracts.ts'
import { PanelDefinitionSchema } from './panelTemplate.ts'
import { ReturnProgramDocumentSchema } from './returnProgramDocument.ts'
import {
  PageRidingPresetSchema,
  PageTamingBindingSchema,
  ReinPresentationSchema,
} from './riding.ts'

import type { MountedSpecimenSeatRows } from './mountedSpecimenRows.ts'
import type { PanelDefinition } from './panelTemplate.ts'
import type { ReturnProgramDocument } from './returnProgramDocument.ts'
import type {
  ClientRidingSessionRows,
  PageRidingPresetRows,
  PageTamingBindingRows,
  ReinPresentationRows,
} from './riding.ts'
import type { GenericSchema } from 'valibot'

/** A point on the ground (metres), and a resting one facing a point. */
type MountPoint = ClientRidingSessionRows['taming']['rail']
type MountRest = ClientRidingSessionRows['rest']
/** HA17: a mount's page session (above). */
interface MountSession {
  /** The entry owner other plan rows name the ride by (a stealth or elite entry's `riding`) */
  owner?: string
  preset: PageRidingPresetRows
  programs: {
    approach: ReturnProgramDocument
    breaking: ReturnProgramDocument
    riding: ReturnProgramDocument
    initial: Record<string, number>
    reins: ReinPresentationRows
  }
  rest: MountRest
  /** The taming binding and rail; `publish` names the taming owner (under the session's owner), `object` its debug name */
  taming: {
    binding: PageTamingBindingRows
    rail: MountPoint
    publish?: string
    object?: string
  }
  naming: {
    panel: PanelDefinition
    action: string
    maximum: number
    notice: string
    bondedFeat: string
  }
  /** The figure seated on the mount (the page's rider and the Explorer's specimen) */
  figure?: MountedSpecimenSeatRows
  /** The page's thrown hit, for a mount with no `thrown` of its own */
  thrown?: { damage: number; label: string }
}

const ONE = 1
const point = strictObject({ x: number(), z: number() })
const MAX_NAME = 128
const MAX_ID = 128
/** An entry owner id (`clientPlan.ts`'s). */
const id = pipe(
  string(),
  minLength(ONE),
  maxLength(MAX_ID),
  regex(/^[a-zA-Z][a-zA-Z0-9.-]*$/u),
)
const returnProgram: GenericSchema<unknown, ReturnProgramDocument> = pipe(
  unknown(),
  check(isJsonData),
  intersect([ReturnProgramSchema, ReturnProgramDocumentSchema]),
)
/** HA17: a mount's page session (above). */
const MountSessionSchema: GenericSchema<unknown, MountSession> = pipe(
  unknown(),
  check(isJsonData),
  strictObject(
    {
      owner: exactOptional(id),
      preset: PageRidingPresetSchema,
      programs: strictObject({
        approach: returnProgram,
        breaking: returnProgram,
        riding: returnProgram,
        initial: record(string(), number()),
        reins: ReinPresentationSchema,
      }),
      rest: strictObject({ ...point.entries, face: point }),
      taming: strictObject({
        binding: PageTamingBindingSchema,
        rail: point,
        publish: exactOptional(id),
        object: exactOptional(id),
      }),
      naming: strictObject({
        panel: PanelDefinitionSchema,
        action: string(),
        maximum: pipe(number(), integer(), minValue(ONE), maxValue(MAX_NAME)),
        notice: string(),
        bondedFeat: string(),
      }),
      figure: exactOptional(MountedSpecimenSeatSchema),
      thrown: MOUNT_RIDE_FIELDS.thrown,
    },
    'Unknown mount session field',
  ),
)

/** The parts of a species row the session rules read. */
interface SessionSpecies {
  readonly id: string
  readonly mount?: {
    readonly thrown?: unknown
    readonly session?: {
      readonly owner?: string
      readonly thrown?: unknown
      readonly taming?: { readonly publish?: string; readonly object?: string }
    }
  }
}

/** One session's refusals. */
function sessionRules(row: SessionSpecies): string[] {
  const session = row.mount?.session
  const thrown = row.mount?.thrown !== undefined
  const own = session?.thrown !== undefined
  const checks: readonly (readonly [boolean, string])[] = [
    [!thrown && !own, 'needs a thrown hit'],
    [thrown && own, "repeats the mount's thrown hit"],
    [
      session?.taming?.publish !== undefined && session.owner === undefined,
      'publishes its taming with no owner',
    ],
    [
      session?.taming?.object !== undefined &&
        session.taming.publish === undefined,
      'names a taming object it does not publish',
    ],
  ]
  return checks
    .filter(([refused]: readonly [boolean, string]): boolean => refused)
    .map(
      ([, why]: readonly [boolean, string]): string =>
        `Mount session on ${row.id} ${why}`,
    )
}

/** HA17: one session a shard, with one thrown hit (the mount's or its own); a published taming under the session's owner. */
function mountSessionRules(species: readonly SessionSpecies[]): string[] {
  const sessions = species.filter(
    (row: SessionSpecies): boolean => row.mount?.session !== undefined,
  )
  return [
    ...(sessions.length > ONE
      ? [
          `One mount session a shard: ${sessions.map((row: SessionSpecies): string => row.id).join(', ')}`,
        ]
      : []),
    ...sessions.flatMap((row: SessionSpecies): string[] => sessionRules(row)),
  ]
}

export { MountSessionSchema, mountSessionRules }
export type { MountPoint, MountSession }
