// oxlint-disable typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, typescript/consistent-type-definitions -- valibot check callbacks take its mutable output rows and nothing here writes them
/**
 * HOST-AUDIT HA17 (G9): the ride fields of a species `mount`, beside its seat and gaits (`creature-mount.ts`): riders,
 * turn rate, jump, stamina, taming, what else ends a ride and the event the zone hears, indoor riding, a huge mount's
 * deck on a movers row, and the saddle items that fit it.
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
  strictObject,
  string,
} from 'valibot'

import type { ExactOptionalSchema, GenericSchema } from 'valibot'

/** The events beyond dismount, death and a forced move that hand a rider's body back. */
type MountRelease = 'hit' | 'fall' | 'water'
type Optional<Value> = ExactOptionalSchema<GenericSchema<Value>, undefined>
/** The ride fields' schemas, spread into the mount row. */
type MountRideEntries = {
  readonly riders: Optional<number>
  readonly turn: Optional<number>
  readonly jump: Optional<number>
  readonly stamina: Optional<{ most: number; drain: number; regen: number }>
  readonly tame: Optional<{ hold: number; item?: string; calm?: number }>
  readonly release: Optional<{ on: MountRelease[]; hook: string }>
  readonly indoors: Optional<boolean>
  readonly deck: Optional<{ mover: string; carry: boolean; clearance: number }>
  readonly saddles: Optional<{ item: string; speed?: number }[]>
}

const MAX_RIDERS = 8
const MAX_TURN = 720
const MAX_JUMP = 20
const MAX_SECONDS = 600
const MAX_STAMINA = 10_000
const MIN_CLEARANCE = 0.5
const MAX_CLEARANCE = 20
const MAX_BONUS = 2
const MAX_ID = 256
const MAX_SADDLES = 32
const MOUNT_RELEASES = 3
const ONE = 1
const ZERO = 0
const between = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), finite(), minValue(least), maxValue(most))
const ref = pipe(string(), minLength(ONE), maxLength(MAX_ID))
/** HA17: the ride fields beside the seat and gaits. */
const MOUNT_RIDE_FIELDS: MountRideEntries = {
  riders: exactOptional(
    pipe(number(), integer(), minValue(ONE), maxValue(MAX_RIDERS)),
  ),
  turn: exactOptional(between(ONE, MAX_TURN)),
  jump: exactOptional(between(ZERO, MAX_JUMP)),
  stamina: exactOptional(
    strictObject({
      most: between(ONE, MAX_STAMINA),
      drain: between(ZERO, MAX_STAMINA),
      regen: between(ZERO, MAX_STAMINA),
    }),
  ),
  tame: exactOptional(
    strictObject({
      hold: between(ZERO, MAX_SECONDS),
      item: exactOptional(ref),
      calm: exactOptional(between(ZERO, MAX_SECONDS)),
    }),
  ),
  release: exactOptional(
    strictObject({
      on: pipe(
        array(picklist(['hit', 'fall', 'water'])),
        maxLength(MOUNT_RELEASES),
        check(
          (on: MountRelease[]): boolean => new Set(on).size === on.length,
          'each release once',
        ),
      ),
      hook: ref,
    }),
  ),
  indoors: exactOptional(boolean()),
  deck: exactOptional(
    strictObject({
      mover: ref,
      carry: boolean(),
      clearance: between(MIN_CLEARANCE, MAX_CLEARANCE),
    }),
  ),
  saddles: exactOptional(
    pipe(
      array(
        strictObject({
          item: ref,
          speed: exactOptional(between(ZERO, MAX_BONUS)),
        }),
      ),
      minLength(ONE),
      maxLength(MAX_SADDLES),
      check(
        (rows: { item: string }[]): boolean =>
          new Set(rows.map((row: { item: string }): string => row.item))
            .size === rows.length,
        'each saddle item once',
      ),
    ),
  ),
}

export { MOUNT_RIDE_FIELDS }
export type { MountRelease }
