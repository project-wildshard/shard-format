// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA7 (G5, lane ha7-3): a colour function's home is a `look/look` `look.materials` graph entry. Each
 * `look/colour-functions` entry becomes `look.materials[<id>]`: `{ family: 'graph', graph, lowering: { locals, layout } }`.
 * The function's `name` is the material host's (the declaration it replaces) and its `input` the graph's sole param, so
 * the entry needs neither; `locals` and `layout` fix the program text, so the engine lowers the same program from either.
 *
 * It fills, never moves: an id is written only while `look.materials` has none of that name, and the section stays
 * until HA7's delete step (D). A same-version repair: format 0.118 admits the lowered entry. `affects: []`: while the
 * section stays the engine reads it, and the material lowers to the same program text (the engine's ha7-3 test).
 */
import { safeParse } from 'valibot'

import { ColourFunctionSchema } from './colourFunction.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { MaterialsSchema } from './materials.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const LOOK = 'look/look'
const SECTION = 'look/colour-functions'
const NONE = 0

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `look/look`'s look, when it has one. */
function lookOf(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(LOOK)
  const look = isRecord(section) ? section['look'] : undefined
  return isRecord(look) ? look : undefined
}

/** A section row as its lowered material entry, when the row is an admitted colour function. */
function entryOf(row: unknown): JsonRecord | undefined {
  const parsed = safeParse(ColourFunctionSchema, row)
  if (!parsed.success || !isRecord(row)) {
    return undefined
  }
  const { locals, layout } = parsed.output
  // The authored graph as it was written (the parse fills defaults), so the entry holds the section's bytes
  return { family: 'graph', graph: row['graph'], lowering: { locals, layout } }
}

/** The lowered entries the section's functions become, for the ids the catalogue does not hold (a function id that is
 * no material id, or a graph the catalogue refuses, stays in the section). */
function fills(shard: Readonly<MigratingShard>): Record<string, JsonRecord> {
  const look = lookOf(shard)
  const book = shard.sections.get(SECTION)
  const held = isRecord(look?.['materials']) ? look['materials'] : {}
  if (look === undefined || !isRecord(book)) {
    return {}
  }
  return Object.fromEntries(
    Object.entries(book).flatMap(
      ([id, row]: readonly [string, unknown]): [string, JsonRecord][] => {
        const entry = id in held ? undefined : entryOf(row)
        return entry !== undefined &&
          safeParse(MaterialsSchema, { [id]: entry }).success
          ? [[id, entry]]
          : []
      },
    ),
  )
}

/** The catalogue with the fills, when `look/look` still fits the source byte cap with them. */
function filled(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const added = fills(shard)
  const section = shard.sections.get(LOOK)
  const look = lookOf(shard)
  if (Object.keys(added).length === NONE || !isRecord(section) || !look) {
    return undefined
  }
  const held = isRecord(look['materials']) ? look['materials'] : {}
  const materials = { ...held, ...added }
  return fitsSourceBytes(shard, LOOK, {
    ...section,
    look: { ...look, materials },
  })
    ? materials
    : undefined
}

/** HA7: a `look/colour-functions` entry becomes a lowered `look.materials` graph of the same id. */
const colourFunctions: FormatMigration = {
  id: 'ha7-colour-functions',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const look = lookOf(shard)
    const materials = filled(shard)
    if (look !== undefined && materials !== undefined) {
      look['materials'] = materials
    }
  },
  repairs: (shard: MigratingShard): boolean => filled(shard) !== undefined,
}

export { colourFunctions }
