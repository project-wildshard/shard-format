// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, typescript/consistent-type-definitions, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; a model row and its parts read as one; part entries are type aliases (valibot entries need an index signature); a valibot schema nests its pipes
/**
 * HOST-AUDIT HA11 (G6): one model library, the `models/library` section. Every model a shard draws (a building, a
 * prop, a creature's body, a held item, a card) is one row, however it was made: a GLB from a modelling tool or a scan,
 * or a model built in code and baked to a GLB at build time. A row says how the engine draws it near and far and what
 * it carries in the world:
 *
 * - **source**: `file` (a product file: a GLB, `mesh` one mesh in it) or `card` (a flat card: an image, or a
 *   `look.materials` graph, `size` metres, facing the camera or fixed).
 * - **lods**: lower levels by distance (`from` metres, or `{ phone, desktop }`), each its own file or mesh.
 * - **far**: a far `card` (one facing quad) or `impostor` (an atlas of `frames` views) from a distance. An impostor's
 *   atlas is `grid` [columns, rows] cells: columns are azimuth, from +z turning towards +x, rows are elevation, the
 *   image's top row the lowest view (the horizon for a `hemisphere`, straight below for a `sphere`), rising row by
 *   row (Codex HA11 r1: as the engine's draw picks its cell). A variant may carry its own far image in the same shape.
 * - **shadow**: what casts the shadow: the model itself, a `proxy` (a cheaper mesh or a lod level) or nothing.
 * - **channels**: the vertex channels the model carries for its material (name and size), which a graph's `attribute`
 *   node reads. A channel `aName` travels in the GLB as the custom attribute `_NAME` (glTF wants the underscore; `aSway`
 *   is `_SWAY`), on every primitive the row and its lods draw, one value per vertex at its size.
 * - **sockets**: named points (and an optional bone) items, riders and effects attach to.
 * - **colliders**: the one authoritative collider set (boxes, spheres, capsules, a mesh): never changed by tier.
 * - **lights**: light points it carries (a lantern's flame).
 * - **fadesForCamera**: it fades while it stands between the camera and the player.
 * - **contact**: a soft contact shadow under it.
 * - **shelter**: it keeps rain off what is under it, a `roof` or a tree's `crown`, and what share (HA9's cover map).
 * - **variants**: palette slots and part toggles per variant.
 *
 * Renderer-neutral: distances metres, angles radians, colours linear RGB. Plain data and checks, no three.js.
 */
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  integer,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  record,
  regex,
  safeParse,
  strictObject,
  strictTuple,
  string,
  union,
  unknown,
  variant,
} from 'valibot'

import { isJsonData } from './json.ts'

import type { GenericSchema } from 'valibot'

const MODEL_CATEGORIES = [
  'buildings',
  'nature',
  'creatures',
  'people',
  'gear',
  'props',
  'cards',
] as const
const MODEL_MADE = ['code', 'modelled', 'scan', 'generated', 'library'] as const

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_FILE = 512
const MAX_MODELS = 2048
const MAX_LODS = 6
const MAX_CHANNELS = 16
const MAX_CHANNEL_SIZE = 4
const MAX_SOCKETS = 64
const MAX_COLLIDERS = 256
const MAX_LIGHTS = 32
const MAX_VARIANTS = 128
const MAX_SLOTS = 32
const MIN_FRAMES = 4
const MAX_FRAMES = 256
const MAX_DISTANCE = 100_000
const MAX_SIZE = 10_000
const MIN_SOLID = 0.001
const MAX_INTENSITY = 1000
const MAX_LINEAR = 64
const HALF_TURNS = 2
const TURN = Math.PI * HALF_TURNS
const ID = /^[a-z][a-z0-9._/-]*$/u
const NAME = /^[A-Za-z][A-Za-z0-9_.-]*$/u
/** A variant slot: a name, never one an object's keys hide nor one cell bounds read as a box or a rectangle (Codex HA11
 *  r3: a palette slot `min` beside `max` reads as an AABB). */
const SLOT =
  /^(?!(?:constructor|prototype|min|max|[xz][01])$)[A-Za-z][A-Za-z0-9_.-]*$/u
