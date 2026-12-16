/**
 * HOST-AUDIT HA12 and HA13 (G1): the one-zone page words `world/pages` replaces. Their data lives in named files and
 * client plan kinds the chain cannot read (a step sees the index, sections and JSON cook mounts), so each is deprecated
 * with no migration: the shard writes its pages when it rebuilds (the Z step), and the D step deletes the words.
 */
const CURRENT = '0.1.0.6'
const NONE = 0

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A deprecated page word: where it is and whether a file carries it. */
interface PageDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** Whether the index lists a named file of these names, or one in these folders (HA12, lane ha12-2: a moved file keeps
 *  its word until the D step). */
function namesFile(
  index: unknown,
  names: ReadonlySet<string>,
  folders: readonly string[] = [],
): boolean {
  const files = isRecord(index) ? index['files'] : undefined
  return (
    Array.isArray(files) &&
    files.some(
      (row: unknown): boolean =>
        isRecord(row) &&
        typeof row['name'] === 'string' &&
        (names.has(row['name']) ||
          folders.some((folder: string): boolean =>
            String(row['name']).startsWith(folder),
          )),
    )
  )
}

/** Whether the client or server plan lists a feature of one of these kinds. */
function plansKind(
  sections: ReadonlyMap<string, unknown>,
  kinds: ReadonlySet<string>,
): boolean {
  return ['client/plan', 'server/plan'].some((name: string): boolean => {
    const plan = sections.get(name)
    const features = isRecord(plan) ? plan['features'] : undefined
    return (
      Array.isArray(features) &&
      features.some(
        (row: unknown): boolean =>
          isRecord(row) &&
          typeof row['kind'] === 'string' &&
          kinds.has(row['kind']),
      )
    )
  })
}

/** A deprecation for page kinds and the named files they read. */
function pageWord(
  id: string,
  words: Readonly<{
    kinds: readonly string[]
    files: readonly string[]
    folders?: readonly string[]
    replacement: string
    sections?: readonly string[]
    row?: string
  }>,
): PageDeprecation {
  const kinds = new Set(words.kinds)
  const files = new Set(words.files)
  const named = words.sections ?? []
  const sections = named.length > NONE ? `, sections ${named.join(', ')}` : ''
  return {
    id,
    path: `the page kinds ${words.kinds.join(', ') || '(none)'} and files ${words.files.join(', ') || '(none)'}${sections} (HOST-AUDIT ${words.row ?? 'HA12, HA13, G1'})`,
    since: CURRENT,
    replacement: words.replacement,
    migration: undefined,
    uses: (
      shard: Readonly<{
        index: unknown
        sections: ReadonlyMap<string, unknown>
      }>,
    ): boolean =>
      plansKind(shard.sections, kinds) ||
      namesFile(shard.index, files, words.folders) ||
      named.some((name: string): boolean => shard.sections.has(name)),
  }
}

/** HA12/HA13: the words the scene pages replace (deleted at their D step). */
const PAGE_DEPRECATIONS: readonly PageDeprecation[] = [
  pageWord('pages.biome-page', {
    kinds: ['world.forest-page'],
    files: ['world/forest-page.json', 'world/building-sites.json'],
    folders: ['world/biome-pages/', 'world/building-sites/'],
    replacement:
      'world/pages ground pages (terrain material, shadow flags by tag, scatter), indoor pages for roofs, and world/tags-tagged lamps in a lamp map',
  }),
  pageWord('pages.grass-page', {
    kinds: [],
    files: [],
    folders: ['world/population-fields/'],
    replacement:
      'world/pages scatter rows on a ground page (and world/water for its water)',
  }),
  pageWord('pages.cave-interior', {
    kinds: [],
    files: ['world/crag-cave.json', 'world/cave-interior.json'],
    folders: ['world/interior-shells/', 'world/interiors/'],
    replacement:
      'a world/pages cave page: its layer, box, mouths, own light, muted weather and exits',
  }),
  pageWord('pages.dressing', {
    // HOST-AUDIT HA13: world.dressing and world.baked are deleted; no kind is left for this word to watch
    kinds: [],
    files: [],
    replacement:
      'world/pages ground pages naming their world/scenes steps, scatter and shadow flags',
  }),
  pageWord('pages.page-movers', {
    kinds: ['world.movers'],
    files: [],
    replacement: 'world/movers rows and world/pages pages on their layer',
  }),
]

export { PAGE_DEPRECATIONS, pageWord }
