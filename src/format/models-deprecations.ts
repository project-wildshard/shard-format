/** HOST-AUDIT: the named model files the model library replaces. Each is a deprecation: both validators warn on it and the corpus counts
 *  its kept users. The chain step that wrote the new shape went with the chain in 0.122.0. */

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const BOOK = 'models/island-library'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A deprecated model word: where it is and whether a file carries it. */
interface ModelDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: undefined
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
    migration: undefined,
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

export { MODEL_DEPRECATIONS }
