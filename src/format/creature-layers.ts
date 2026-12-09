import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  maxLength,
  maxEntries,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  regex,
  record,
  strictObject,
  string,
  tuple,
  union,
} from 'valibot'

import { abilityPushCheck, abilityPushFields } from './creature-ability-push.ts'
import { CreatureProjectileSchema } from './creature-projectile.ts'
import { CreatureSocketNameSchema } from './creature-volumes.ts'
import { CreatureSkinClipNameSchema } from './skinData.ts'
import { StrikeTellKindSchema } from './spawnCombat.ts'
import { HuntTuningSchema } from './speciesPrograms.ts'

import type { CreatureAbilityPush } from './creature-ability-push.ts'
import type { CreatureAttackable } from './creature-attackable.ts'
import type { CreatureBody } from './creature-body.ts'
import type { CreatureMount } from './creature-mount.ts'
import type { CreatureProjectile } from './creature-projectile.ts'
import type { CreatureSkinClipName } from './skinData.ts'
import type { StrikeTellKind } from './spawnCombat.ts'
import type { SpeciesData } from './speciesPrograms.ts'
import type { GenericSchema } from 'valibot'

/** Labels for quest and journal filters; these never choose mechanics. */
type CreatureType =
  | 'beast'
  | 'humanoid'
  | 'giant'
  | 'dragonkin'
  | 'undead'
  | 'elemental'
  | 'construct'
  | 'insect'
  | 'aquatic'
  | 'critter'
  | 'aberration'
type CreatureSkeleton = 'quadruped' | 'biped' | 'serpent'
type CreatureSize = 'tiny' | 'small' | 'medium' | 'large' | 'giant'
type CreatureReaction = 'passive' | 'skittish' | 'neutral' | 'aggressive'
type CreatureTuningScalar = number | boolean | string
type CreatureTuningValue =
  | CreatureTuningScalar
  | CreatureTuningScalar[]
  | Record<string, CreatureTuningScalar>
type CreatureTuning = Record<string, CreatureTuningValue>

/** The spawn supplies home position; these numbers control its return policy. */
interface CreatureTemperament {
  brain: string
  reaction: CreatureReaction
  leash: number
  assist: number
  home: { speed: number; stop: number }
  pack?: boolean
  territorial?: number
  ambush?: boolean
  flee?: number
  tuning?: NonNullable<SpeciesData['tuning']> | CreatureTuning
}
interface CreatureSenses {
  notice: number
  sight?: { range: number; cone: number; graze?: number }
  hearing?: { still: number; crouch: number; walk: number; sprint: number }
  reveal?: number
  /** HOST-AUDIT HA20 (G14): seconds before it raises the alarm and before it loses a target, its sight behind it
   *  (0 to 1), the largest height gap it sees across, and the light level below which its sight scales down. */
  alert?: number
  lose?: number
  behind?: number
  height?: number
  light?: { below: number; scale: number }
}
/** Ordered strike-row references. A scalar range means zero through that radius. */
interface CreatureAbility extends CreatureAbilityPush {
  use: string
  range: number | [number, number]
  cooldown: number
  weight: number
  hpBelow?: number
  damage?: number
  speed?: number
  windup?: number
  duration?: number
  from?: string
  clip?: CreatureSkinClipName
  tell?: StrikeTellKind
  projectile?: CreatureProjectile
}
type CreatureAbilityInput = Omit<CreatureAbility, 'clip'> & { clip?: string }
interface CreaturePresentation {
  blood: boolean
  sounds: {
    call?: string
    hurt?: string
    callVariants?: string[]
    callEvery?: [number, number]
  }
}
/** Additive fields: absence is preserved without injecting a default layer. */
interface CreatureLayers {
  type?: CreatureType
  body?: CreatureBody
  temperament?: CreatureTemperament
  senses?: CreatureSenses
  abilities?: CreatureAbility[]
  presentation?: CreaturePresentation
  /** CC40a: rideable by the riding primitive. */
  mount?: CreatureMount
  /** OF38a: whether its creatures can be attacked, and by what (J420 (2)); absent, by anything. */
  attackable?: CreatureAttackable
}

const ZERO = 0
const ONE = 1
const MAX_ID = 128
const MAX_SOUND = 4096
const MAX_RADIUS = 500
const MAX_SPEED = 15
const MAX_TIME = 86_400
const MAX_AMOUNT = 10_000_000
const MAX_CALLS = 32
const MAX_TUNING_FIELDS = 64

