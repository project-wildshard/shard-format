// oxlint-disable complexity, curly, id-length, max-lines-per-function, max-statements, max-params, max-depth, no-magic-numbers, sort-vars, capitalized-comments, import/exports-last, import/group-exports, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, unicorn/no-array-callback-reference, unicorn/number-literal-case, unicorn/numeric-separators-style, eslint/max-lines, init-declarations -- a port of the engine's admission checks (engine shared/game/models/libraryGlb.ts, HOST-AUDIT HA11), kept in its form so both read alike until the engine imports this one
import { safeParse } from 'valibot'

import { ModelLibrarySchema } from './model-library.ts'

import type { ModelLibrary, ModelRow } from './model-library.ts'

/**
 * HOST-AUDIT HA11 (G6): the byte checks a `models/library` row's GLBs pass at admission. The row's names are promises
 * about the file: the mesh it draws (`mesh`, a lod's or a proxy's or a mesh collider's) is a mesh in that file, its
 * declared vertex channels ride every primitive it draws at their width, and a socket's `bone` is a joint of a skin in
 * the row's GLB. A file that breaks one is refused by name here, never found broken in the middle of a draw.
 *
 * A vertex channel `aName` (what a graph's `attribute` node reads) is the glTF custom attribute `_NAME`: glTF wants a
 * custom attribute to start with an underscore, and `_SWAY` is the channel the format's sway already names.
 */

/** glTF primitive mode 4; modes below it are points and lines. */
const TRIANGLES = 4
const GLB_MAGIC = 0x46546c67,
  GLB_VERSION = 2,
  JSON_CHUNK = 0x4e4f534a,
  HEADER = 20
/** glTF accessor types by their component count. */
const WIDTHS: Readonly<Record<string, number>> = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
}

/** The parts of a glTF document the checks read. */
export interface GlbDocument {
  readonly scene?: number
  readonly scenes?: readonly { readonly nodes?: readonly number[] }[]
  readonly nodes?: readonly {
    readonly name?: string
    readonly mesh?: number
    readonly children?: readonly number[]
    readonly skin?: number
    readonly extensions?: Readonly<Record<string, unknown>>
  }[]
  readonly meshes?: readonly {
    readonly name?: string
    readonly primitives?: readonly {
      readonly attributes?: Readonly<Record<string, number>>
      readonly mode?: number
      readonly targets?: readonly unknown[]
    }[]
  }[]
  readonly accessors?: readonly {
    readonly type?: string
    readonly count?: number
  }[]
  readonly skins?: readonly { readonly joints?: readonly number[] }[]
}

/** A GLB's JSON chunk, or why the bytes are not a GLB. */
export function glbDocument(bytes: Uint8Array): GlbDocument | string {
  if (bytes.byteLength < HEADER) return 'is shorter than a GLB header'
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) !== GLB_MAGIC)
    return 'is not a GLB (no glTF magic)'
  if (view.getUint32(4, true) !== GLB_VERSION) return 'is not a glTF 2 GLB'
  if (view.getUint32(8, true) !== bytes.byteLength)
    return 'has a GLB length that differs from its bytes'
  const length = view.getUint32(12, true)
  if (
    view.getUint32(16, true) !== JSON_CHUNK ||
    HEADER + length > bytes.byteLength
  )
    return 'has no JSON chunk first'
  try {
    const json: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(
        bytes.subarray(HEADER, HEADER + length),
      ),
    )
    if (typeof json !== 'object' || json === null || Array.isArray(json))
      return 'has a JSON chunk that is not an object'
    return json
  } catch {
    return 'has a JSON chunk that does not parse'
  }
}

/** The glTF attribute a declared vertex channel rides: `aSway` is `_SWAY`. */
export function libraryChannelAttribute(channel: string): string {
  return `_${channel.slice(1).toUpperCase()}`
}

/** The nodes of the default scene, each with its subtree, in order. */
function sceneNodes(doc: GlbDocument): number[] {
  const nodes = doc.nodes ?? [],
    out: number[] = [],
    seen = new Set<number>()
  const walk = (index: number): void => {
    if (seen.has(index) || nodes[index] === undefined) return
    seen.add(index)
    out.push(index)
    for (const child of nodes[index].children ?? []) walk(child)
  }
  for (const root of doc.scenes?.[doc.scene ?? 0]?.nodes ?? []) walk(root)
  return out
}

