/**
 * HOST-AUDIT HA17 (G9, G16): the `follow` mover driver. A native platform the engine poses each tick from a named
 * `body` (a creature spawn placing one body, or a runtime actor): `offset` metres in the body's frame, turned with its
 * yaw plus `yaw`. `carry`: whether riders keep its momentum when they leave it; `clearance`: how far above the deck a
 * jumping rider still rides with it (a jump on a walking mount lands where it left). A huge mount's deck is one. It
 * keeps no state of its own. Plain data, no three.js.
 */
import {
  finite,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  pipe,
  string,
  tuple,
} from 'valibot'

import type { GenericSchema } from 'valibot'

/** The furthest a follow platform sits from its body on each axis, in metres. */
const REACH = 50
const LEAST_CLEARANCE = 0.5
const MOST_CLEARANCE = 20
const MAX_NAME = 128
const ONE = 1
const NO_YAW = 0

/** A follow driver row. */
interface MoverFollowDriverRows {
  kind: 'follow'
  body: string
  offset: [number, number, number]
  yaw?: number
  carry: boolean
  clearance: number
}
type Offset = [number, number, number]

/** A number from `least` to `most`. */
function between(least: number, most: number): GenericSchema<number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}

const axis = between(-REACH, REACH)
/** The followed body's name. */
const followBody: GenericSchema<string> = pipe(
  string(),
  minLength(ONE),
  maxLength(MAX_NAME),
)
/** Metres from the body, in its frame. */
const followOffset: GenericSchema<Offset> = tuple([axis, axis, axis])
/** Radians added to the body's yaw. */
const followYaw: GenericSchema<number> = between(-Math.PI, Math.PI)
/** Headroom over the deck, in metres. */
const followClearance: GenericSchema<number> = between(
  LEAST_CLEARANCE,
  MOST_CLEARANCE,
)

/** The lowered input of a follow driver: offset, yaw, carry (0 or 1) and clearance. It runs only on an `always`
 *  trigger without a clip. */
function followInput(
  driver: Readonly<{
    offset: readonly [number, number, number]
    yaw?: number
    carry: boolean
    clearance: number
  }>,
  trigger: Readonly<{ kind: string }>,
  clip: unknown,
): number[] {
  if (trigger.kind !== 'always' || clip !== undefined) {
    throw new Error('A follow driver takes an always trigger without a clip')
  }
  return [
    ...driver.offset,
    driver.yaw ?? NO_YAW,
    Number(driver.carry),
    driver.clearance,
  ]
}

export { followBody, followClearance, followInput, followOffset, followYaw }
export type { MoverFollowDriverRows }
