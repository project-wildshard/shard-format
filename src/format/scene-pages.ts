// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, typescript/consistent-type-definitions, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; the section's parts read as one; rows are type aliases; a valibot schema nests its pipes
/**
 * HOST-AUDIT HA12 and HA13 (G1): scene pages. `world/pages` says how a shard's world is cut into pages and stacked
 * layers, as generic rows any zone writes, where one-zone page kinds and level code stood:
 *
 * - **layers** (`layers`): walkable floors stacked in one column (a city's levels, mines under a mesa, a vault under the
 *   sea), each a height band. A layer can hide others while the player is in it and hide the sky (deep under rock).
 * - **pages** (`pages`): a box of the world on one layer, the 500 m cube's own (±250 m), of a kind:
 *   - `ground`: terrain, scatter and placed pieces;
 *   - `interior`: a room or hall entered by a portal or a fade, with its own light, a look override and the weather
 *     muted, and exits to other pages;
 *   - `cave`: an interior cut into rock, with 1 to 4 mouths;
 *   - `backdrop`: far scenery past the cell, drawn and never collided, a distance band out to 30 km.
 *   A page can be `indoor` (under roof cover: rain, strikes and the camera's ceiling read it), stream its pieces in
 *   within a radius, bind its terrain material, and set shadow flags on its pieces by `world/tags` tag (`cast`,
 *   `receive`, a `models/library` shadow proxy).
 * - **scatter** (`scatter`, G28, designed): a seeded spread of one `models/library` model over a page: density, slope
 *   and height bands, tags it keeps away from, whether it casts and collides.
 * - **lamp maps** (`lampMaps`, G30, designed): a baked world-space lamp map per layer, in 1 to 4 height bands, from the
 *   `world/tags`-tagged lamps, re-baked when a lamp changes or never; every material samples it.
 *
 * One authoritative collider set (HD39): `world/collision` and the pieces a page or scatter row says collide, the same on
 * every graphics tier; a tier changes only what is drawn. A backdrop page never collides. Metres, seconds, radians.
 * Plain data and checks, no three.js.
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
  regex,
  safeParse,
  strictObject,
  strictTuple,
  string,
  union,
  unknown,
} from 'valibot'

import { isJsonData } from './json.ts'
import { PlaceTagListSchema } from './place-tags.ts'

import type { GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_ID = 128
/** A `world/scenes` step id runs to 256. */
const MAX_REF = 256
const MAX_LAYERS = 16
const MAX_PAGES = 256
const MAX_SCATTER = 256
const MAX_LAMP_MAPS = 16
const MAX_BANDS = 4
const MAX_EXITS = 16
const MAX_MOUTHS = 4
const MAX_SHADOW_RULES = 16
const MAX_TAGS = 16
const MAX_HEIGHT = 2000
const MAX_COORD = 250
const MIN_STREAM = 10
const MAX_STREAM = 2000
const MAX_BACKDROP = 30_000
const MAX_DENSITY = 1000
const MAX_INSTANCES = 100_000
const MAX_SCENES = 32
const MAX_SLOPE = 90
const MIN_TEXEL = 0.25
const MAX_TEXEL = 8
const MAX_INTENSITY = 4
const MAX_COLOUR = 16_777_215
const MAX_SEED = 4_294_967_295
const ID = /^[a-z][a-z0-9.:-]*$/u

const PAGE_KINDS = ['ground', 'interior', 'cave', 'backdrop'] as const
type PageKind = (typeof PAGE_KINDS)[number]

type Band = { min: number; max: number }
type Vec3 = [number, number, number]
type PageBox = { min: Vec3; max: Vec3 }

