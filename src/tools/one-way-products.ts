import { platformFileFamily } from '../format/platformFileFamilies.ts'

import type { SourceFile } from './one-way-source.ts'

interface ProductFacts {
  readonly slug: string
  readonly hosts: readonly string[]
  readonly pageKinds: readonly string[]
  readonly kinds: readonly string[]
  readonly missingLooks: number
  readonly manifestFields: readonly string[]
  /** HOST-AUDIT HA1: the platform sections it ships (`sections/<name>.json`). */
  readonly sections: readonly string[]
  /** HOST-AUDIT HA1: the registered named-file families its named JSON files match, by pattern. */
  readonly families: readonly string[]
  /** HOST-AUDIT HA1: its slug and display name, the zone-noun counter's words. */
  readonly names: readonly string[]
}
const NONE = 0
const ONE = 1
const repeatedFields = new Set([
  'sky',
  'atmosphere',
  'grade',
  'horizon',
  'spawn',
  'loadout',
  'weapon',
  'species',
  'spawns',
  'faunaTuning',
  'audio',
])
const SECTION_FILE = /^sections\/(?<name>.+)\.json$/u

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function object(value: unknown): Readonly<Record<string, unknown>> {
  return isObject(value) ? value : {}
}
function rows(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : []
}
function strings(values: readonly unknown[]): readonly string[] {
  return values.filter(
    (value: unknown): value is string => typeof value === 'string',
  )
}
function read(file: Readonly<SourceFile>): Readonly<Record<string, unknown>> {
  const data: unknown = JSON.parse(file.text)
  return object(data)
}
function section(
  files: readonly SourceFile[],
  name: string,
): Readonly<Record<string, unknown>> {
  const file = files.find(
    (candidate: Readonly<SourceFile>): boolean =>
      candidate.path === `sections/${name}.json`,
  )
  return file === undefined ? {} : read(file)
}
/** The engine hosts a product runs: a native assembly's features (the old home), or since FORMAT-PRUNE FP16 and FP21
 * the `hosts` rows of its server sections (`sections/server/<family>.json`). FP48 (opus-fp49, 11-24): reading only the
 * old home left the counter blind at 0 once every pin moved, so both homes count. */
function nativeHosts(files: readonly SourceFile[]): readonly string[] {
  return files.flatMap((file: Readonly<SourceFile>): readonly string[] => {
    const data = read(file)
    if (data['kind'] === 'native-assembly') {
      return strings(
        rows(data['features']).map(
          (feature: unknown): unknown => object(feature)['host'],
        ),
      )
    }
    return file.path.startsWith('sections/server/')
      ? strings(
          rows(data['hosts']).map(
            (host: unknown): unknown => object(host)['host'],
          ),
        )
      : []
  })
}
function speciesData(
  files: readonly SourceFile[],
): Readonly<Record<string, unknown>> {
  const actors = object(section(files, 'actors/species')['rows'])
  const materials = object(section(files, 'look/materials')['rows'])
  return {
    ...actors,
    looks: [...rows(actors['looks']), ...rows(materials['looks'])],
  }
}
function missingLooks(data: Readonly<Record<string, unknown>>): number {
  const looks = rows(data['looks']).map(
    (value: unknown): Readonly<Record<string, unknown>> => object(value),
  )
  return rows(data['species']).filter((value: unknown): boolean => {
    const row = object(value)
    const body = object(row['body'])
    return !looks.some(
      (look: Readonly<Record<string, unknown>>): boolean =>
        look['species'] === row['id'] ||
        (typeof body['look'] === 'string' && look['id'] === body['look']),
    )
  }).length
}

/** The level manifest's words another section repeats. FORMAT-PRUNE FP47 (J505 default, opus-pr6 11-24): `minimap` is
 * the manifest's own required field (its `openWater` and `outside` have no other home, OF6c kept it); only its `image`
 * repeats `look/map` (OF9b3), so `minimap` counts when it carries one. */
function repeatedManifestFields(
  manifest: Readonly<Record<string, unknown>>,
): readonly string[] {
  const fields = Object.keys(manifest).filter((name: string): boolean =>
    repeatedFields.has(name),
  )
  return Object.hasOwn(object(manifest['minimap']), 'image')
    ? [...fields, 'minimap']
    : fields
}

