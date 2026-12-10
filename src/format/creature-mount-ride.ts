// oxlint-disable typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, typescript/consistent-type-definitions -- valibot check callbacks take its mutable output rows and nothing here writes them
/**
 * HOST-AUDIT HA17 (G9): the ride fields of a species `mount`, beside its seat and gaits (`creature-mount.ts`): riders,
 * turn rate, jump, stamina, taming, what else ends a ride and the event the zone hears, indoor riding, a huge mount's
 * deck on a movers row, and the saddle items that fit it. Then the reins' own reads: the `stride` a spur is scored
 * against (the body speeds, metres a second at scale 1, where its stride turns to a trot and a gallop), the `roads`
 * the reins keep to (a `world/tags` tag: the links carrying it, in declared order, are the road lines), and the
 * `thrown` hit a rider takes when a charging body (a stampede, a charge) strikes the mount hard at a gallop. And the
 * ride's own rules: where a rider stands down (`dismount`: metres to the mount's right, `thrown` when thrown, the left
 * when the right is past the cell's edge), and what spooks it (`spook`: creature signals by name; within `near` metres
 * it bolts `long` seconds, within `far` `short`; a `bite` signal bolts only the mount of the player nearest it).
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
  readonly tame: Optional<{ hold: number; item?: string }>
  readonly release: Optional<{ on: MountRelease[]; hook: string }>
  readonly indoors: Optional<boolean>
  readonly deck: Optional<{ mover: string; carry: boolean; clearance: number }>
  readonly saddles: Optional<{ item: string; speed?: number }[]>
  readonly stride: Optional<{ trot: number; gallop: number }>
  readonly roads: Optional<string>
  readonly thrown: Optional<{ damage: number; label: string }>
  readonly dismount: Optional<{ side: number; thrown?: number }>
  readonly spook: Optional<MountSpook>
}
/** HA17: what spooks a mount: creature signals by name, how long it bolts by distance, and a bite on its rider. */
type MountSpook = {
  signals: string[]
  near: number
  far: number
  long: number
  short: number
  bite?: { signal: string; seconds: number }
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
/** Metres a second at scale 1: a stride's least step and its fastest (the gaits' own ceiling). */
const MIN_STRIDE = 0.2
const MAX_STRIDE = 40
const MAX_DAMAGE = 10_000
const MAX_LABEL = 128
/** One line that starts with a mark (`place-tags.ts`'s meaning). */
const LINE = /^\S[^\n\r\u2028\u2029]*$/u
/** A `world/tags` tag id (`place-tags.ts`). */
const TAG = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u
const MAX_TAG = 64
const MAX_SIDE = 20
const MAX_BOLT = 30
const MAX_SPOOK_RANGE = 1000
const MAX_SIGNALS = 8
/** A creature event name's longest (`scriptGroupStepV2.ts`'s `event` names). */
const MAX_SIGNAL = 128
const between = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), finite(), minValue(least), maxValue(most))
const ref = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const stride = between(MIN_STRIDE, MAX_STRIDE)
const signal = pipe(string(), minLength(ONE), maxLength(MAX_SIGNAL))
const bolt = between(ZERO, MAX_BOLT)
const spookRange = between(ZERO, MAX_SPOOK_RANGE)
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
  stride: exactOptional(
    pipe(
      strictObject({ trot: stride, gallop: stride }),
      check(
        (row: { trot: number; gallop: number }): boolean =>
          row.trot < row.gallop,
        'a stride trots before it gallops',
      ),
    ),
  ),
  roads: exactOptional(pipe(string(), regex(TAG), maxLength(MAX_TAG))),
  thrown: exactOptional(
    strictObject({
      damage: between(ZERO, MAX_DAMAGE),
      label: pipe(
        string(),
        regex(LINE, 'a label is one line'),
        maxLength(MAX_LABEL),
      ),
    }),
  ),
  dismount: exactOptional(
    strictObject({
      side: between(ZERO, MAX_SIDE),
      thrown: exactOptional(between(ZERO, MAX_SIDE)),
    }),
  ),
  spook: exactOptional(
    pipe(
      strictObject({
        signals: pipe(
          array(signal),
          minLength(ONE),
          maxLength(MAX_SIGNALS),
          check(
            (names: string[]): boolean => new Set(names).size === names.length,
            'each spook signal once',
          ),
        ),
        near: spookRange,
        far: spookRange,
        long: bolt,
        short: bolt,
        bite: exactOptional(strictObject({ signal, seconds: bolt })),
      }),
      check(
        (row: MountSpook): boolean => row.near <= row.far,
        'a spook is near inside its far',
      ),
      check(
        (row: MountSpook): boolean =>
          row.bite === undefined || !row.signals.includes(row.bite.signal),
        'a bite signal is not also a spook signal',
      ),
    ),
  ),
}

export { MOUNT_RIDE_FIELDS }
export type { MountRelease, MountSpook }