/** The keys a parsed record drops without a word. */
const HIDDEN_KEYS: ReadonlySet<string> = new Set([
  'constructor',
  'prototype',
  '__proto__',
])
/** A vertex channel's name as a graph `attribute` node reads it (`aSway`: `a`, then a capital). */
const CHANNEL = /^a[A-Z][A-Za-z0-9]{0,31}$/u

type Point = [number, number, number]
type Rgb = [number, number, number]
type Distance = number | { phone: number; desktop: number }

type ModelCard = {
  image?: string
  material?: string
  size: [number, number]
  facing: 'camera' | 'upright' | 'fixed'
}
type ModelLod = { from: Distance; file?: string; mesh?: string }
type ModelFar = {
  kind: 'card' | 'impostor'
  from: Distance
  file: string
  size: [number, number]
  facing?: 'camera' | 'upright'
  frames?: number
  views?: 'ring' | 'hemisphere' | 'sphere'
  grid?: [number, number]
}
type ModelShadow =
  | { cast: 'self' }
  | { cast: 'none' }
  | { cast: 'proxy'; file?: string; mesh?: string; lod?: number }
type ModelChannel = { name: string; size: number }
type ModelSocket = { id: string; at: Point; yaw?: number; bone?: string }
type ModelCollider =
  | { kind: 'box'; centre: Point; half: Point; yaw?: number }
  | { kind: 'sphere'; centre: Point; radius: number }
  | { kind: 'capsule'; from: Point; to: Point; radius: number }
  | { kind: 'mesh'; file: string; mesh?: string }
type ModelLight = {
  at: Point
  colour: Rgb
  intensity: number
  radius: number
  flicker?: number
}
type ModelVariant = {
  id: string
  palette?: Record<string, Rgb>
  parts?: Record<string, boolean>
  /** HA11: this variant's own far image (the row's far form's kind, size, facing and grid), else the row's. */
  far?: { file: string }
}
/** One model of the library. */
type ModelRow = {
  id: string
  category?: (typeof MODEL_CATEGORIES)[number]
  made?: (typeof MODEL_MADE)[number]
  file?: string
  mesh?: string
  card?: ModelCard
  material?: string
  lods?: ModelLod[]
  far?: ModelFar
  shadow?: ModelShadow
  channels?: ModelChannel[]
  sockets?: ModelSocket[]
  colliders?: ModelCollider[]
  lights?: ModelLight[]
  fadesForCamera?: boolean
  contact?: { radius: number; strength: number }
  shelter?: { kind: 'roof' | 'crown'; share: number }
  variants?: ModelVariant[]
}
/** The `models/library` section. */
type ModelLibrary = { models: ModelRow[] }

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}
function whole(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), integer(), minValue(least), maxValue(most))
}
function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}
/** A distance's value on one tier. */
function distanceOn(value: Distance, tier: 'phone' | 'desktop'): number {
  return typeof value === 'number' ? value : value[tier]
}

const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const name = pipe(string(), regex(NAME), maxLength(MAX_ID))
const file = pipe(string(), regex(/^\S+$/u), maxLength(MAX_FILE))
const real = bounded(-MAX_DISTANCE, MAX_DISTANCE)
const point: GenericSchema<Point, Point> = strictTuple([real, real, real])
const share = bounded(NONE, ONE)
const metres = bounded(NONE, MAX_DISTANCE)
const extent = bounded(NONE, MAX_SIZE)
/** A size that must be more than nothing: a card's side, a collider's extent. */
const solid = bounded(MIN_SOLID, MAX_SIZE)
const yaw = bounded(-TURN, TURN)
const linear: GenericSchema<Rgb, Rgb> = strictTuple([
  bounded(NONE, MAX_LINEAR),
  bounded(NONE, MAX_LINEAR),
  bounded(NONE, MAX_LINEAR),
])
const distance: GenericSchema<Distance, Distance> = union([
  metres,
  strictObject({ phone: metres, desktop: metres }),
])

