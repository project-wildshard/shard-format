// oxlint-disable typescript/prefer-readonly-parameter-types -- a mend edits the shard it is handed, in place
/** HOST-AUDIT HA7's deletes (lanes ha7-2, ha7-3, ha7-4, ha7-5): the look rows an old copy still names. Each mend fills
 * `look/look` (or `look.materials`) from the old row, section or named file, as its migration does, then drops it. They
 * run with the FORMAT-PRUNE deleted fields (format-migration-deleted.ts). */
import { safeParse } from 'valibot'

import { ColourFunctionSchema } from './colourFunction.ts'
import { drawsToonDome } from './look-day-rules.ts'
import { toonLookRows } from './look-world-rows.ts'
import { MaterialsSchema } from './materials.ts'
import { postLookRows } from './post-lowering.ts'

import type { MigratingShard } from './format-migrations.ts'

/** One deleted look field: what finds it in a copy and what mends it. */
interface DeletedLookField {
  readonly id: string
  readonly carries: (shard: Readonly<MigratingShard>) => boolean
  readonly mend: (shard: MigratingShard) => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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

const COLOUR_FUNCTIONS = 'look/colour-functions'

/** HA7's delete (D, lane ha7-3): an old copy's colour functions fill their `look.materials` entries (as
 * `ha7-colour-functions` does), then the section goes. */
function loweredEntry(row: unknown): Record<string, unknown> | undefined {
  const parsed = safeParse(ColourFunctionSchema, row)
  if (!parsed.success || !isRecord(row)) {
    return undefined
  }
  const { locals, layout } = parsed.output
  return { family: 'graph', graph: row['graph'], lowering: { locals, layout } }
}

/** Each free id of `look.materials` filled with its function's lowered entry. */
function fillLowered(
  look: Record<string, unknown>,
  book: Readonly<Record<string, unknown>>,
): void {
  const materials = isRecord(look['materials']) ? look['materials'] : {}
  for (const [id, row] of Object.entries(book)) {
    const entry = id in materials ? undefined : loweredEntry(row)
    if (
      entry !== undefined &&
      safeParse(MaterialsSchema, { [id]: entry }).success
    ) {
      materials[id] = entry
    }
  }
  look['materials'] = materials
}

/** HA7's delete mend: fill each free id with its lowered entry, then drop the section. */
function dropColourFunctions(shard: MigratingShard): void {
  const book = shard.sections.get(COLOUR_FUNCTIONS)
  const section = shard.sections.get('look/look')
  const look = isRecord(section) ? section['look'] : undefined
  if (isRecord(book) && isRecord(look)) {
    fillLowered(look, book)
  }
  shard.sections.delete(COLOUR_FUNCTIONS)
}

const POST_FILE = 'look/post.json'
/** The index's files rows. */
function filesOf(shard: Readonly<MigratingShard>): readonly unknown[] {
  const { files } = shard.index
  return Array.isArray(files) ? files : []
}

/** Whether a files row names look/post.json. */
function isPostFile(row: unknown): boolean {
  return isRecord(row) && row['name'] === POST_FILE
}

/** The file's rows into `look/look` while it has a style and none of them (as `ha7-post` fills, with no byte-fit check,
 * which keeps the mend out of the chain's import cycle). */
// oxlint-disable-next-line eslint/max-statements -- the fill's guards read as one, as ha7-post's `filled` does
function fillPostRows(shard: MigratingShard): void {
  const section = shard.sections.get('look/look')
  const look = isRecord(section) ? section['look'] : undefined
  const style = isRecord(look) ? look['style'] : undefined
  const rows = postLookRows(shard.named?.get(POST_FILE))
  const post = isRecord(look) ? look['post'] : undefined
  if (
    !isRecord(look) ||
    !isRecord(style) ||
    rows === undefined ||
    style['chain'] !== undefined ||
    look['painted'] !== undefined ||
    (Array.isArray(post) && post.length > NONE)
  ) {
    return
  }
  look['post'] = rows.post
  look['style'] = { ...style, chain: rows.chain }
  if (rows.painted !== undefined) {
    look['painted'] = rows.painted
  }
}

/** HA7's delete (D, lane ha7-4): an old copy's look/post.json fills `look/look`'s rows (where the runner reads named
 * files), then the index stops naming the file. */
function dropPostFile(shard: MigratingShard): void {
  fillPostRows(shard)
  shard.index['files'] = filesOf(shard).filter(
    (row: unknown): boolean => !isPostFile(row),
  )
}

const TOON = 'look/toon'
const FIRST = 0

/** The section's rows into `look/look` while its style is the toon preset with no fog or shadows, it has no ground or
 * backdrop, and the first `world/days` row draws the toon sky (as `ha7-toon` fills, with no byte-fit check). */
// oxlint-disable-next-line eslint/max-statements -- the fill's guards read as one, as ha7-toon's do
function fillToonRows(shard: MigratingShard): void {
  const section = shard.sections.get('look/look')
  const look = isRecord(section) ? section['look'] : undefined
  const style = isRecord(look) ? look['style'] : undefined
  const lighting = isRecord(style) ? style['lighting'] : undefined
  const days = shard.sections.get('world/days')
  const rows =
    isRecord(days) && isRecord(days['rows']) ? days['rows']['days'] : undefined
  const toon = toonLookRows(shard.sections.get(TOON))
  if (
    !isRecord(look) ||
    !isRecord(style) ||
    toon === undefined ||
    !isRecord(lighting) ||
    lighting['preset'] !== 'toon' ||
    style['fog'] !== undefined ||
    style['shadows'] !== undefined ||
    look['ground'] !== undefined ||
    look['backdrop'] !== undefined ||
    !drawsToonDome(Array.isArray(rows) ? rows[FIRST] : undefined)
  ) {
    return
  }
  look['style'] = { ...style, fog: toon.fog, shadows: toon.shadows }
  look['ground'] = toon.ground
  look['backdrop'] = toon.backdrop
}

/** HA7's delete (D, lane ha7-5): an old copy's look/toon fills `look/look`'s rows, then the section and its index row
 * go. */
function dropToonSection(shard: MigratingShard): void {
  fillToonRows(shard)
  shard.sections.delete(TOON)
  const { sections } = shard.index
  if (Array.isArray(sections)) {
    shard.index['sections'] = sections.filter(
      (row: unknown): boolean => !isRecord(row) || row['name'] !== TOON,
    )
  }
}

const DELETED_LOOK_FIELDS: readonly DeletedLookField[] = [
  {
    id: 'ha7-delete-painterly-page',
    carries: carriesPainterlyPage,
    mend: dropPainterlyPage,
  },
  {
    id: 'ha7-delete-colour-functions',
    carries: (shard: Readonly<MigratingShard>): boolean =>
      shard.sections.has(COLOUR_FUNCTIONS),
    mend: dropColourFunctions,
  },
  {
    id: 'ha7-delete-post',
    carries: (shard: Readonly<MigratingShard>): boolean =>
      filesOf(shard).some((row: unknown): boolean => isPostFile(row)),
    mend: dropPostFile,
  },
  {
    id: 'ha7-delete-toon',
    carries: (shard: Readonly<MigratingShard>): boolean =>
      shard.sections.has(TOON),
    mend: dropToonSection,
  },
]

export { DELETED_LOOK_FIELDS }