/**
 * The mesh nodes a name picks in a document's default scene, by the file's own names: every mesh node under a node of
 * that name (the node itself included), else every node drawing a mesh of that name; every mesh node with no name.
 * Empty: the name picks nothing. The drawing side picks the same nodes (`modelLibraryDraw`).
 */
export function glbPick(doc: GlbDocument, name: string | undefined): number[] {
  const nodes = doc.nodes ?? [],
    meshes = doc.meshes ?? [],
    inScene = sceneNodes(doc)
  const drawing = (index: number): boolean => {
    const mesh = nodes[index]?.mesh
    return typeof mesh === 'number' && meshes[mesh] !== undefined
  }
  if (name === undefined) return inScene.filter(drawing)
  const under = new Set<number>()
  const walk = (index: number): void => {
    if (under.has(index)) return
    under.add(index)
    for (const child of nodes[index]?.children ?? []) walk(child)
  }
  for (const index of inScene) if (nodes[index]?.name === name) walk(index)
  const byNode = inScene.filter(index => under.has(index) && drawing(index))
  if (byNode.length > 0) return byNode
  return inScene.filter(
    index => drawing(index) && meshes[nodes[index]?.mesh ?? -1]?.name === name,
  )
}

/** Why a picked node can't be a library mesh: a skinned or GPU-instanced node draws through its rig or its instances. */
function nodeRefusal(doc: GlbDocument, index: number): string | undefined {
  const node = doc.nodes?.[index]
  if (node?.skin !== undefined) return 'is skinned'
  if (node?.extensions?.['EXT_mesh_gpu_instancing'] !== undefined)
    return 'is GPU-instanced'
  // triangles, strips and fans draw as triangles; points and lines are not a model's surface
  const mesh =
    typeof node?.mesh === 'number' ? doc.meshes?.[node.mesh] : undefined
  if (
    (mesh?.primitives ?? []).some(
      primitive => (primitive.mode ?? TRIANGLES) < TRIANGLES,
    )
  )
    return 'draws points or lines'
  // a library mesh is drawn in the shape its vertices hold: morph weights would be dropped
  if (
    (mesh?.primitives ?? []).some(
      primitive => (primitive.targets?.length ?? 0) > 0,
    )
  )
    return 'has morph targets'
  return undefined
}

/** Whether `bone` names a node that is a joint of some skin. */
function isJoint(doc: GlbDocument, bone: string): boolean {
  const joints = new Set((doc.skins ?? []).flatMap(skin => skin.joints ?? []))
  return (doc.nodes ?? []).some(
    (node, i) => node.name === bone && joints.has(i),
  )
}

/** What a set of drawn nodes gets wrong against the row's channels: each primitive carries each channel at its width,
 *  one value per vertex. */
function channelErrors(
  doc: GlbDocument,
  picked: readonly number[],
  channels: NonNullable<ModelRow['channels']>,
  at: string,
): string[] {
  const errors: string[] = []
  const attributes = new Map<string, string>()
  for (const channel of channels) {
    const attribute = libraryChannelAttribute(channel.name),
      other = attributes.get(attribute)
    if (other !== undefined)
      errors.push(
        `${at}: vertex channels ${other} and ${channel.name} both ride ${attribute}`,
      )
    attributes.set(attribute, channel.name)
  }
  const meshes = [
    ...new Set(picked.map(index => doc.nodes?.[index]?.mesh ?? -1)),
  ]
  for (const channel of channels) {
    const attribute = libraryChannelAttribute(channel.name)
    for (const index of meshes) {
      const mesh = doc.meshes?.[index]
      for (const [p, primitive] of (mesh?.primitives ?? []).entries()) {
        const accessor = primitive.attributes?.[attribute],
          position = primitive.attributes?.['POSITION']
        const row =
          accessor === undefined ? undefined : doc.accessors?.[accessor]
        const width = WIDTHS[row?.type ?? '']
        const where = `${at} mesh ${mesh?.name ?? String(index)} primitive ${String(p)}`
        if (accessor === undefined)
          errors.push(
            `${where} lacks vertex channel ${channel.name} (${attribute})`,
          )
        else if (width !== channel.size)
          errors.push(
            `${where} carries ${channel.name} (${attribute}) ${String(width ?? 'of no type')} wide, not ${String(channel.size)}`,
          )
        else if (
          position !== undefined &&
          row?.count !== doc.accessors?.[position]?.count
        )
          errors.push(
            `${where} carries ${channel.name} (${attribute}) for ${String(row?.count ?? 0)} vertices, not its ${String(doc.accessors?.[position]?.count ?? 0)}`,
          )
      }
    }
  }
  return errors
}

