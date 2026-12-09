// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/consistent-type-definitions, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA20 (G14): one senses and stealth primitive any zone switches on with rows. What a species senses is its
 * own row's `senses` (notice, sight, hearing by stance, and HA20's alert and lose timers, behind, height gap and light);
 * `actors/senses` holds the world's half. The player hides in declared cover (a field of tags, a shadow, a volume),
 * crouched or still, never while mounted or aboard, nor while a cover row's own exceptions hold; noise rows make a
 * sound with a radius that fades; an unaware foe takes more from an ambush; safe volumes bar or push foes (a motion
 * barrier the creature host enforces, not a sense); a talk line can hold off all damage.
 *
 * The engine emits `senses.noticed`, `senses.seen` and `senses.lost`; what being seen costs (a step fails, a gate
 * shuts) is the zone's quest rows or WASM, never a field here. Plain data and checks.
 */
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  string,
  strictObject,
} from 'valibot'

import type { GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const FIRST_VERSION = 1
const MAX_ID = 256
const MAX_ROWS = 256
const MAX_TAGS = 16
const MAX_RANGE = 500
const MAX_SECONDS = 600
const MAX_SPRINT = 4
const MAX_DAMAGE = 10
const MAX_PUSH = 50

const COVER_KINDS = ['field', 'shadow', 'volume'] as const
/** Mounted and aboard never hide; a cover row may also refuse these. */
const EXCEPTIONS = ['sprinting', 'striking'] as const
const NOISE_FROM = ['shot', 'sprint', 'land', 'strike', 'event'] as const
const SAFE_MODES = ['bar', 'push'] as const

/** A cover source: inside it, under these terms, a foe notices the player only within `notice` metres. */
type CoverRow = {
  id: string
  kind: (typeof COVER_KINDS)[number]
  tags: string[]
  notice: number
  crouch: boolean
  still: boolean
  except?: (typeof EXCEPTIONS)[number][]
}
/** A sound: heard within `radius`, fading over `fade` seconds. */
type NoiseRow = {
  id: string
  from: (typeof NOISE_FROM)[number]
  event?: string
  radius: number
  fade: number
}
/** A volume foes never enter (`bar`) or are pushed out of (`push`), with a grace on arrival. */
type SafeRow = {
  id: string
  tags: string[]
  mode: (typeof SAFE_MODES)[number]
  push?: number
  grace?: number
  layers?: string[]
}
type Senses = {
  version: typeof FIRST_VERSION
  cover?: CoverRow[]
  stance?: { crouch: number; sprint: number }
  noise?: NoiseRow[]
  /** `crit` is reserved (HD34: combat rules are reserved, no crit system yet); the engine ignores it. Still required,
   *  so a file without it still loads on an engine pinned to 0.95.0 to 0.97.0. */
  ambush?: { damage: number; crit: number }
  safe?: SafeRow[]
  talk?: { grace: boolean }
}

const between = (least: number, most: number): GenericSchema<number> =>
  pipe(number(), finite(), minValue(least), maxValue(most))
const refSchema = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const fraction = between(NONE, ONE)
const metres = between(NONE, MAX_RANGE)
const seconds = between(NONE, MAX_SECONDS)

/** A list of ids, each once. */
const listOf = <Value extends string>(
  item: GenericSchema<Value>,
  most: number,
): GenericSchema<Value[], Value[]> =>
  pipe(
    array(item),
    minLength(ONE),
    maxLength(most),
    check(
      (values: Value[]): boolean => new Set(values).size === values.length,
      'each once',
    ),
  )

/** Rows of a kind, ids (or the named key) each once. */
const rowsOf = <Row extends Record<string, unknown>>(
  row: GenericSchema<Row>,
  key: keyof Row & string,
): GenericSchema<Row[], Row[]> =>
  pipe(
    array(row),
    minLength(ONE),
    maxLength(MAX_ROWS),
    check(
      (rows: Row[]): boolean =>
        new Set(rows.map((entry: Row): unknown => entry[key])).size ===
        rows.length,
      `each ${key} once`,
    ),
  )

const CoverSchema: GenericSchema<CoverRow> = pipe(
  strictObject({
    id: refSchema,
    kind: picklist(COVER_KINDS),
    tags: listOf(refSchema, MAX_TAGS),
    notice: metres,
    crouch: boolean(),
    still: boolean(),
    except: exactOptional(listOf(picklist(EXCEPTIONS), EXCEPTIONS.length)),
  }),
  // Codex HA20 r1: cover hides a crouched or a still player, never one walking upright
  check(
    (row: CoverRow): boolean => row.crouch || row.still,
    'cover needs a crouch or stillness',
  ),
)

const NoiseSchema: GenericSchema<NoiseRow> = pipe(
  strictObject({
    id: refSchema,
    from: picklist(NOISE_FROM),
    event: exactOptional(refSchema),
    radius: between(ONE, MAX_RANGE),
    fade: seconds,
  }),
  check(
    (row: NoiseRow): boolean =>
      (row.from === 'event') === (row.event !== undefined),
    'an event noise names its event, and only it',
  ),
)

const SafeSchema: GenericSchema<SafeRow> = pipe(
  strictObject({
    id: refSchema,
    tags: listOf(refSchema, MAX_TAGS),
    mode: picklist(SAFE_MODES),
    push: exactOptional(between(ONE, MAX_PUSH)),
    grace: exactOptional(seconds),
    layers: exactOptional(listOf(refSchema, MAX_TAGS)),
  }),
  check(
    (row: SafeRow): boolean =>
      (row.mode === 'push') === (row.push !== undefined),
    'a push volume says how fast it pushes, and only it',
  ),
)

const SensesShape: GenericSchema<Senses, Senses> = strictObject({
  version: literal(FIRST_VERSION),
  cover: exactOptional(rowsOf(CoverSchema, 'id')),
  stance: exactOptional(
    strictObject({ crouch: fraction, sprint: between(ONE, MAX_SPRINT) }),
  ),
  noise: exactOptional(rowsOf(NoiseSchema, 'id')),
  ambush: exactOptional(
    // HOST-AUDIT HD34: `crit` is reserved, read by no engine until combat rules land
    strictObject({
      damage: between(ONE, MAX_DAMAGE),
      crit: fraction,
    }),
  ),
  safe: exactOptional(rowsOf(SafeSchema, 'id')),
  // Codex HA20 r1: while a talk line plays, nothing damages the player
  talk: exactOptional(strictObject({ grace: boolean() })),
})

/** The `actors/senses` section. Its shape is the schema itself, so the format lock walks every field and bound (Codex
 *  HA20 r2). */
const SensesSchema: GenericSchema<Senses, Senses> = SensesShape

export { COVER_KINDS, EXCEPTIONS, NOISE_FROM, SAFE_MODES, SensesSchema }
export type { CoverRow, NoiseRow, SafeRow, Senses }
