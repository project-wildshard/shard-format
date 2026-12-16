import {
  boolean,
  check,
  exactOptional,
  finite,
  maxValue,
  minValue,
  number,
  pipe,
  strictObject,
} from 'valibot'

import { MOUNT_RIDE_FIELDS } from './creature-mount-ride.ts'
import {
  MountSessionSchema,
  mountSessionRules,
} from './creature-mount-session.ts'
import { creatureContract } from './creature-skeletons.ts'
import { CreatureSocketNameSchema } from './creature-volumes.ts'

import type { CreatureSkeleton } from './creature-layers.ts'
import type { MountRelease, MountSpook } from './creature-mount-ride.ts'
import type { MountSession } from './creature-mount-session.ts'
import type { CreatureTrail } from './creature-skeletons.ts'
import type { GenericSchema } from 'valibot'

/** The seat socket both kit skeletons name. */
const DEFAULT_SEAT = 'seat'
/** Metres per second: past a galloping horse with room for a fast flyer. */
const MAX_GAIT = 40
const ZERO = 0
const PREVIOUS = 1

/** Ground speeds in metres per second, slowest first; trot and canter are optional steps between. */
interface MountGaits {
  walk: number
  trot?: number
  canter?: number
  gallop: number
}
/**
 * ONE-FORMAT CC40a (Q27, Q-S3, Q-C7, Q-CC42): a `mount` row makes any creature rideable by the one riding primitive.
 * `seat` names the socket the rider sits at (default `seat`), `fly` lets it take off on its species `flight` row.
 */
interface CreatureMount {
  seat?: string
  gaits: MountGaits
  fly?: boolean
  /** HOST-AUDIT HA17 (G9): riders it takes, turn rate (degrees/s), a jump (m), stamina, taming, what else ends a ride
   *  (dismount, death and a forced move always do) and the event the zone hears, whether it can be ridden indoors, a
   *  huge mount's deck on a movers row, and the saddle items that fit it. */
  riders?: number
  turn?: number
  jump?: number
  stamina?: { most: number; drain: number; regen: number }
  tame?: { hold: number; item?: string }
  release?: { on: MountRelease[]; hook: string }
  indoors?: boolean
  deck?: { mover: string; carry: boolean; clearance: number }
  saddles?: { item: string; speed?: number }[]
  /** HA17: the body speeds (m/s at scale 1) its stride trots and gallops at, the rhythm a spur is scored against. */
  stride?: { trot: number; gallop: number }
  /** HA17: a `world/tags` tag; the links carrying it are the roads the reins keep to. */
  roads?: string
  /** HA17: the hit a rider takes when a charging body throws them from a galloping mount. */
  thrown?: { damage: number; label: string }
  /** HA17: metres to the mount's right a rider stands down (`thrown` when thrown); the left past the cell's edge. */
  dismount?: { side: number; thrown?: number }
  /** HA17: the creature signals that spook it, and how long it bolts. */
  spook?: MountSpook
  /** HA17: the page's session for riding it (`creature-mount-session.ts`): one a shard. */
  session?: MountSession
}

/** A mount row as written: its session is admitted JSON. */
type CreatureMountInput = Omit<CreatureMount, 'session'> & { session?: unknown }

const gait = pipe(number(), finite(), minValue(ZERO), maxValue(MAX_GAIT))
const gaitsObject = strictObject(
  {
    walk: gait,
    trot: exactOptional(gait),
    canter: exactOptional(gait),
    gallop: gait,
  },
  'Unknown mount gait',
)
function rising(gaits: Readonly<MountGaits>): boolean {
  const steps = [gaits.walk, gaits.trot, gaits.canter, gaits.gallop].filter(
    (step): step is number => step !== undefined,
  )
  return steps.every(
    (step: number, at: number): boolean =>
      at === ZERO || step > (steps[at - PREVIOUS] ?? step),
  )
}
const CreatureMountSchema: GenericSchema<CreatureMountInput, CreatureMount> =
  strictObject(
    {
      seat: exactOptional(CreatureSocketNameSchema),
      gaits: pipe(
        gaitsObject,
        check(rising, 'Mount gaits rise from walk to gallop'),
      ),
      fly: exactOptional(boolean()),
      ...MOUNT_RIDE_FIELDS,
      session: exactOptional(MountSessionSchema),
    },
    'Unknown mount field',
  )

/** The parts of a species row the mount rules read. */
interface MountedSpecies {
  readonly id: string
  readonly mount?: {
    readonly seat?: string
    readonly fly?: boolean
    readonly thrown?: unknown
    readonly session?: {
      readonly owner?: string
      readonly taming?: { readonly publish?: string; readonly object?: string }
    }
  }
  readonly flight?: unknown
  readonly body?: {
    readonly skeleton?: CreatureSkeleton
    readonly trail?: CreatureTrail
    readonly volumes?: readonly { readonly part: string }[]
  }
}

function seatKnown(seat: string, body: MountedSpecies['body']): boolean {
  const parts = (body?.volumes ?? []).map(
    (volume: { readonly part: string }): string => volume.part,
  )
  if (parts.includes(seat)) {
    return true
  }
  // A GLB with its own rig names its sockets in its skin; admission checks the seat there.
  return (
    body?.skeleton === undefined ||
    Object.hasOwn(
      creatureContract({
        skeleton: body.skeleton,
        ...(body.trail === undefined ? {} : { trail: body.trail }),
      }).sockets,
      seat,
    )
  )
}

/** Each mount's references, as named refusals: a body to sit on, a seat it has, and a flight row to fly with. */

function seatRules(species: readonly MountedSpecies[]): string[] {
  return species.flatMap((row: MountedSpecies): string[] => {
    const { mount, body, id } = row
    if (mount === undefined) {
      return []
    }
    const seat = mount.seat ?? DEFAULT_SEAT
    return [
      ...(body === undefined ? [`Mount ${id} needs a body`] : []),
      ...(body !== undefined && !seatKnown(seat, body)
        ? [`Unknown mount seat ${seat} on ${id}`]
        : []),
      ...(mount.fly === true && row.flight === undefined
        ? [`Flying mount ${id} needs a flight row`]
        : []),
    ]
  })
}

/** The mount rows' refusals: each seat's, and the session's (one a shard). */
function creatureMountRules(species: readonly MountedSpecies[]): string[] {
  return [...seatRules(species), ...mountSessionRules(species)]
}

export type { CreatureMount, CreatureMountInput, MountGaits }
export type { MountRelease } from './creature-mount-ride.ts'
export { CreatureMountSchema, DEFAULT_SEAT, creatureMountRules }
