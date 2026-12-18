// oxlint-disable typescript/prefer-readonly-parameter-types -- a mend edits the shard it is handed, in place
/** FORMAT-PRUNE FP33 and FP44 (J486's delete at zero users): fields the shard schema no longer knows. Their own steps
 * dropped or renamed them on the way up (gone with the chain's steps in 0.122.0), but a copy written below them (a channel still on an older format, or a
 * made-up fixture carried to one) would keep them, and no reader could read it. So the chain mends every copy it
 * writes, whatever its target, into the one way that target already admits: `requires` with no `sdk` (optional in
 * every format), the old pointer as `shardfile` (FP8's rename, read since 0.1.0.1). A mend never writes the version. */
import { DELETED_LOOK_FIELDS } from './format-migration-deleted-look.ts'

import type { MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

/** FP44: the level manifest's and discovery mount's old name for the shard file pointer. */
const OLD_POINTER = 'gridShardfile'
const POINTER = 'shardfile'

/** One deleted field: what finds it in a copy and what mends it. */
interface DeletedField {
  readonly id: string
  readonly carries: (shard: Readonly<MigratingShard>) => boolean
  readonly mend: (shard: MigratingShard) => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether any object under `value` holds `key`. */
function holds(value: unknown, key: string): boolean {
  if (Array.isArray(value)) {
    return value.some((item: unknown): boolean => holds(item, key))
  }
  return (
    isRecord(value) &&
    (Object.hasOwn(value, key) ||
      Object.values(value).some((item: unknown): boolean => holds(item, key)))
  )
}

/** Each object under `value`, depth first. */
function objects(value: unknown, found: JsonRecord[]): JsonRecord[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      objects(item, found)
    }
  } else if (isRecord(value)) {
    found.push(value)
    for (const item of Object.values(value)) {
      objects(item, found)
    }
  }
  return found
}

/** Rename the old pointer key in place, keeping its position; naming two different files is refused, as the engine's
 * lift refuses it (`legacyPointer.ts`). */
function renamePointer(row: JsonRecord): void {
  const { [OLD_POINTER]: old, [POINTER]: now } = row
  if (now !== undefined && old !== undefined && now !== old) {
    throw new Error('A manifest names its shardfile once')
  }
  const entries = Object.entries(row)
  for (const [key] of entries) {
    Reflect.deleteProperty(row, key)
  }
  for (const [key, value] of entries) {
    if (key !== OLD_POINTER) {
      row[key] = value
    } else if (now === undefined && old !== undefined) {
      row[POINTER] = value
    }
  }
}

/** FP8's rename: every object holding the old pointer, in each section and each JSON cook mount, names `shardfile`. */
function renamePointers(shard: MigratingShard): void {
  const found: JsonRecord[] = []
  for (const value of [...shard.sections.values(), ...shard.mounts.values()]) {
    objects(value, found)
  }
  for (const row of found) {
    if (Object.hasOwn(row, OLD_POINTER)) {
      renamePointer(row)
    }
  }
}

/** FP33: `requires.sdk`, a copy of the format version nothing reads. */
function dropRequiresSdk(shard: MigratingShard): void {
  const { requires } = shard.index
  if (isRecord(requires)) {
    Reflect.deleteProperty(requires, 'sdk')
  }
}

const DELETED_FIELDS: readonly DeletedField[] = [
  ...DELETED_LOOK_FIELDS,
  {
    id: 'fp33-delete-requires-sdk',
    carries: (shard: Readonly<MigratingShard>): boolean => {
      const { requires } = shard.index
      return isRecord(requires) && Object.hasOwn(requires, 'sdk')
    },
    mend: dropRequiresSdk,
  },
  {
    id: 'fp44-delete-grid-pointer',
    carries: (shard: Readonly<MigratingShard>): boolean =>
      [...shard.sections.values(), ...shard.mounts.values()].some(
        (value: unknown): boolean => holds(value, OLD_POINTER),
      ),
    mend: renamePointers,
  },
]

/** The deleted fields `shard` still carries. */
function deletedFieldsIn(shard: Readonly<MigratingShard>): readonly string[] {
  return DELETED_FIELDS.filter((field: DeletedField): boolean =>
    field.carries(shard),
  ).map((field: DeletedField): string => field.id)
}

/** Mend each deleted field `shard` still carries; the ids of those it mended. */
function mendDeletedFields(shard: MigratingShard): readonly string[] {
  const mended: string[] = []
  for (const field of DELETED_FIELDS) {
    if (field.carries(shard)) {
      field.mend(shard)
      mended.push(field.id)
    }
  }
  return mended
}

const DELETED_FIELD_IDS: readonly string[] = DELETED_FIELDS.map(
  (field: DeletedField): string => field.id,
)

export { DELETED_FIELD_IDS, OLD_POINTER, deletedFieldsIn, mendDeletedFields }
