// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA7 (G5, G27, lane ha7-4): a named `look/post.json` post-graph look's home is `look/look`: a lowered
 * `look.post` entry, `look.style.chain` rows (its bloom side, its graph pass and uniforms) and `look.painted` (its painted
 * world). The rows are `postLookRows` of the file; `postLookOf` gives the engine the same row back.
 *
 * It fills, never moves: the rows are written only while the look has a style with no chain, no `look.post` entries
 * and no `look.painted`, and the file stays until HA7's delete step (D). It reads the file through `named` (the runner's
 * named JSON files); where a runner has none it does nothing. A same-version repair: format 0.118 admits the rows.
 * `affects: []`: the engine draws the same row from either home (the engine's ha7-4 test).
 */
import { fitsSourceBytes } from './format-migration-fit.ts'
import { postLookRows } from './post-lowering.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'
import type { PostLookRows } from './post-lowering.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const LOOK = 'look/look'
const FILE = 'look/post.json'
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

/** Whether the index names the named file. */
function namesFile(index: unknown): boolean {
  const files = isRecord(index) ? index['files'] : undefined
  return (
    Array.isArray(files) &&
    files.some(
      (file: unknown): boolean => isRecord(file) && file['name'] === FILE,
    )
  )
}

/** The look with the file's rows, when the look holds none of them yet and `look/look` still fits the source cap. */
function filled(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(LOOK)
  const look = lookOf(shard)
  const style = look?.['style']
  const post = look?.['post']
  const free =
    look !== undefined &&
    isRecord(style) &&
    style['chain'] === undefined &&
    look['painted'] === undefined &&
    (post === undefined || (Array.isArray(post) && post.length === NONE))
  const rows: PostLookRows | undefined =
    free && namesFile(shard.index)
      ? postLookRows(shard.named?.get(FILE))
      : undefined
  if (rows === undefined || !isRecord(section) || !isRecord(style)) {
    return undefined
  }
  const next = {
    ...look,
    post: rows.post,
    style: { ...style, chain: rows.chain },
    ...(rows.painted === undefined ? {} : { painted: rows.painted }),
  }
  return fitsSourceBytes(shard, LOOK, { ...section, look: next })
    ? next
    : undefined
}

/** HA7: a `look/post.json` post-graph look becomes `look/look` rows. */
const postGraphFile: FormatMigration = {
  id: 'ha7-post',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const next = filled(shard)
    const section = shard.sections.get(LOOK)
    if (next !== undefined && isRecord(section)) {
      section['look'] = next
    }
  },
  repairs: (shard: MigratingShard): boolean => filled(shard) !== undefined,
}

export { postGraphFile }