/** A floor of the column: a height band, the layers it hides while the player stands in it, and the sky. */
type SceneLayer = {
  id: string
  floor: Band
  hides?: string[]
  sky?: 'open' | 'hidden'
}
/** Shadow flags on a page's pieces, chosen by tag. */
type ShadowRule = {
  tags: string[]
  cast: boolean
  receive: boolean
  proxy?: string
}
/** A way out of an interior or cave: to another page, by a portal (a cut) or a fade. */
type PageExit = {
  id: string
  at: Vec3
  to: string
  arrive: Vec3
  by: 'portal' | 'fade'
}
/** An interior's own light, look and weather. */
type Interior = {
  light: { colour: number; intensity: number; sun: boolean; lampMap?: string }
  look: string
  weather: { mute: true } | { mute: string[] }
  exits: PageExit[]
}
type ScenePage = {
  id: string
  kind: PageKind
  layer?: string
  box?: PageBox
  distance?: Band
  indoor?: true
  stream?: number
  terrain?: string
  scenes?: string[]
  model?: string
  shadows?: ShadowRule[]
  collide: boolean
  interior?: Interior
  mouths?: Vec3[]
  tags?: string[]
}
/** G28 (designed): a seeded spread of one model over a page. */
type ScatterRow = {
  id: string
  page: string
  model: string
  density: number
  most: number
  seed: number
  slope?: Band
  height?: Band
  avoid?: string[]
  cast: boolean
  collide: boolean
}
/** G30 (designed): a baked lamp map for one layer, in height bands, from the tagged lamps. */
type LampMap = {
  id: string
  layer: string
  texel: number
  bands: Band[]
  lamps: string[]
  rebake: 'never' | 'on-change'
}
type ScenePages = {
  layers: SceneLayer[]
  pages: ScenePage[]
  scatter?: ScatterRow[]
  lampMaps?: LampMap[]
}

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}

function whole(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), integer(), minValue(least), maxValue(most))
}

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}

function idsOf(rows: readonly Readonly<{ id: string }>[]): string[] {
  return rows.map((row: Readonly<{ id: string }>): string => row.id)
}

/** A band with both ends, in order. */
function bandOf(least: number, most: number): GenericSchema<Band, Band> {
  return pipe(
    strictObject({ min: bounded(least, most), max: bounded(least, most) }),
    check(
      (band: Band): boolean => band.min < band.max,
      'a band with min below max',
    ),
  )
}

const idSchema = pipe(string(), regex(ID), maxLength(MAX_ID))
/** An id another section declares: any short name, checked to exist by the rules. */
const refSchema = pipe(string(), minLength(ONE), maxLength(MAX_REF))
const idList = (most: number): GenericSchema<string[], string[]> =>
  pipe(
    array(idSchema),
    minLength(ONE),
    maxLength(most),
    check((values: string[]): boolean => unique(values), 'each id once'),
  )
const coord = bounded(-MAX_COORD, MAX_COORD)
const height = bounded(-MAX_HEIGHT, MAX_HEIGHT)
const point: GenericSchema<Vec3, Vec3> = strictTuple([coord, height, coord])

const BoxSchema: GenericSchema<PageBox, PageBox> = pipe(
  strictObject({ min: point, max: point }),
  check(
    (box: PageBox): boolean =>
      box.min.every(
        (value: number, at: number): boolean => value < (box.max[at] ?? value),
      ),
    'a box with min below max on every axis',
  ),
)

const LayerSchema: GenericSchema<SceneLayer, SceneLayer> = strictObject({
  id: idSchema,
  floor: bandOf(-MAX_HEIGHT, MAX_HEIGHT),
  hides: exactOptional(idList(MAX_LAYERS)),
  sky: exactOptional(picklist(['open', 'hidden'])),
})

const ShadowRuleSchema: GenericSchema<ShadowRule, ShadowRule> = strictObject({
  tags: PlaceTagListSchema,
  cast: boolean(),
  receive: boolean(),
  proxy: exactOptional(refSchema),
})

const InteriorSchema: GenericSchema<Interior, Interior> = strictObject({
  light: strictObject({
    colour: whole(NONE, MAX_COLOUR),
    intensity: bounded(NONE, MAX_INTENSITY),
    sun: boolean(),
    lampMap: exactOptional(idSchema),
  }),
  look: refSchema,
  weather: union([
    strictObject({ mute: literal(true) }),
    strictObject({ mute: idList(MAX_TAGS) }),
  ]),
  exits: pipe(
    array(
      strictObject({
        id: idSchema,
        at: point,
        to: idSchema,
        arrive: point,
        by: picklist(['portal', 'fade']),
      }),
    ),
    minLength(ONE),
    maxLength(MAX_EXITS),
    check(
      (exits: PageExit[]): boolean => unique(idsOf(exits)),
      'each exit id once',
    ),
  ),
})