/**
 * Every way a library's GLBs break what their rows say. `bytesOf` gives a product file's bytes by name (undefined: not
 * at hand, which the name check in the folder already refuses). Cards' images and far forms are images, not GLBs, and
 * are not read here.
 */
export function modelLibraryGlbErrors(
  library: Pick<ModelLibrary, 'models'>,
  bytesOf: (file: string) => Uint8Array | undefined,
): string[] {
  const docs = new Map<string, GlbDocument | string | undefined>()
  const read = (file: string): GlbDocument | string | undefined => {
    if (!docs.has(file)) {
      const bytes = bytesOf(file)
      docs.set(file, bytes === undefined ? undefined : glbDocument(bytes))
    }
    return docs.get(file)
  }
  const errors: string[] = []
  for (const row of library.models) {
    const at = (part: string): string => `models/library ${row.id} ${part}`
    /** A GLB a part names and the meshes it picks there; undefined when the file is not at hand or broken (said once). */
    const pick = (
      part: string,
      file: string | undefined,
      mesh: string | undefined,
    ): { doc: GlbDocument; meshes: number[] } | undefined => {
      if (file === undefined) return undefined
      const doc = read(file)
      if (doc === undefined) return undefined
      if (typeof doc === 'string') {
        errors.push(`${at(part)}: ${file} ${doc}`)
        return undefined
      }
      // one scene: the loader keeps a node's object mapping for one scene only, so a second would draw nothing
      if ((doc.scenes?.length ?? 0) > 1) {
        errors.push(
          `${at(part)}: ${file} holds ${String(doc.scenes?.length)} scenes; a library file holds one`,
        )
        return undefined
      }
      const meshes = glbPick(doc, mesh)
      if (meshes.length === 0) {
        errors.push(
          mesh === undefined
            ? `${at(part)}: ${file} holds no mesh`
            : `${at(part)}: ${file} holds no mesh named ${mesh}`,
        )
        return undefined
      }
      for (const index of meshes) {
        const refusal = nodeRefusal(doc, index)
        if (refusal !== undefined) {
          errors.push(
            `${at(part)}: ${file} node ${doc.nodes?.[index]?.name ?? String(index)} ${refusal}; a library mesh is a plain mesh`,
          )
          return undefined
        }
      }
      return { doc, meshes }
    }
    const own = pick('file', row.file, row.mesh)
    const channels = row.channels ?? []
    if (own !== undefined && channels.length > 0)
      errors.push(...channelErrors(own.doc, own.meshes, channels, at('file')))
    for (const [i, lod] of (row.lods ?? []).entries()) {
      const level = pick(
        `lod ${String(i)}`,
        lod.file ?? row.file,
        lod.mesh ?? (lod.file === undefined ? row.mesh : undefined),
      )
      if (level !== undefined && channels.length > 0)
        errors.push(
          ...channelErrors(
            level.doc,
            level.meshes,
            channels,
            at(`lod ${String(i)}`),
          ),
        )
    }
    if (row.shadow?.cast === 'proxy' && row.shadow.lod === undefined)
      pick('shadow proxy', row.shadow.file ?? row.file, row.shadow.mesh)
    for (const [i, collider] of (row.colliders ?? []).entries())
      if (collider.kind === 'mesh')
        pick(`collider ${String(i)}`, collider.file, collider.mesh)
    const bones = (row.sockets ?? []).filter(
      socket => socket.bone !== undefined,
    )
    if (bones.length > 0 && row.file !== undefined) {
      const doc = read(row.file)
      if (typeof doc === 'object')
        for (const socket of bones)
          if (!isJoint(doc, socket.bone ?? ''))
            errors.push(
              `${at(`socket ${socket.id}`)}: ${row.file} has no skin joint named ${socket.bone ?? ''}`,
            )
    }
  }
  return errors
}