function sectionNames(files: readonly SourceFile[]): readonly string[] {
  return strings(
    files.map(
      (file: Readonly<SourceFile>): unknown =>
        SECTION_FILE.exec(file.path)?.groups?.['name'],
    ),
  )
}
/** A named JSON file's name and the schema id it declares: a client file's `jsonSchema.$comment`, a server file's
 * `schema` (`admission.server`). */
function namedJson(
  entry: unknown,
): readonly [string, string | undefined] | undefined {
  const { kind, name, schema, jsonSchema } = object(entry)
  if (kind !== 'json' || typeof name !== 'string') {
    return undefined
  }
  const source = schema ?? object(jsonSchema)['$comment']
  return [name, typeof source === 'string' ? source : undefined]
}
function familyOf(entry: unknown): string | undefined {
  const named = namedJson(entry)
  return named === undefined
    ? undefined
    : platformFileFamily(...named)?.pattern.source
}
function index(
  files: readonly SourceFile[],
): Readonly<Record<string, unknown>> {
  const file = files.find(
    (candidate: Readonly<SourceFile>): boolean =>
      candidate.path === 'shard.json',
  )
  return file === undefined ? {} : read(file)
}
/** HOST-AUDIT HA1: the registered families a product's named JSON files match, read from its `shard.json` the way
 * validation admits them (name and defining schema). */
function fileFamilies(files: readonly SourceFile[]): readonly string[] {
  const shard = index(files)
  const entries = [
    ...rows(shard['files']),
    ...rows(object(shard['admission'])['server']),
  ]
  return [
    ...new Set(
      strings(entries.map((entry: unknown): unknown => familyOf(entry))),
    ),
  ]
}
function shardNames(
  slug: string,
  files: readonly SourceFile[],
): readonly string[] {
  const identity = object(index(files)['identity'])
  return [...new Set(strings([slug, identity['slug'], identity['name']]))]
}

function productFacts(
  slug: string,
  files: readonly SourceFile[],
): ProductFacts {
  const declared = speciesData(files)
  const species = rows(declared['species'])
  return {
    slug,
    hosts: [...new Set(nativeHosts(files))],
    pageKinds: strings(
      rows(section(files, 'client/plan')['features']).map(
        (value: unknown): unknown => object(value)['kind'],
      ),
    ),
    kinds: strings(
      species.map((value: unknown): unknown => object(value)['kind']),
    ),
    missingLooks: missingLooks(declared),
    manifestFields: repeatedManifestFields(
      object(section(files, 'ui/level')['manifest']),
    ),
    sections: sectionNames(files),
    families: fileFamilies(files),
    names: shardNames(slug, files),
  }
}

/** HOST-AUDIT HA1 (SILLY-LIST S54): every name counts; J367 (7)'s `world.*`, `view.*` and `page.life` exclusions
 * hid a third of the one-user page kinds. */
function singleUse(
  products: readonly ProductFacts[],
  field: 'families' | 'hosts' | 'pageKinds' | 'sections',
): number {
  const users = new Map<string, Set<string>>()
  for (const product of products) {
    for (const name of product[field]) {
      const slugs = users.get(name) ?? new Set<string>()
      slugs.add(product.slug)
      users.set(name, slugs)
    }
  }
  return [...users.values()].filter(
    (slugs: ReadonlySet<string>): boolean => slugs.size === ONE,
  ).length
}

function productCounts(
  products: readonly ProductFacts[],
): Readonly<Record<string, number>> {
  return {
    'products.rows-without-look': products.reduce(
      (total: number, product: Readonly<ProductFacts>): number =>
        total + product.missingLooks,
      NONE,
    ),
    'products.repeated-manifest-fields': new Set(
      products.flatMap(
        (product: Readonly<ProductFacts>): readonly string[] =>
          product.manifestFields,
      ),
    ).size,
    'products.single-shard-server-hosts': singleUse(products, 'hosts'),
    'products.single-shard-page-features': singleUse(products, 'pageKinds'),
    'products.single-shard-sections': singleUse(products, 'sections'),
    'products.single-shard-file-families': singleUse(products, 'families'),
  }
}

export { productCounts, productFacts, section }
export type { ProductFacts }