const ModelCardSchema: GenericSchema<ModelCard, ModelCard> = pipe(
  strictObject({
    image: exactOptional(file),
    material: exactOptional(id),
    size: strictTuple([solid, solid]),
    facing: picklist(['camera', 'upright', 'fixed']),
  }),
  check(
    (card: ModelCard): boolean =>
      (card.image === undefined) !== (card.material === undefined),
    'a card shows an image or a look.materials graph',
  ),
)
const ModelLodSchema: GenericSchema<ModelLod, ModelLod> = pipe(
  strictObject({
    from: distance,
    file: exactOptional(file),
    mesh: exactOptional(name),
  }),
  check(
    (row: ModelLod): boolean =>
      row.file !== undefined || row.mesh !== undefined,
    'a lod level names its file or mesh',
  ),
)
/** Codex HA11 r2: an impostor's atlas is `grid` columns (azimuth steps from +z turning towards +x) by rows (elevation
 * bands: one for a ring, the horizon up for a hemisphere, the bottom up for a sphere), its frames exactly. */
function gridHolds(
  grid: [number, number] | undefined,
  frames: number,
  views: 'ring' | 'hemisphere' | 'sphere',
): boolean {
  if (grid === undefined) {
    return false
  }
  const [columns, rows] = grid
  return columns * rows === frames && (views !== 'ring' || rows === ONE)
}
const ModelFarSchema: GenericSchema<ModelFar, ModelFar> = pipe(
  strictObject({
    kind: picklist(['card', 'impostor']),
    from: distance,
    file,
    size: strictTuple([solid, solid]),
    facing: exactOptional(picklist(['camera', 'upright'])),
    frames: exactOptional(whole(MIN_FRAMES, MAX_FRAMES)),
    views: exactOptional(picklist(['ring', 'hemisphere', 'sphere'])),
    grid: exactOptional(
      strictTuple([whole(ONE, MAX_FRAMES), whole(ONE, MAX_FRAMES)]),
    ),
  }),
  check(
    (row: ModelFar): boolean =>
      row.kind === 'impostor'
        ? row.frames !== undefined &&
          row.views !== undefined &&
          row.facing === undefined &&
          gridHolds(row.grid, row.frames, row.views)
        : row.frames === undefined &&
          row.views === undefined &&
          row.grid === undefined &&
          row.facing !== undefined,
    'an impostor says its frames and the views they cover (a ring round the model, a hemisphere or a sphere, laid out row by row in the atlas); a far card says how it faces',
  ),
)
const ModelShadowSchema: GenericSchema<ModelShadow, ModelShadow> = union([
  strictObject({ cast: literal('self') }),
  strictObject({ cast: literal('none') }),
  strictObject({
    cast: literal('proxy'),
    file: exactOptional(file),
    mesh: exactOptional(name),
    lod: exactOptional(whole(NONE, MAX_LODS - ONE)),
  }),
])
/** A proxy is a lod level the row has, or a file or mesh, never both. */
function proxyNamed(
  shadow: ModelShadow | undefined,
  lods: number,
  glb: boolean,
): boolean {
  if (shadow?.cast !== 'proxy') {
    return true
  }
  const named = shadow.file !== undefined || shadow.mesh !== undefined
  if (shadow.lod !== undefined) {
    return !named && shadow.lod < lods
  }
  // Codex HA11 r1: a mesh alone is a mesh of the row's own GLB, so the row must have one
  return named && (shadow.file !== undefined || glb)
}
const ModelColliderSchema: GenericSchema<ModelCollider, ModelCollider> =
  variant('kind', [
    strictObject({
      kind: literal('box'),
      centre: point,
      half: strictTuple([solid, solid, solid]),
      yaw: exactOptional(yaw),
    }),
    strictObject({ kind: literal('sphere'), centre: point, radius: solid }),
    strictObject({
      kind: literal('capsule'),
      from: point,
      to: point,
      radius: solid,
    }),
    strictObject({ kind: literal('mesh'), file, mesh: exactOptional(name) }),
  ])
const ModelLightSchema: GenericSchema<ModelLight, ModelLight> = strictObject({
  at: point,
  colour: linear,
  intensity: bounded(NONE, MAX_INTENSITY),
  radius: extent,
  flicker: exactOptional(share),
})
const slots = <Value>(
  value: GenericSchema<Value, Value>,
): GenericSchema<Record<string, Value>, Record<string, Value>> =>
  pipe(
    record(pipe(string(), regex(SLOT), maxLength(MAX_ID)), value),
    check(
      (rows: Record<string, Value>): boolean =>
        Object.keys(rows).length <= MAX_SLOTS,
      `at most ${MAX_SLOTS} slots`,
    ),
  )