/** What each page kind must and must not carry. */
function pageCoherent(page: ScenePage): boolean {
  const near = page.kind !== 'backdrop'
  const enclosed = page.kind === 'interior' || page.kind === 'cave'
  return (
    near === (page.box !== undefined) &&
    (!near || page.layer !== undefined) &&
    near !== (page.distance !== undefined) &&
    near !== (page.model !== undefined) &&
    (near || !page.collide) &&
    enclosed === (page.interior !== undefined) &&
    (page.kind === 'cave') === (page.mouths !== undefined)
  )
}

const PageSchema: GenericSchema<ScenePage, ScenePage> = pipe(
  strictObject({
    id: idSchema,
    kind: picklist(PAGE_KINDS),
    layer: exactOptional(idSchema),
    box: exactOptional(BoxSchema),
    distance: exactOptional(bandOf(NONE, MAX_BACKDROP)),
    indoor: exactOptional(literal(true)),
    stream: exactOptional(bounded(MIN_STREAM, MAX_STREAM)),
    terrain: exactOptional(refSchema),
    // Codex G1 r1: what a page draws and streams: its world/scenes steps; a backdrop's far mesh, a models/library row
    scenes: exactOptional(
      pipe(array(refSchema), minLength(ONE), maxLength(MAX_SCENES)),
    ),
    model: exactOptional(refSchema),
    shadows: exactOptional(
      pipe(
        array(ShadowRuleSchema),
        minLength(ONE),
        maxLength(MAX_SHADOW_RULES),
      ),
    ),
    collide: boolean(),
    interior: exactOptional(InteriorSchema),
    mouths: exactOptional(
      pipe(array(point), minLength(ONE), maxLength(MAX_MOUTHS)),
    ),
    tags: exactOptional(PlaceTagListSchema),
  }),
  check(
    pageCoherent,
    'a near page (ground, interior, cave) has a layer and a box; a backdrop a distance band and no collision; an interior or cave its interior; a cave its 1 to 4 mouths',
  ),
)

const ScatterSchema: GenericSchema<ScatterRow, ScatterRow> = strictObject({
  id: idSchema,
  page: idSchema,
  model: refSchema,
  // Instances per 100 m², and at most `most` of them on the page
  density: bounded(NONE, MAX_DENSITY),
  most: whole(ONE, MAX_INSTANCES),
  seed: whole(NONE, MAX_SEED),
  slope: exactOptional(bandOf(NONE, MAX_SLOPE)),
  height: exactOptional(bandOf(-MAX_HEIGHT, MAX_HEIGHT)),
  avoid: exactOptional(PlaceTagListSchema),
  cast: boolean(),
  collide: boolean(),
})

const LampMapSchema: GenericSchema<LampMap, LampMap> = strictObject({
  id: idSchema,
  layer: idSchema,
  texel: bounded(MIN_TEXEL, MAX_TEXEL),
  bands: pipe(
    array(bandOf(-MAX_HEIGHT, MAX_HEIGHT)),
    minLength(ONE),
    maxLength(MAX_BANDS),
  ),
  lamps: PlaceTagListSchema,
  rebake: picklist(['never', 'on-change']),
})

function rowsOf<Row extends { id: string }>(
  schema: GenericSchema<Row, Row>,
  most: number,
  what: string,
): GenericSchema<Row[], Row[]> {
  return pipe(
    array(schema),
    maxLength(most),
    check(
      (rows: Row[]): boolean => unique(idsOf(rows)),
      `each ${what} id once`,
    ),
  )
}

/** Layers' floors never overlap: one column, one floor at a height. */
function floorsApart(layers: SceneLayer[]): boolean {
  return layers.every((layer: SceneLayer, at: number): boolean =>
    layers
      .slice(at + ONE)
      .every(
        (other: SceneLayer): boolean =>
          layer.floor.max <= other.floor.min ||
          other.floor.max <= layer.floor.min,
      ),
  )
}

