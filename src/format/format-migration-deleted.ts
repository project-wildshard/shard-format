// oxlint-disable typescript/prefer-readonly-parameter-types -- a mend edits the shard it is handed, in place
/** FORMAT-PRUNE FP33 and FP44 (J486's delete at zero users): fields the shard schema no longer knows. Their own steps
 * drop or rename them on the way up, but a copy written below that step (a channel still on an older format, or a
 * made-up fixture carried to one) would keep them, and no reader could read it. So the chain mends every copy it
 * writes, whatever its target, into the one way that target already admits: `requires` with no `sdk` (optional in
 * every format), the old pointer as `shardfile` (FP8's rename, read since 0.1.0.1). A mend never writes the version. */
import { dropRequiresSdk } from './format-migration-envelope.ts'
import { OLD_POINTER, shardfilePointer } from './format-migration-prune.ts'

import type { MigratingShard } from './format-migrations.ts'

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

const PAINTERLY = 'look.painterly'
const PLANS = ['client/plan', 'server/plan'] as const
const RGB = 3
const NONE = 0

/** A plan section's painterly page rows. */
function painterlyRows(plan: unknown): readonly Record<string, unknown>[] {
  const features = isRecord(plan) ? plan['features'] : undefined
  return Array.isArray(features)
    ? features.filter(
        (row: unknown): row is Record<string, unknown> =>
          isRecord(row) && row['kind'] === PAINTERLY,
      )
    : []
}

/** Three finite numbers, as a style colour. */
function rgb(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === RGB &&
    value.every(
      (part: unknown): boolean =>
        typeof part === 'number' && Number.isFinite(part),
    )
  )
}

/** HA7's delete (D): a copy that still names the `look.painterly` page row. */
function carriesPainterlyPage(shard: Readonly<MigratingShard>): boolean {
  return PLANS.some(
    (name: string): boolean =>
      painterlyRows(shard.sections.get(name)).length > NONE,
  )
}

/** The style the row stood for (what `ha7-look-style` writes: shade and rim), when `look/look` has none; then the row
 *  leaves both plans (the client plan and its server mirror). */
function fillPainterlyStyle(shard: MigratingShard): void {
  const [row] = PLANS.flatMap(
    (name: string): readonly Record<string, unknown>[] =>
      painterlyRows(shard.sections.get(name)),
  )
  const section = shard.sections.get('look/look')
  const look = isRecord(section) ? section['look'] : undefined
  if (row !== undefined && isRecord(look) && look['style'] === undefined) {
    const params: Record<string, [number, number, number]> = {}
    if (rgb(row['shadeTint'])) {
      params['shade'] = row['shadeTint']
    }
    if (rgb(row['rimColor'])) {
      params['rim'] = row['rimColor']
    }
    look['style'] = { lighting: { preset: 'painterly', params } }
  }
}

/** The row leaves both plans once its style is filled. */
function dropPainterlyPage(shard: MigratingShard): void {
  fillPainterlyStyle(shard)
  for (const name of PLANS) {
    const plan = shard.sections.get(name)
    if (isRecord(plan) && Array.isArray(plan['features'])) {
      plan['features'] = plan['features'].filter(
        (item: unknown): boolean =>
          !(isRecord(item) && item['kind'] === PAINTERLY),
      )
    }
  }
}

const DELETED_FIELDS: readonly DeletedField[] = [
  {
    id: 'ha7-delete-painterly-page',
    carries: carriesPainterlyPage,
    mend: dropPainterlyPage,
  },
  {
    id: 'fp33-delete-requires-sdk',
    carries: (shard: Readonly<MigratingShard>): boolean => {
      const { requires } = shard.index
      return isRecord(requires) && Object.hasOwn(requires, 'sdk')
    },
    mend: dropRequiresSdk.apply,
  },
  {
    id: 'fp44-delete-grid-pointer',
    carries: (shard: Readonly<MigratingShard>): boolean =>
      [...shard.sections.values(), ...shard.mounts.values()].some(
        (value: unknown): boolean => holds(value, OLD_POINTER),
      ),
    mend: shardfilePointer.apply,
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

export { DELETED_FIELD_IDS, deletedFieldsIn, mendDeletedFields }
