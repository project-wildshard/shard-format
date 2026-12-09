// oxlint-disable typescript/consistent-type-definitions -- part entries are type aliases (valibot entries need an index signature)
/**
 * HOST-AUDIT HA28 (G25): how a `setting` widget writes its value back. A setting is one player's choice made on their
 * own page. Besides its `writes` string field it may write
 *
 * - `index`: a declared numeric `player` state field that takes the chosen option's place in `options` (0 first),
 *   which a script reads without parsing a string and the wire carries as a number;
 * - an option's `flag`: a declared quest flag set on the player while that option is chosen and cleared when another
 *   is (each flag on one option).
 *
 * The page sends the choice; the authority writes the index and flags for that player only (`index` is `player`
 * state). A `writes` field in `shared` scope stays admitted as before: the authority writes it for the room.
 */
import {
  exactOptional,
  maxLength,
  minLength,
  picklist,
  pipe,
  regex,
  string,
  strictObject,
} from 'valibot'

import type { ExactOptionalSchema, GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_FIELD = 128
const FIELD = /^[a-z][a-z0-9_.-]*$/u

type PlayerField = { state: string; scope: 'player' }
type Optional<Value> = ExactOptionalSchema<GenericSchema<Value>, undefined>
type SettingWriteEntries = { readonly index: Optional<PlayerField> }
type SettingOptionEntries = { readonly flag: Optional<string> }

const playerField: GenericSchema<PlayerField> = strictObject({
  state: pipe(string(), regex(FIELD), maxLength(MAX_FIELD)),
  scope: picklist(['player']),
})

/** The setting entries this module adds. */
const SETTING_WRITE_ENTRIES: SettingWriteEntries = {
  index: exactOptional(playerField),
}

/** The option entries this module adds. */
const SETTING_OPTION_ENTRIES: SettingOptionEntries = {
  flag: exactOptional(pipe(string(), minLength(ONE), maxLength(MAX_ID))),
}

/** What these rules read of a setting row. */
type SettingWrites = {
  readonly id: string
  readonly writes: Readonly<{ state: string; scope: string }>
  readonly index?: Readonly<PlayerField>
  readonly options: readonly Readonly<{ id: string; flag?: string }>[]
}

/** Each setting flag on one option, and (given the quest flags) a declared flag. */
function settingWriteErrors(
  row: SettingWrites,
  flags: ReadonlySet<string> | undefined,
): string[] {
  const errors: string[] = []
  const named = row.options.flatMap(
    (option: Readonly<{ flag?: string }>): string[] =>
      option.flag === undefined ? [] : [option.flag],
  )
  if (new Set(named).size !== named.length) {
    errors.push(`ui ${row.id}: each setting flag on one option`)
  }
  if (
    flags !== undefined &&
    named.some((flag: string): boolean => !flags.has(flag))
  ) {
    errors.push(`ui ${row.id}: a setting flag is a declared quest flag`)
  }
  return errors
}

/** A declared state field as the index check reads it. */
type IndexField = {
  readonly name: string
  readonly min?: number | undefined
  readonly max?: number | undefined
}

/** Codex HA28 r1: the `index` field's bounds hold every option's place, 0 to the last. */
function settingIndexErrors(
  row: SettingWrites,
  fields: readonly IndexField[],
): string[] {
  const { index } = row
  const field =
    index === undefined
      ? undefined
      : fields.find((entry: IndexField): boolean => entry.name === index.state)
  const last = row.options.length - ONE
  return field !== undefined &&
    ((field.min ?? NONE) > NONE || (field.max ?? last) < last)
    ? [`ui ${row.id}: the index field's bounds hold every option's place`]
    : []
}

/** Codex HA28 r3: a setting that writes an index or flags owns its `writes` field, so another setting's choice
 *  never changes the string under its index and flags (settings with neither share as in 0.99.0). */
function sharedWriteErrors(rows: readonly SettingWrites[]): string[] {
  const field = (row: SettingWrites): string =>
    `${row.writes.scope}:${row.writes.state}`
  const owners = rows.filter(
    (row: SettingWrites): boolean =>
      row.index !== undefined ||
      row.options.some(
        (option: Readonly<{ flag?: string }>): boolean =>
          option.flag !== undefined,
      ),
  )
  return owners.some((owner: SettingWrites): boolean =>
    rows.some(
      (row: SettingWrites): boolean =>
        row !== owner && field(row) === field(owner),
    ),
  )
    ? ['a setting with an index or flags owns its writes field']
    : []
}

/** Codex HA28 r1, r2: a flag and an index field each belong to one setting, so one setting's change never clears
 *  another's chosen flag or rewrites its index. */
function settingFlagErrors(rows: readonly SettingWrites[]): string[] {
  const owners = rows.flatMap((row: SettingWrites): string[] => [
    ...new Set(
      row.options.flatMap((option: Readonly<{ flag?: string }>): string[] =>
        option.flag === undefined ? [] : [option.flag],
      ),
    ),
  ])
  const indexes = rows.flatMap((row: SettingWrites): string[] =>
    row.index === undefined ? [] : [row.index.state],
  )
  return [
    ...(new Set(owners).size === owners.length
      ? []
      : ['a setting flag belongs to one setting']),
    // Codex HA28 r2: one setting owns each index field, or one setting's change would rewrite another's place
    ...(new Set(indexes).size === indexes.length
      ? []
      : ['a setting index field belongs to one setting']),
    ...sharedWriteErrors(rows),
  ]
}

export {
  SETTING_OPTION_ENTRIES,
  SETTING_WRITE_ENTRIES,
  settingFlagErrors,
  settingIndexErrors,
  settingWriteErrors,
}
export type { IndexField, SettingWrites }
