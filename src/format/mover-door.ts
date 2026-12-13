// oxlint-disable id-length -- a box's axes are x and z
/**
 * HOST-AUDIT HA12 (W4 cabin doors): the winch's `door` mode. A native platform that swings about its own origin (the
 * hinge, the row's `at`), between its rest yaw (shut) and that yaw less `angle` radians (open), eased in and out over
 * `seconds`, both ways. Its side is a world flag (`flag`, up while it stands open), so a room's save and an older save
 * that kept its doors as flags carry it with no new shape. Its boxes stand off while it swings and until no player is
 * within `rearm` metres of the hinge. A press toggles it; an interact trigger's `when` (a flag condition) is tested
 * against the presser's own books (J106), and `bar`, an exact baked box, stands for every player whose books fail it.
 * A new mode, not a change to `hinge`, so the hinge's identity (and every hinge user's proof) stays as it is.
 * Plain data, no three.js.
 */
import {
  array,
  check,
  exactOptional,
  finite,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  pipe,
  regex,
  strictObject,
  string,
} from 'valibot'

import type { GenericSchema } from 'valibot'

const MAX_SECONDS = 60
const LEAST = 0.005
const MAX_REARM = 10
const NAME_MAX = 96
const FLAG_MAX = 128
const CONDITION_NAMES = 64
const ONE = 1
const NONE = 0

/** A flag condition, as a quest gate's `opensWhen`. */
interface MoverWhenRows {
  all?: string[]
  any?: string[]
  none?: string[]
}
/** An exact baked box, as a native quest gate's. */
interface MoverDoorBarRows {
  x: number
  z: number
  hw: number
  hd: number
  yTop: number
  yBottom: number
}
/** A door driver row. */
interface MoverDoorDriverRows {
  kind: 'winch'
  mode: 'door'
  seconds: number
  angle: number
  rearm: number
  flag: string
  bar?: MoverDoorBarRows
}

/** A number from `least` to `most`. */
function between(least: number, most: number): GenericSchema<number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}

const flagName = pipe(string(), minLength(ONE), maxLength(NAME_MAX))
const flagNames = pipe(array(flagName), maxLength(CONDITION_NAMES))
/** The condition an interact trigger's press must pass in the presser's books. */
const moverWhen: GenericSchema<MoverWhenRows> = strictObject({
  all: exactOptional(flagNames),
  any: exactOptional(flagNames),
  none: exactOptional(flagNames),
})
const real = pipe(number(), finite())
/** The bar a door's `when` lifts per player: an exact baked box (centre x, z, half widths, top and bottom). */
const doorBar: GenericSchema<MoverDoorBarRows> = pipe(
  strictObject({
    x: real,
    z: real,
    hw: between(LEAST, MAX_REARM),
    hd: between(LEAST, MAX_REARM),
    yTop: real,
    yBottom: real,
  }),
  check(
    (box: Readonly<MoverDoorBarRows>): boolean => box.yTop > box.yBottom,
    'a bar stands above its bottom',
  ),
)
/** The world flag a door keeps its side in. */
const doorFlag: GenericSchema<string> = pipe(
  string(),
  regex(/^[A-Za-z][A-Za-z0-9._:-]*$/u),
  maxLength(FLAG_MAX),
)
/** Seconds a swing takes, either way. */
const doorSeconds: GenericSchema<number> = between(LEAST, MAX_SECONDS)
/** Radians the leaf turns from shut to open (its yaw goes down by them). */
const doorAngle: GenericSchema<number> = pipe(
  between(-Math.PI, Math.PI),
  check((angle: number): boolean => angle !== NONE, 'a door swings'),
)
/** Metres every player must be from the hinge before a still leaf collides again. */
const doorRearm: GenericSchema<number> = between(NONE, MAX_REARM)

/** The lowered input of a door: seconds, angle and rearm radius. It runs only on an ungated press without a clip. */
function doorInput(
  driver: Readonly<{ seconds: number; angle: number; rearm: number }>,
  trigger: Readonly<{ kind: string; permission?: number }>,
  clip: unknown,
): number[] {
  if (
    trigger.kind !== 'interact' ||
    trigger.permission !== NONE ||
    clip !== undefined
  ) {
    throw new Error('A door takes an ungated press without a clip')
  }
  return [driver.seconds, driver.angle, driver.rearm]
}

export {
  doorAngle,
  doorBar,
  doorFlag,
  doorInput,
  doorRearm,
  doorSeconds,
  moverWhen,
}
export type { MoverDoorBarRows, MoverDoorDriverRows, MoverWhenRows }
