// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/**
 * HOST-AUDIT HA11 (G6, J486): one model library. A shard whose models sit in a one-zone book (`models/island-library`'s
 * fixed draws) gets each model that is a whole GLB file as a `models/library` row: its slot as the id, its file. Baked
 * geometry blocks and lane or inline draws are not files of the library's kind and stay in the book until the shard
 * rebuilds; so do the groups, figures and collections the book names.
 *
 * It fills, never moves: the library is written only while the shard has none, and the book stays until HA11's delete
 * step (D). A same-version repair: it writes what format 0.1.0.6 admits and runs on any file that still lacks the
 * library. It is the second chain step to add a section, so it adds the index row and the rebuild writes the bytes.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { ModelLibrarySchema, ModelRowSchema } from './model-library.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const SECTION = 'models/library'
const SCHEMA = `wildshard:${SECTION}@1`
const BOOK = 'models/island-library'
const NONE = 0
const ONE = 1
const SECOND = 2
/** A library id: a lower-case start, then lower-case letters, digits, dots, slashes and dashes. */
const ID = /^[a-z][a-z0-9._/-]*$/u
const MAX_ID = 128

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A book slot as a library id: camel case and spaces become dashes; anything else is left behind. */
function idOf(slot: unknown): string | undefined {
  if (typeof slot !== 'string') {
    return undefined
  }
  const id = slot
    .replaceAll(
      /(?<before>[a-z0-9])(?<capital>[A-Z])/gu,
      '$<before>-$<capital>',
    )
    .replaceAll(/[\s_]+/gu, '-')
    .toLowerCase()
  return ID.test(id) && id.length <= MAX_ID ? id : undefined
}

/** An id not yet taken: the id itself, else the id with the first free `-2`, `-3` ... */
function freeId(id: string, taken: ReadonlySet<string>): string {
  let candidate = id
  for (let suffix = SECOND; taken.has(candidate); suffix += ONE) {
    // Codex HA11 r2: the stem gives way so the id with its suffix stays within the limit
    const tail = `-${String(suffix)}`
    candidate = `${id.slice(NONE, MAX_ID - tail.length)}${tail}`
  }
  return candidate
}

/** The library row one draw gives: a whole GLB with a slot that makes an id; undefined otherwise. */
function rowOf(
  draw: unknown,
  taken: ReadonlySet<string>,
): JsonRecord | undefined {
  if (!isRecord(draw) || draw['baked'] !== undefined) {
    return undefined
  }
  const id = idOf(draw['slot'])
  const { file } = draw
  if (id === undefined || typeof file !== 'string') {
    return undefined
  }
  const row = { id: freeId(id, taken), file }
  // Codex HA11 r1: each candidate is checked alone, so one odd draw never stops the rest
  return safeParse(ModelRowSchema, row).success ? row : undefined
}

/** The book's whole-GLB draws as library rows; two slots that make one id (`crate`, `Crate`) get `crate`, `crate-2`. */
function rowsOf(shard: Readonly<MigratingShard>): JsonRecord[] {
  const book = shard.sections.get(BOOK)
  const draws = isRecord(book) ? book['draws'] : undefined
  const taken = new Set<string>()
  const rows: JsonRecord[] = []
  for (const draw of Array.isArray(draws) ? draws : []) {
    const row = rowOf(draw, taken)
    if (row !== undefined) {
      taken.add(String(row['id']))
      rows.push(row)
    }
  }
  return rows
}

/** The library to write, when the shard has none and the book gives an admitted one that fits the source bytes. */
function libraryOf(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  if (shard.sections.has(SECTION)) {
    return undefined
  }
  const models = rowsOf(shard)
  const library = { models }
  return models.length > NONE &&
    safeParse(ModelLibrarySchema, library).success &&
    fitsSourceBytes(shard, SECTION, library)
    ? library
    : undefined
}

/** HA11: a book's whole-GLB models become `models/library` rows. */
const modelLibrary: FormatMigration = {
  id: 'ha11-model-library',
  to: CURRENT,
  touches: 'data',
  // Codex HA11 r2: the engine reads none of it yet, so the cook's preparation stays good
  affects: [],
  apply: (shard: MigratingShard): void => {
    const library = libraryOf(shard)
    const rows: unknown = shard.index['sections']
    if (library !== undefined && Array.isArray(rows)) {
      shard.sections.set(SECTION, library)
      // The new section's index row; the rebuild writes its bytes and hash.
      rows.push({
        name: SECTION,
        path: `sections/${SECTION}.json`,
        schema: SCHEMA,
        hash: '',
        bytes: NONE,
      })
    }
  },
  repairs: (shard: MigratingShard): boolean =>
    Array.isArray(shard.index['sections']) && libraryOf(shard) !== undefined,
}

/** A deprecated model word: where it is and whether a file carries it. */
interface ModelDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** The one-zone model books kept in named files: each becomes `models/library` rows when its shard rebuilds. */
const BOOK_FILES = new Set([
  'models/fixed-geometry.json',
  'models/cover-phone.json',
  'models/cover-desktop.json',
  'models/gear-book.json',
  'models/shape-book.json',
  'models/cloud-specimen.json',
  'look/cover-appearance.json',
  'geometry/fixed-kits.json',
  'world/building-life.json',
  'world/cover-composition.json',
  'people/cards.json',
])

/** HOST-AUDIT HA11 (lane ha11-books and its sibling): the same books under their folder families. */
const BOOK_FOLDERS: readonly string[] = [
  'models/specimen-books/',
  'models/cloud-specimens/',
  'models/fixed-draws/',
  'look/appearances/',
]

/** Whether the index names one of the model book files. */
function namesBookFile(index: unknown): boolean {
  const files = isRecord(index) ? index['files'] : undefined
  return (
    Array.isArray(files) &&
    files.some(
      (row: unknown): boolean =>
        isRecord(row) &&
        typeof row['name'] === 'string' &&
        (BOOK_FILES.has(row['name']) ||
          BOOK_FOLDERS.some((folder: string): boolean =>
            String(row['name']).startsWith(folder),
          )),
    )
  )
}

/** HA11: the model books the one library replaces (deleted at HA11's D step). */
const MODEL_DEPRECATIONS: readonly ModelDeprecation[] = [
  {
    id: 'models.island-library',
    path: 'section models/island-library (HOST-AUDIT HA11, G6)',
    since: CURRENT,
    replacement:
      'models/library rows (whole-GLB draws are mended; baked blocks, groups and figures rebuild)',
    migration: 'ha11-model-library',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => shard.sections.has(BOOK),
  },
  {
    id: 'models.collection-displays',
    path: 'section collections/displays (HOST-AUDIT HA11, G6)',
    since: CURRENT,
    replacement: 'models/library rows placed by world/scenes',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => shard.sections.has('collections/displays'),
  },
  {
    id: 'models.book-files',
    path: 'the one-zone model book named files: fixed geometry, cover and specimen books, kit cards, building life and cover composition (HOST-AUDIT HA11, G6)',
    since: CURRENT,
    replacement:
      'models/library rows (lods, far cards, shadow proxies, channels, sockets, colliders, lights, cards)',
    migration: undefined,
    uses: (shard: Readonly<{ index: unknown }>): boolean =>
      namesBookFile(shard.index),
  },
]

export { MODEL_DEPRECATIONS, modelLibrary }