const ModelVariantSchema: GenericSchema<ModelVariant, ModelVariant> =
  strictObject({
    id,
    palette: exactOptional(slots(linear)),
    parts: exactOptional(slots(boolean())),
    far: exactOptional(strictObject({ file })),
  })

function lodsInOrder(rows: ModelLod[]): boolean {
  return (['phone', 'desktop'] as const).every(
    (tier: 'phone' | 'desktop'): boolean =>
      rows.every(
        (row: ModelLod, index: number): boolean =>
          index === NONE ||
          distanceOn(row.from, tier) >
            distanceOn(rows[index - ONE]?.from ?? NONE, tier),
      ),
  )
}
function socketsUnique(rows: ModelSocket[]): boolean {
  return unique(rows.map((row: ModelSocket): string => row.id))
}
function channelsUnique(rows: ModelChannel[]): boolean {
  return unique(rows.map((row: ModelChannel): string => row.name))
}
function variantsUnique(rows: ModelVariant[]): boolean {
  return unique(rows.map((row: ModelVariant): string => row.id))
}
/** A row's source is a file or a card; its far form stands past its last lod; a proxy lod is one it has. */
function rowConsistent(row: ModelRow): boolean {
  const lods = row.lods ?? []
  const last = lods.at(-ONE)
  const { far, shadow } = row
  return (
    (row.file === undefined) !== (row.card === undefined) &&
    (row.mesh === undefined || row.file !== undefined) &&
    (row.card === undefined ||
      (lods.length === NONE &&
        far === undefined &&
        row.channels === undefined)) &&
    (far === undefined ||
      last === undefined ||
      (['phone', 'desktop'] as const).every(
        (tier: 'phone' | 'desktop'): boolean =>
          distanceOn(far.from, tier) > distanceOn(last.from, tier),
      )) &&
    proxyNamed(shadow, lods.length, row.file !== undefined) &&
    // HA11: a variant's own far image needs the row's far form to take its shape from
    (far !== undefined ||
      (row.variants ?? []).every(
        (entry: ModelVariant): boolean => entry.far === undefined,
      ))
  )
}

const ModelRowSchema: GenericSchema<ModelRow, ModelRow> = pipe(
  strictObject({
    id,
    category: exactOptional(picklist(MODEL_CATEGORIES)),
    made: exactOptional(picklist(MODEL_MADE)),
    file: exactOptional(file),
    mesh: exactOptional(name),
    card: exactOptional(ModelCardSchema),
    material: exactOptional(id),
    lods: exactOptional(
      pipe(
        array(ModelLodSchema),
        minLength(ONE),
        maxLength(MAX_LODS),
        check(lodsInOrder, 'lod levels stand farther each on every tier'),
      ),
    ),
    far: exactOptional(ModelFarSchema),
    shadow: exactOptional(ModelShadowSchema),
    channels: exactOptional(
      pipe(
        array(
          strictObject({
            name: pipe(string(), regex(CHANNEL)),
            size: whole(ONE, MAX_CHANNEL_SIZE),
          }),
        ),
        maxLength(MAX_CHANNELS),
        check(channelsUnique, 'vertex channel names are unique'),
      ),
    ),
    sockets: exactOptional(
      pipe(
        array(
          strictObject({
            id,
            at: point,
            yaw: exactOptional(yaw),
            bone: exactOptional(name),
          }),
        ),
        maxLength(MAX_SOCKETS),
        check(socketsUnique, 'socket ids are unique'),
      ),
    ),
    colliders: exactOptional(
      pipe(array(ModelColliderSchema), maxLength(MAX_COLLIDERS)),
    ),
    lights: exactOptional(pipe(array(ModelLightSchema), maxLength(MAX_LIGHTS))),
    fadesForCamera: exactOptional(boolean()),
    contact: exactOptional(strictObject({ radius: extent, strength: share })),
    // HOST-AUDIT HA9 (G3): what the weather's cover map takes from a placed model: a roof stops all of it, a crown its
    // `share` of the rain
    shelter: exactOptional(
      strictObject({ kind: picklist(['roof', 'crown']), share }),
    ),
    variants: exactOptional(
      pipe(
        array(ModelVariantSchema),
        maxLength(MAX_VARIANTS),
        check(variantsUnique, 'variant ids are unique'),
      ),
    ),
  }),
  check(
    rowConsistent,
    'a model is a file (mesh optional) or a card (no lods, no far form, no vertex channels: the engine makes its quad); its far form stands past its last lod; a shadow proxy names a lod it has, or a file or mesh; a variant far image needs the row’s far form',
  ),
)