const ScenePagesShape: GenericSchema<ScenePages, ScenePages> = strictObject({
  layers: pipe(
    rowsOf(LayerSchema, MAX_LAYERS, 'layer'),
    minLength(ONE),
    check(floorsApart, 'layer floors never overlap'),
  ),
  pages: pipe(rowsOf(PageSchema, MAX_PAGES, 'page'), minLength(ONE)),
  scatter: exactOptional(rowsOf(ScatterSchema, MAX_SCATTER, 'scatter')),
  lampMaps: exactOptional(
    pipe(
      rowsOf(LampMapSchema, MAX_LAMP_MAPS, 'lamp map'),
      // Codex G1 r2: one lamp map per layer
      check(
        (maps: LampMap[]): boolean =>
          new Set(maps.map((map: LampMap): string => map.layer)).size ===
          maps.length,
        'one lamp map per layer',
      ),
    ),
  ),
})

/** The `world/pages` section: plain JSON, then its shape. Like `world/tags` and `models/library` it does not project to
 *  JSON Schema yet (its ids use unicode regexes; FP9d bridges them). */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the raw check reads before the shape, which types it
const ScenePagesSchema: GenericSchema<ScenePages, ScenePages> = pipe(
  unknown(),
  check((input: unknown): boolean => isJsonData(input), 'plain JSON'),
  ScenePagesShape as GenericSchema<unknown, ScenePages>,
) as GenericSchema<ScenePages, ScenePages>

// ---------------------------------------------------------------------------------------------------------------
// Rules inside the section and across sections

/** What the rules read of the rest of the file. */
interface ScenePagesContext {
  /** Declared `world/tags` tags, or undefined when the reader has no sections. */
  readonly tags: ReadonlySet<string> | undefined
  /** `models/library` model ids. */
  readonly models: ReadonlySet<string>
  /** `look.materials` ids (a page's terrain material). */
  readonly materials: ReadonlySet<string>
  /** Weather channels: the built-in five and the declared climate channels. */
  readonly channels: ReadonlySet<string>
  /** `world/scenes` step ids, or undefined when this check holds no sections. */
  readonly scenes: ReadonlySet<string> | undefined
}

/** The messages of the checks that fail. */
function failing(checks: readonly (readonly [boolean, string])[]): string[] {
  return checks
    .filter((row: readonly [boolean, string]): boolean => row[NONE])
    .map((row: readonly [boolean, string]): string => row[ONE])
}

/** Each name not in `declared`, as a failing check (none when `declared` is unknown: a check without sections). */
function missing(
  where: string,
  names: readonly string[] | undefined,
  declared: Readonly<{ what: string; ids: ReadonlySet<string> | undefined }>,
): [boolean, string][] {
  return (names ?? []).map((name: string): [boolean, string] => [
    declared.ids !== undefined && !declared.ids.has(name),
    `${where}: ${declared.what} ${name} is not declared`,
  ])
}

/** A list of one optional name. */
function one(name: string | undefined): string[] {
  return name === undefined ? [] : [name]
}

/** The ids the section itself declares. */
interface SectionIds {
  readonly layers: ReadonlySet<string>
  readonly pages: ReadonlySet<string>
  readonly maps: ReadonlySet<string>
  readonly near: ReadonlySet<string>
}

function sectionIds(section: Readonly<ScenePages>): SectionIds {
  return {
    layers: new Set(idsOf(section.layers)),
    pages: new Set(idsOf(section.pages)),
    maps: new Set(idsOf(section.lampMaps ?? [])),
    near: new Set(
      section.pages
        .filter((page: ScenePage): boolean => page.kind !== 'backdrop')
        .map((page: ScenePage): string => page.id),
    ),
  }
}