/** Every product file a library row names for a GLB: its own, a lod's, a shadow proxy's and a mesh collider's. */
function libraryGlbNames(library: Pick<ModelLibrary, 'models'>): string[] {
  const names = new Set<string>()
  for (const row of library.models) {
    if (row.file !== undefined) names.add(row.file)
    for (const lod of row.lods ?? [])
      if (lod.file !== undefined) names.add(lod.file)
    if (row.shadow?.cast === 'proxy' && row.shadow.file !== undefined)
      names.add(row.shadow.file)
    for (const collider of row.colliders ?? [])
      if (collider.kind === 'mesh') names.add(collider.file)
  }
  return [...names]
}

/** Every product file a library row names for a far image: its own far form's and each variant's (Codex HA11 r1). */
function libraryFarNames(library: Pick<ModelLibrary, 'models'>): string[] {
  const names = new Set<string>()
  for (const row of library.models) {
    if (row.far !== undefined) names.add(row.far.file)
    for (const variant of row.variants ?? [])
      if (variant.far !== undefined) names.add(variant.far.file)
  }
  return [...names]
}

/**
 * HOST-AUDIT HA11, in the format's own folder admission (so a build receipt covers it): each GLB a `models/library`
 * row names (and each far image) is a named product file, and a GLB's bytes hold what the row says (`modelLibraryGlbErrors`). `files` are the
 * index rows; `assets` the admitted bytes by hash (`commons:<hash>` for a commons file).
 */
export function modelLibraryFolderErrors(
  library: Pick<ModelLibrary, 'models'> | undefined,
  files: readonly Readonly<{ name?: string; hash: string; commons?: true }>[],
  assets: ReadonlyMap<string, Uint8Array>,
): string[] {
  if (library === undefined) return []
  const refs = new Map(
    files.flatMap(file =>
      file.name === undefined
        ? []
        : [
            [
              file.name,
              file.commons === true ? `commons:${file.hash}` : file.hash,
            ] as const,
          ],
    ),
  )
  const missing = [...libraryGlbNames(library), ...libraryFarNames(library)]
    .filter(name => !refs.has(name))
    .map(
      name => `models/library names ${name}, which the product does not hold`,
    )
  return [
    ...missing,
    ...modelLibraryGlbErrors(library, name => {
      const ref = refs.get(name)
      return ref === undefined ? undefined : assets.get(ref)
    }),
  ]
}

/** A folder's `models/library` (raw, as the folder holds it) against its files, as validator warnings: GLBs missing
 *  or differing from their rows, and far images the product lacks. A section that does not parse is the section
 *  check's to refuse. Codex HA11 r1: a warning, not a refusal, so every product 0.99.0 admitted still admits; the D
 *  step makes it a refusal on folder and stream admission alike. */
export function modelLibraryWarnings(
  raw: unknown,
  files: readonly Readonly<{
    name?: string
    path?: string
    hash: string
    commons?: true
  }>[],
  assets: ReadonlyMap<string, Uint8Array>,
): string[] {
  const library = safeParse(ModelLibrarySchema, raw)
  let errors: string[]
  try {
    errors = library.success
      ? modelLibraryFolderErrors(library.output, files, assets)
      : []
  } catch (error) {
    // Codex HA11 r2: a GLB the reader can't walk is a warning too, never a thrown validation
    errors = [
      `a GLB could not be read (${error instanceof Error ? error.message : String(error)})`,
    ]
  }
  return errors.length === 0
    ? []
    : [
        `model library files: ${errors.slice(0, 8).join('; ')}${errors.length > 8 ? ` (+${String(errors.length - 8)} more)` : ''}`,
      ]
}