function modelsUnique(rows: ModelRow[]): boolean {
  return unique(rows.map((row: ModelRow): string => row.id))
}

/** HA11: the `models/library` section. */
/** The section's shape and checks (what the format lock reads); `ModelLibrarySchema` checks raw keys first. */
const ModelLibraryShapeSchema: GenericSchema<ModelLibrary, ModelLibrary> =
  strictObject({
    models: pipe(
      array(ModelRowSchema),
      maxLength(MAX_MODELS),
      check(modelsUnique, 'model ids are unique'),
    ),
  })

/** Whether no key anywhere is one a parsed record drops unseen. */
function noHiddenKeys(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) {
    return true
  }
  return Object.entries(input).every(
    ([key, child]: [string, unknown]): boolean =>
      !HIDDEN_KEYS.has(key) && noHiddenKeys(child),
  )
}

/** Whether a raw variant's palette and parts are maps, never lists (a record turns a list into `{}`). */
function variantMaps(row: unknown): boolean {
  if (typeof row !== 'object' || row === null) {
    return true
  }
  const palette: unknown = 'palette' in row ? row.palette : undefined
  const parts: unknown = 'parts' in row ? row.parts : undefined
  return !Array.isArray(palette) && !Array.isArray(parts)
}

/** Codex HA11 r3: every raw row's variants keep their maps. */
function rawVariantMaps(input: unknown): boolean {
  const models: unknown =
    typeof input === 'object' && input !== null && 'models' in input
      ? input.models
      : undefined
  return (
    !Array.isArray(models) ||
    models.every((row: unknown): boolean => {
      const variants: unknown =
        typeof row === 'object' && row !== null && 'variants' in row
          ? row.variants
          : undefined
      return (
        !Array.isArray(variants) ||
        variants.every((entry: unknown): boolean => variantMaps(entry))
      )
    })
  )
}

/** The section: plain JSON with no hidden key and no list for a map, checked raw (Codex HA11 r3), then its shape. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the raw check reads before the shape, which types it
const ModelLibrarySchema = pipe(
  unknown(),
  check(
    (input: unknown): boolean =>
      isJsonData(input) && noHiddenKeys(input) && rawVariantMaps(input),
    'plain JSON, no hidden key, variant maps as objects',
  ),
  ModelLibraryShapeSchema,
) as unknown as GenericSchema<ModelLibrary, ModelLibrary>

// ---------------------------------------------------------------------------------------------------------------
// Rules across sections

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The width of a graph value type, by type name (`float` 1 to `vec4` 4). */
const WIDTHS: Readonly<Record<string, number>> = {
  float: 1,
  vec2: 2,
  vec3: 3,
  vec4: 4,
}

/** One `attribute` read of a graph: its channel, its width and whether it has a default. */
interface AttributeRead {
  readonly name: string
  readonly width: number | undefined
  readonly defaulted: boolean
}

/** The attribute read a node is, if it is one. */
function attributeRead(node: unknown): AttributeRead | undefined {
  if (
    !isRecord(node) ||
    node['op'] !== 'attribute' ||
    typeof node['name'] !== 'string'
  ) {
    return undefined
  }
  const { type } = node
  return {
    name: node['name'],
    width: typeof type === 'string' ? WIDTHS[type] : undefined,
    defaulted: node['default'] !== undefined,
  }
}

/** The `attribute` reads of an inline graph, loop bodies included. */
function graphAttributes(graph: unknown): AttributeRead[] {
  const out: AttributeRead[] = []
  const pending: unknown[] = [isRecord(graph) ? graph['nodes'] : undefined]
  for (
    let nodes = pending.pop();
    nodes !== undefined || pending.length > NONE;
    nodes = pending.pop()
  ) {
    for (const node of isRecord(nodes) ? Object.values(nodes) : []) {
      const read = attributeRead(node)
      if (read !== undefined) {
        out.push(read)
      }
      if (isRecord(node) && isRecord(node['body'])) {
        pending.push(node['body']['nodes'])
      }
    }
  }
  return out
}