/** What a page's interior names: its exits' pages, its lamp map and its muted channels. */
function interiorChecks(
  page: Readonly<ScenePage>,
  ids: SectionIds,
  context: ScenePagesContext,
): [boolean, string][] {
  const where = `world/pages page ${page.id}`
  const exits = page.interior?.exits ?? []
  const mute = page.interior?.weather.mute
  return [
    ...missing(
      where,
      exits.map((exit: PageExit): string => exit.to),
      { what: 'exit page', ids: ids.pages },
    ),
    ...missing(where, one(page.interior?.light.lampMap), {
      what: 'lamp map',
      ids: ids.maps,
    }),
    ...missing(where, Array.isArray(mute) ? mute : [], {
      what: 'weather channel',
      ids: context.channels,
    }),
    ...exits.map((exit: PageExit): [boolean, string] => [
      exit.to === page.id,
      `${where}: exit ${exit.id} leads to its own page`,
    ]),
  ]
}

/** Whether a point sits inside a box. */
function inside(
  at: Readonly<Vec3>,
  box: Readonly<PageBox> | undefined,
): boolean {
  return (
    box !== undefined &&
    at.every(
      (value: number, axis: number): boolean =>
        value >= (box.min[axis] ?? value) && value <= (box.max[axis] ?? value),
    )
  )
}

/** Codex G1 r1: each exit sits in its page's box and arrives inside another near page. */
function exitChecks(
  page: Readonly<ScenePage>,
  section: Readonly<ScenePages>,
): [boolean, string][] {
  const where = `world/pages page ${page.id}`
  const pages = new Map(
    section.pages.map((row: ScenePage): [string, ScenePage] => [row.id, row]),
  )
  return (page.interior?.exits ?? []).flatMap(
    (exit: PageExit): [boolean, string][] => {
      const target = pages.get(exit.to)
      return [
        [
          !inside(exit.at, page.box),
          `${where}: exit ${exit.id} outside its box`,
        ],
        [
          target?.kind === 'backdrop',
          `${where}: exit ${exit.id} leads to a backdrop`,
        ],
        [
          target !== undefined &&
            target.kind !== 'backdrop' &&
            !inside(exit.arrive, target.box),
          `${where}: exit ${exit.id} arrives outside ${exit.to}`,
        ],
      ]
    },
  )
}

/** Codex G1 r1: where a near page, its mouths and exits sit: its box inside its layer's floor band, each mouth and exit
 *  in its box (mouths once each), each exit to another near page and arriving inside it, its lamp map on its layer. */
function placeChecks(
  page: Readonly<ScenePage>,
  section: Readonly<ScenePages>,
): [boolean, string][] {
  const where = `world/pages page ${page.id}`
  const layer = section.layers.find(
    (row: SceneLayer): boolean => row.id === page.layer,
  )
  const map = section.lampMaps?.find(
    (row: LampMap): boolean => row.id === page.interior?.light.lampMap,
  )
  const mouths = (page.mouths ?? []).map((at: Vec3): string => at.join(','))
  return [
    [
      page.box !== undefined &&
        layer !== undefined &&
        (page.box.min[ONE] < layer.floor.min ||
          page.box.max[ONE] > layer.floor.max),
      `${where}: its box leaves its layer's floor band`,
    ],
    [!unique(mouths), `${where}: each mouth once`],
    [
      (page.mouths ?? []).some((at: Vec3): boolean => !inside(at, page.box)),
      `${where}: a mouth outside its box`,
    ],
    ...exitChecks(page, section),
    [
      map !== undefined && map.layer !== page.layer,
      `${where}: its lamp map is on another layer`,
    ],
  ]
}

/** Codex G1 r1: a lamp map's bands stay inside its layer's floor band and never overlap. */
function bandChecks(
  map: Readonly<LampMap>,
  section: Readonly<ScenePages>,
): [boolean, string][] {
  const where = `world/pages lamp map ${map.id}`
  const layer = section.layers.find(
    (row: SceneLayer): boolean => row.id === map.layer,
  )
  const overlap = map.bands.some((band: Band, at: number): boolean =>
    map.bands
      .slice(at + ONE)
      .some(
        (other: Band): boolean => band.min < other.max && other.min < band.max,
      ),
  )
  return [
    [
      layer !== undefined &&
        map.bands.some(
          (band: Band): boolean =>
            band.min < layer.floor.min || band.max > layer.floor.max,
        ),
      `${where}: a band leaves its layer's floor band`,
    ],
    [overlap, `${where}: its bands overlap`],
  ]
}

