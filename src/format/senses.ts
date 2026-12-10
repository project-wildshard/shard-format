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
  integer,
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
/** A world field's last channel (RGBA). */
const MAX_CHANNEL = 3
const MAX_ICON = 64
const MAX_LABEL = 256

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
  /** HA20/HA7: a `field` cover read from a declared `look.fields` world field: in cover where `channel` is at least
   *  `min` at the player's feet (a sampled grass or scatter density). Its `tags` may then be empty. */
  worldField?: { id: string; channel: number; min: number }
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
/** HA20: the touch crouch disc the page draws: pressed it toggles crouch; shown while the player may crouch, lit while
 *  crouched. */
type CrouchDisc = { icon: string; label: string }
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
  crouchDisc?: CrouchDisc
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
    // HA20: a world-field cover may name no tags
    tags: pipe(
      array(refSchema),
      maxLength(MAX_TAGS),
      check(
        (values: string[]): boolean => new Set(values).size === values.length,
        'each once',
      ),
    ),
    notice: metres,
    crouch: boolean(),
    still: boolean(),
    except: exactOptional(listOf(picklist(EXCEPTIONS), EXCEPTIONS.length)),
    worldField: exactOptional(
      strictObject({
        id: refSchema,
        channel: pipe(
          number(),
          integer(),
          minValue(NONE),
          maxValue(MAX_CHANNEL),
        ),
        min: fraction,
      }),
    ),
  }),
  check(
    (row: CoverRow): boolean =>
      row.tags.length > NONE || row.worldField !== undefined,
    'cover names its tags or its world field',
  ),
  check(
    (row: CoverRow): boolean =>
      row.worldField === undefined || row.kind === 'field',
    'a world-field cover is a field cover',
  ),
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

/** A section whose senses read a crouch: a cover row that hides a crouched player, or a `stance` row. */
function readsCrouch(senses: Readonly<Senses>): boolean {
  return (
    senses.stance !== undefined ||
    (senses.cover ?? []).some((row: Readonly<CoverRow>): boolean => row.crouch)
  )
}

const SensesFields: GenericSchema<Senses, Senses> = strictObject({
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
  // HA20: the touch crouch disc the old stealth rows drew
  crouchDisc: exactOptional(
    strictObject({
      icon: pipe(string(), minLength(ONE), maxLength(MAX_ICON)),
      label: pipe(string(), maxLength(MAX_LABEL)),
    }),
  ),
})

const SensesShape: GenericSchema<Senses, Senses> = pipe(
  SensesFields,
  check(
    (senses: Senses): boolean =>
      senses.crouchDisc === undefined || readsCrouch(senses),
    'a crouch disc needs a crouch: a cover row that hides a crouched player, or a stance row',
  ),
)

/** The `actors/senses` section. Its shape is the schema itself, so the format lock walks every field and bound (Codex
 *  HA20 r2). */
const SensesSchema: GenericSchema<Senses, Senses> = SensesShape

/** HA20: a world-field cover names a declared `look.fields` field and one of its channels. */
function fieldCoverErrors(
  senses: Readonly<Senses>,
  fields: readonly Readonly<{ id: string; channels: number }>[],
): string[] {
  return (senses.cover ?? []).flatMap((row: Readonly<CoverRow>): string[] => {
    const { worldField } = row
    if (worldField === undefined) {
      return []
    }
    const field = fields.find(
      (entry: Readonly<{ id: string }>): boolean => entry.id === worldField.id,
    )
    return field === undefined || worldField.channel >= field.channels
      ? [
          `cover ${row.id}: world field ${worldField.id} channel ${String(worldField.channel)} is not declared in look.fields`,
        ]
      : []
  })
}

export {
  COVER_KINDS,
  fieldCoverErrors,
  EXCEPTIONS,
  NOISE_FROM,
  SAFE_MODES,
  SensesSchema,
}
export type { CoverRow, CrouchDisc, NoiseRow, SafeRow, Senses }