/** The materials a row names that the look does not declare. */
function undeclaredMaterials(
  row: Readonly<ModelRow>,
  materials: Readonly<Record<string, unknown>>,
): string[] {
  return [row.material, row.card?.material]
    .filter(
      (material: string | undefined): material is string =>
        material !== undefined && !Object.hasOwn(materials, material),
    )
    .map(
      (material: string): string =>
        `models/library ${row.id}: material ${material} is not in look.materials`,
    )
}

/** What one attribute read gets wrong against the row's channels, if anything. */
function channelMismatch(
  read: AttributeRead,
  declared: ReadonlyMap<string, number>,
): string | undefined {
  const size = declared.get(read.name)
  if (size === undefined) {
    return read.defaulted
      ? undefined
      : `reads channel ${read.name}, which the model does not declare`
  }
  return read.width === undefined || read.width === size
    ? undefined
    : `reads channel ${read.name} as ${String(read.width)} wide, which the model declares ${String(size)} wide`
}

/** Codex HA11 r1: the channels a row's inline material and card graphs read that the row does not declare (none when
 * it lists none), or reads at another width. */
function undeclaredChannels(
  row: Readonly<ModelRow>,
  materials: Readonly<Record<string, unknown>>,
): string[] {
  const declared = new Map(
    (row.channels ?? []).map(
      (channel: Readonly<ModelChannel>): [string, number] => [
        channel.name,
        channel.size,
      ],
    ),
  )
  return [row.material, row.card?.material].flatMap(
    (material: string | undefined): string[] => {
      const entry = material === undefined ? undefined : materials[material]
      const graph = isRecord(entry) ? entry['graph'] : undefined
      return graphAttributes(graph)
        .map((read: AttributeRead): string | undefined =>
          channelMismatch(read, declared),
        )
        .filter(
          (error: string | undefined): error is string => error !== undefined,
        )
        .map(
          (error: string): string =>
            `models/library ${row.id}: its material ${String(material)} ${error}`,
        )
    },
  )
}

/** Codex HA11 r2: a row's material and card material, when inline graphs, are surface materials (kind `material`),
 * never a fog or post graph. */
function surfaceErrors(
  row: Readonly<ModelRow>,
  materials: Readonly<Record<string, unknown>>,
): string[] {
  return [row.material, row.card?.material].flatMap(
    (material: string | undefined): string[] => {
      const entry =
        material !== undefined && Object.hasOwn(materials, material)
          ? materials[material]
          : undefined
      const graph = isRecord(entry) ? entry['graph'] : undefined
      return isRecord(graph) && graph['kind'] !== 'material'
        ? [
            `models/library ${row.id}: material ${String(material)} is a ${String(graph['kind'])} graph, not a surface material`,
          ]
        : []
    },
  )
}

/** One row's references to the look: its material and card graph are declared; an inline graph reads only the
 * channels the row declares (a graph attribute with a default may be missing). */
function rowLookErrors(
  row: Readonly<ModelRow>,
  materials: Readonly<Record<string, unknown>>,
): string[] {
  return [
    ...undeclaredMaterials(row, materials),
    ...surfaceErrors(row, materials),
    ...undeclaredChannels(row, materials),
  ]
}

/** The checks across sections: `models/library` parses, each material a model names is a `look.materials` entry, and
 * an inline graph reads only the vertex channels the model declares. */
function modelLibraryRules(
  sections: ReadonlyMap<string, unknown> | undefined,
  materials: Readonly<Record<string, unknown>>,
): string[] {
  const raw = sections?.get('models/library')
  if (raw === undefined) {
    return []
  }
  const parsed = safeParse(ModelLibrarySchema, raw)
  if (!parsed.success) {
    return ['models/library parses']
  }
  return parsed.output.models.flatMap((row: Readonly<ModelRow>): string[] =>
    rowLookErrors(row, materials),
  )
}

export {
  MODEL_CATEGORIES,
  MODEL_MADE,
  ModelLibrarySchema,
  ModelLibraryShapeSchema,
  ModelRowSchema,
  modelLibraryRules,
}
export type {
  ModelCard,
  ModelChannel,
  ModelCollider,
  ModelFar,
  ModelLibrary,
  ModelLight,
  ModelLod,
  ModelRow,
  ModelShadow,
  ModelSocket,
  ModelVariant,
}