/** What a page names that the section or file does not hold. */
function pageErrors(
  page: Readonly<ScenePage>,
  section: Readonly<ScenePages>,
  context: ScenePagesContext,
): string[] {
  const ids = sectionIds(section)
  const where = `world/pages page ${page.id}`
  const shadows = page.shadows ?? []
  const tags = [
    ...(page.tags ?? []),
    ...shadows.flatMap((rule: ShadowRule): string[] => rule.tags),
  ]
  return failing([
    ...missing(where, one(page.layer), { what: 'layer', ids: ids.layers }),
    ...missing(where, one(page.terrain), {
      what: 'terrain material',
      ids: context.materials,
    }),
    ...missing(where, tags, { what: 'tag', ids: context.tags }),
    ...missing(
      where,
      shadows.flatMap((rule: ShadowRule): string[] => one(rule.proxy)),
      { what: 'shadow proxy model', ids: context.models },
    ),
    ...interiorChecks(page, ids, context),
    ...missing(where, page.scenes, { what: 'scene step', ids: context.scenes }),
    ...missing(where, one(page.model), {
      what: 'backdrop model',
      ids: context.models,
    }),
    ...missing(where, one(page.interior?.look), {
      what: 'interior look material',
      ids: context.materials,
    }),
    ...placeChecks(page, section),
  ])
}

/** What a scatter row names. */
function scatterErrors(
  row: Readonly<ScatterRow>,
  ids: SectionIds,
  context: ScenePagesContext,
): string[] {
  const where = `world/pages scatter ${row.id}`
  return failing([
    [
      !ids.near.has(row.page),
      `${where}: page ${row.page} is not a ground, interior or cave page`,
    ],
    ...missing(where, [row.model], { what: 'model', ids: context.models }),
    ...missing(where, row.avoid, { what: 'tag', ids: context.tags }),
  ])
}

/** What a lamp map names. */
function lampMapErrors(
  map: Readonly<LampMap>,
  section: Readonly<ScenePages>,
  context: ScenePagesContext,
): string[] {
  const ids = sectionIds(section)
  const where = `world/pages lamp map ${map.id}`
  return failing([
    ...missing(where, [map.layer], { what: 'layer', ids: ids.layers }),
    ...missing(where, map.lamps, { what: 'tag', ids: context.tags }),
    ...bandChecks(map, section),
  ])
}

/** What a layer names. */
function layerErrors(layer: Readonly<SceneLayer>, ids: SectionIds): string[] {
  const where = `world/pages layer ${layer.id}`
  return failing([
    ...missing(where, layer.hides, { what: 'hidden layer', ids: ids.layers }),
    [
      (layer.hides ?? []).includes(layer.id),
      `${where}: a layer never hides itself`,
    ],
  ])
}

/** The section's own references and the file's. */
function scenePagesRules(
  section: Readonly<ScenePages>,
  context: ScenePagesContext,
): string[] {
  const ids = sectionIds(section)
  return [
    ...section.layers.flatMap((layer: SceneLayer): string[] =>
      layerErrors(layer, ids),
    ),
    ...section.pages.flatMap((page: ScenePage): string[] =>
      pageErrors(page, section, context),
    ),
    ...(section.scatter ?? []).flatMap((row: ScatterRow): string[] =>
      scatterErrors(row, ids, context),
    ),
    ...(section.lampMaps ?? []).flatMap((map: LampMap): string[] =>
      lampMapErrors(map, section, context),
    ),
  ]
}

/** Parse a raw `world/pages` value; undefined when it does not admit. */
function readScenePages(raw: unknown): ScenePages | undefined {
  const parsed = safeParse(ScenePagesSchema, raw)
  return parsed.success ? parsed.output : undefined
}

export { PAGE_KINDS, ScenePagesSchema, readScenePages, scenePagesRules }
export type {
  Interior,
  LampMap,
  PageBox,
  PageExit,
  PageKind,
  ScatterRow,
  SceneLayer,
  ScenePage,
  ScenePages,
  ScenePagesContext,
  ShadowRule,
}