const id = pipe(string(), regex(/^[a-z][a-zA-Z0-9.:-]*$/u), maxLength(MAX_ID))
const sound = pipe(string(), minLength(ONE), maxLength(MAX_SOUND))
const scalar = pipe(number(), finite())
const radius = pipe(scalar, minValue(ZERO), maxValue(MAX_RADIUS))
/** HA20: a sense timer in seconds, and a share from none to all. */
const MAX_SENSE_SECONDS = 600
const senseSeconds = pipe(scalar, minValue(ZERO), maxValue(MAX_SENSE_SECONDS))
const speed = pipe(scalar, minValue(ZERO), maxValue(MAX_SPEED))
const unit = pipe(scalar, minValue(ZERO), maxValue(ONE))
const time = pipe(scalar, minValue(ZERO), maxValue(MAX_TIME))
const amount = pipe(scalar, minValue(ZERO), maxValue(MAX_AMOUNT))
const orderedRadius = pipe(
  tuple([radius, radius]),
  check<[number, number], 'Ordered creature ability range'>(
    ([near, far]: readonly [number, number]): boolean => near <= far,
    'Ordered creature ability range',
  ),
)
const orderedTime = pipe(
  tuple([time, time]),
  check<[number, number], 'Ordered creature call interval'>(
    ([near, far]: readonly [number, number]): boolean => near <= far,
    'Ordered creature call interval',
  ),
)
const tuningNumber = pipe(scalar, minValue(-MAX_AMOUNT), maxValue(MAX_AMOUNT))
const tuningScalar = union([tuningNumber, boolean(), sound])
const tuningList = pipe(array(tuningScalar), maxLength(MAX_CALLS))
const tuningObject = pipe(
  record(id, tuningScalar),
  maxEntries(MAX_TUNING_FIELDS),
)
const tuningValue = union([tuningScalar, tuningList, tuningObject])
const brainTuning = pipe(record(id, tuningValue), maxEntries(MAX_TUNING_FIELDS))
const tuning = union([HuntTuningSchema, brainTuning])

/** Schemas are separately bounded so their defining declaration stays small. */
const CreatureTypeSchema: GenericSchema<CreatureType> = picklist(
  [
    'beast',
    'humanoid',
    'giant',
    'dragonkin',
    'undead',
    'elemental',
    'construct',
    'insect',
    'aquatic',
    'critter',
    'aberration',
  ],
  'Unknown creature type',
)
const CreatureTemperamentSchema: GenericSchema<CreatureTemperament> =
  strictObject({
    brain: id,
    reaction: picklist(
      ['passive', 'skittish', 'neutral', 'aggressive'],
      'Unknown creature reaction',
    ),
    leash: radius,
    assist: radius,
    home: strictObject({ speed, stop: radius }),
    pack: exactOptional(boolean()),
    territorial: exactOptional(radius),
    ambush: exactOptional(boolean()),
    flee: exactOptional(unit),
    tuning: exactOptional(tuning),
  })
const sight = strictObject({
  range: radius,
  cone: pipe(scalar, minValue(ZERO), maxValue(Math.PI)),
  graze: exactOptional(radius),
})
const hearing = strictObject({
  still: radius,
  crouch: radius,
  walk: radius,
  sprint: radius,
})
const CreatureSensesSchema: GenericSchema<CreatureSenses> = strictObject(
  {
    notice: radius,
    sight: exactOptional(sight),
    hearing: exactOptional(hearing),
    reveal: exactOptional(radius),
    alert: exactOptional(senseSeconds),
    lose: exactOptional(senseSeconds),
    behind: exactOptional(unit),
    height: exactOptional(radius),
    light: exactOptional(strictObject({ below: unit, scale: unit })),
  },
  'Unknown creature sense',
)
const abilityRow = strictObject({
  use: id,
  range: union([radius, orderedRadius]),
  cooldown: time,
  weight: amount,
  hpBelow: exactOptional(unit),
  damage: exactOptional(amount),
  speed: exactOptional(amount),
  windup: exactOptional(time),
  duration: exactOptional(time),
  from: exactOptional(CreatureSocketNameSchema),
  clip: exactOptional(CreatureSkinClipNameSchema),
  ...abilityPushFields,
  tell: exactOptional(StrikeTellKindSchema),
  projectile: exactOptional(CreatureProjectileSchema),
})
const CreatureAbilitySchema: GenericSchema<
  CreatureAbilityInput,
  CreatureAbility
> = pipe(abilityRow, abilityPushCheck<CreatureAbility>())
const callVariants = pipe(array(sound), maxLength(MAX_CALLS))
const CreaturePresentationSchema: GenericSchema<CreaturePresentation> =
  strictObject({
    blood: boolean(),
    sounds: strictObject({
      call: exactOptional(sound),
      hurt: exactOptional(sound),
      callVariants: exactOptional(callVariants),
      callEvery: exactOptional(orderedTime),
    }),
  })

export {
  CreatureTypeSchema,
  CreatureTemperamentSchema,
  CreatureSensesSchema,
  CreatureAbilitySchema,
  CreaturePresentationSchema,
}
export type {
  CreatureAbilityInput,
  CreatureType,
  CreatureSkeleton,
  CreatureSize,
  CreatureReaction,
  CreatureTemperament,
  CreatureSenses,
  CreatureAbility,
  CreaturePresentation,
  CreatureLayers,
  CreatureTuningScalar,
  CreatureTuningValue,
  CreatureTuning,
}

export { CreatureBodySchema } from './creature-body.ts'
export { CreatureMountSchema, creatureMountRules } from './creature-mount.ts'
export {
  CreatureAttackableSchema,
  attackableBy,
} from './creature-attackable.ts'
export type { CreatureAttackable } from './creature-attackable.ts'
export type { CreatureBody } from './creature-body.ts'

// ONE-FORMAT OF30: a declared species row's optional view projection (rows.ts), lent from its own module
export { ActorProjectionV2Schema } from './actorProjectionV2.ts'
export type { ActorProjectionV2Rows } from './actorProjectionV2.ts'
