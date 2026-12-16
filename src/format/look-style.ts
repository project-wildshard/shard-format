// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, typescript/consistent-type-definitions, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; the style, its image chain and its world fields read as one; part entries are type aliases (valibot entries need an index signature); a valibot schema nests its pipes
/**
 * HOST-AUDIT HA7 (G5, with G27 and G30 designed): one look style, on `look/look`'s `look.style` and `look.fields`. A
 * style is three things the rooms keep apart: a light model, an image chain and a world palette. Each is data here;
 * the engine owns every program, pass and target.
 *
 * - **lighting**: every style goes through the material graph's lighting stage. `{ preset }` names an engine-owned
 *   lighting model (`pbr`, `toon`, `painterly`, `painted`: the old families and look sections, now presets of the one
 *   stage) with named param overrides; `{ graph }` names a `look.materials` graph whose `stages.lighting` is the zone's
 *   own light model.
 * - **masks**: the mask channels the frame keeps (`ink`: where the ink line skips, `glow`: what blooms, `id`: an object
 *   id for edges, `wet`: a surface flag). A material graph writes `surface['mask.<channel>']`; a post graph reads
 *   `sceneMask` (`name` the channel). A channel no style declares costs no target and may not be written.
 * - **tone**: the display curve, its hue-keeping share, white point, shoulder and coloured toe.
 * - **screen**: screen states play drives (hurt, speed, flash, fade, tint ...): an effect, a strength, a colour and an
 *   ease, driven by an engine read, a declared state field or an engine event; one with no drive is set by scripts and
 *   quests by its id.
 * - **costs**: the costly settings, each `{ phone, desktop }`, and a frame-time governor.
 * - **over**: per-area, weather or mood overrides of the style, keyed by a `world/days` sky named key (one blend stack:
 *   the named key's ease and weight blend these too).
 * - **chain** (G27, designed now): the engine's one ordered image chain (AO, shafts, ink, bloom, tone, grade, screen
 *   states, sharpen, grain, AA, a shard post graph), each pass on the tiers it names.
 * - **fields** (G30, designed now): world-space fields over the zone (RGBA cells), baked at build, stamped by bodies or
 *   written by shard scripts, that any material graph samples with `worldField` (`name` the field).
 *
 * Renderer-neutral: colours are linear RGB, distances metres, times seconds. Plain data and checks, no three.js.
 */
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  integer,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  record,
  regex,
  strictObject,
  strictTuple,
  string,
  union,
} from 'valibot'

import { GRAPH_FIELD_ID, GRAPH_MASK_CHANNELS } from './graph-style-ops.ts'
import { RampFogSchema, ShadowRigSchema } from './look-world-rows.ts'
import { WORLD_FIELD_BYTE_ENTRIES } from './world-field-bytes.ts'

import type { RampFog, ShadowRig } from './look-world-rows.ts'
import type { WorldFieldEncoding } from './world-field-bytes.ts'
import type { GenericSchema } from 'valibot'

// ---------------------------------------------------------------------------------------------------------------
// Words

/** The engine's lighting presets: the old material families and look sections, as models of the one lighting stage. */
const LOOK_PRESETS = ['pbr', 'toon', 'painterly', 'painted'] as const
type LookPreset = (typeof LOOK_PRESETS)[number]
/** The mask channels a frame may keep: one RGBA target (the graph IR's own list). */
const LOOK_MASKS: typeof GRAPH_MASK_CHANNELS = GRAPH_MASK_CHANNELS
type LookMask = (typeof LOOK_MASKS)[number]
/** The display curves. */
const TONE_CURVES = [
  'agx',
  'neutral',
  'aces',
  'filmic',
  'reinhard',
  'none',
] as const
/** What a screen state does to the frame. */
const SCREEN_EFFECTS = [
  'tint',
  'vignette',
  'desaturate',
  'blur',
  'speed',
  'chromatic',
  'flash',
  'fade',
  'wobble',
  'letterbox',
  'pulse',
] as const
/** The engine values a screen state may follow (shares are 0 to 1; speed in metres a second, depth in metres). */
const SCREEN_READS = [
  'player.health.share',
  'player.stamina.share',
  'player.breath.share',
  'player.speed',
  'player.depth',
  'player.danger',
  'boss.health.share',
  'weather.intensity',
] as const
/** The engine events that kick a screen state to full and let it ease out. */
const SCREEN_EVENTS = [
  'player.hurt',
  'player.hit',
  'player.down',
  'player.arrive',
  'player.heal',
] as const
/** The image chain's engine passes, in the order the engine runs them when the chain names them. */
const CHAIN_PASSES = [
  'ao',
  'shafts',
  'ink',
  'bloom',
  'tone',
  'grade',
  'screen',
  'sharpen',
  'grain',
  'aa',
  'graph',
] as const
type ChainPass = (typeof CHAIN_PASSES)[number]
const TIERS = ['phone', 'desktop'] as const
/** How a world field is filled. */
const FIELD_SOURCES = ['bake', 'bodies', 'script'] as const

const NONE = 0
const ONE = 1
const HALF = 0.5
const QUARTER = 0.25
const TWO = 2
const MAX_ID = 64
/** A state field name's length, as `state/state` allows it. */
const MAX_STATE_NAME = 128
const MAX_PARAMS = 32
const MAX_SCREEN = 32
const MAX_OVER = 64
const MAX_CHAIN = 16
const MAX_FIELDS = 8
const MAX_CHANNELS = 4
const MAX_EASE = 60
const MAX_HOLD = 600
const MAX_LINEAR = 64
const MAX_WHITE = 64
const MAX_SCALE = 2
const MIN_SHADOW = 256
const MAX_SHADOW = 4096
const MAX_SHADOW_RADIUS = 16
const MAX_DISTANCE = 100_000
const MAX_MSAA = 8
const MAX_MOTES = 2048
const MAX_POST = 8
const MIN_FPS = 20
const MAX_FPS = 120
const MIN_CELL = 0.05
const MAX_CELL = 64
const MAX_RELAX = 3600
const MAX_RADIUS = 64
const MAX_READ = 1000
/** The most cells one field may hold on a side (a 2048² texture). */
const MAX_FIELD_SIDE = 2048
const ID = GRAPH_FIELD_ID
const PARAM = /^[A-Za-z][A-Za-z0-9]*$/u
/** A state field's name, as `state/state` declares it. */
const STATE_NAME = /^[a-z][a-z0-9.-]*$/u
/** A surface output that writes a mask channel. */
const MASK_OUTPUT = 'mask.'

// ---------------------------------------------------------------------------------------------------------------
// Types

type Rgb = [number, number, number]
type StyleParam = number | [number, number] | Rgb
type Tiered<Value> = { phone: Value; desktop: Value }

/** The light model: an engine preset with named overrides, or a `look.materials` graph's lighting stage. */
type LookLighting =
  | { preset: LookPreset; params?: Record<string, StyleParam> }
  | { graph: string }
/** The display curve. */
type LookStyleTone = {
  curve: (typeof TONE_CURVES)[number]
  /** The hue-keeping share: 0 the curve per channel, 1 the curve on brightness with the hue kept. */
  mix?: number
  white?: number
  /** Where the curve starts to roll off, 0 to 1. */
  shoulder?: number
  /** The darkest values lifted toward a colour. */
  toe?: { colour: Rgb; amount: number }
}
/** What drives a screen state. */
type ScreenDrive =
  | { read: (typeof SCREEN_READS)[number]; from: number; to: number }
  | { state: string; scope: 'player' | 'shared'; from: number; to: number }
  | { event: (typeof SCREEN_EVENTS)[number] }
/** One screen state. */
type ScreenState = {
  id: string
  effect: (typeof SCREEN_EFFECTS)[number]
  strength: number
  colour?: Rgb
  ease: { in: number; out: number }
  hold?: number
  drive?: ScreenDrive
}
/** The costly settings, each by device tier. */
type LookCosts = {
  renderScale?: Tiered<number>
  shadowSize?: Tiered<number>
  shadowRadius?: Tiered<number>
  shadowDistance?: Tiered<number>
  ao?: Tiered<boolean>
  bloom?: Tiered<boolean>
  msaa?: Tiered<number>
  motes?: Tiered<number>
  details?: Tiered<number>
  detailsRadius?: Tiered<number>
  postPasses?: Tiered<number>
  fieldCell?: Tiered<number>
  governor?: Tiered<{ fps: number; floor: number }>
}
/** A style override under a `world/days` sky named key. */
type LookOver = {
  key: string
  tone?: LookStyleTone
  params?: Record<string, StyleParam>
  bloom?: number
  grade?: LookOverGrade
}
/** An area's grade over the base: contrast and saturation, and lift, gain and gamma, each optional. */
type LookOverGrade = {
  contrast?: number
  saturation?: number
  lift?: Rgb
  gain?: Rgb
  gamma?: number
}
/** One pass of the image chain. */
type LookChainPass = {
  pass: ChainPass
  /** `graph`: the `look.post` pass (its index) this step draws. */
  post?: number
  /** `bloom`: bright pixels, or the `glow` mask's emitters only. */
  source?: 'bright' | 'glow'
  tiers?: (typeof TIERS)[number][]
  params?: Record<string, StyleParam>
}
/** The one look style. */
type LookStyle = {
  lighting: LookLighting
  masks?: LookMask[]
  tone?: LookStyleTone
  screen?: ScreenState[]
  costs?: LookCosts
  over?: LookOver[]
  chain?: LookChainPass[]
  /** HA7 (lane ha7-5): a colour-ramp fog (`look-world-rows.ts`). */
  fog?: RampFog
  /** HA7 (lane ha7-5): the shadow rig (`look-world-rows.ts`). */
  shadows?: ShadowRig
}
/** A world-space field over the zone: RGBA cells a graph samples by world position. */
type WorldField = {
  id: string
  channels: number
  cell: number
  min: [number, number]
  max: [number, number]
  /** Each channel's value where nothing wrote, and what it relaxes back to. */
  rest: number[]
  /** Seconds a written cell takes to relax back to rest (0: never). */
  relax?: number
  source: (typeof FIELD_SOURCES)[number]
  /** `bake`: the field's baked cells. */
  file?: string
  /** `bodies`: what a body standing on a cell writes. */
  stamp?: { channel: number; value: number; radius: number }
  /** HA7: how a baked cell's values are stored (`world-field-bytes.ts`, default `u8`). */
  encoding?: WorldFieldEncoding
}

// ---------------------------------------------------------------------------------------------------------------
// Schema parts

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}
function whole(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), integer(), minValue(least), maxValue(most))
}
function tiered<Value>(
  value: GenericSchema<Value, Value>,
): GenericSchema<Tiered<Value>, Tiered<Value>> {
  return strictObject({ phone: value, desktop: value })
}
function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}
function tiersUnique(rows: (typeof TIERS)[number][]): boolean {
  return unique(rows)
}
function masksUnique(rows: LookMask[]): boolean {
  return unique(rows)
}
function screenIdsUnique(rows: ScreenState[]): boolean {
  return unique(rows.map((row: ScreenState): string => row.id))
}
function fieldIdsUnique(rows: WorldField[]): boolean {
  return unique(rows.map((row: WorldField): string => row.id))
}
function overKeysUnique(rows: LookOver[]): boolean {
  return unique(rows.map((row: LookOver): string => row.key))
}

const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const share = bounded(NONE, ONE)
const unitColour: GenericSchema<Rgb, Rgb> = strictTuple([share, share, share])
const real = pipe(number(), finite())
const param: GenericSchema<StyleParam, StyleParam> = union([
  real,
  strictTuple([real, real]),
  strictTuple([real, real, real]),
])
const params: GenericSchema<
  Record<string, StyleParam>,
  Record<string, StyleParam>
> = pipe(
  record(pipe(string(), regex(PARAM), maxLength(MAX_ID)), param),
  check(
    (rows: Readonly<Record<string, StyleParam>>): boolean =>
      Object.keys(rows).length <= MAX_PARAMS,
    `at most ${MAX_PARAMS} params`,
  ),
)

const LookLightingSchema: GenericSchema<LookLighting, LookLighting> = union([
  strictObject({
    preset: picklist(LOOK_PRESETS),
    params: exactOptional(params),
  }),
  strictObject({
    graph: pipe(string(), minLength(ONE), maxLength(MAX_ID * TWO)),
  }),
])

const LookStyleToneSchema: GenericSchema<LookStyleTone, LookStyleTone> =
  strictObject({
    curve: picklist(TONE_CURVES),
    mix: exactOptional(share),
    white: exactOptional(bounded(HALF, MAX_WHITE)),
    shoulder: exactOptional(share),
    toe: exactOptional(strictObject({ colour: unitColour, amount: share })),
  })

const readRange = bounded(-MAX_READ, MAX_READ)
function spans<Row extends { from: number; to: number }>(
  row: Readonly<Row>,
): boolean {
  return row.from !== row.to
}
const ScreenDriveSchema: GenericSchema<ScreenDrive, ScreenDrive> = union([
  pipe(
    strictObject({
      read: picklist(SCREEN_READS),
      from: readRange,
      to: readRange,
    }),
    check(
      spans<{ read: (typeof SCREEN_READS)[number]; from: number; to: number }>,
      'a screen drive spans from one value to another',
    ),
  ),
  pipe(
    strictObject({
      state: pipe(string(), regex(STATE_NAME), maxLength(MAX_STATE_NAME)),
      scope: picklist(['player', 'shared']),
      from: readRange,
      to: readRange,
    }),
    check(
      spans<{
        state: string
        scope: 'player' | 'shared'
        from: number
        to: number
      }>,
      'a screen drive spans from one value to another',
    ),
  ),
  strictObject({ event: picklist(SCREEN_EVENTS) }),
])
const ScreenStateSchema: GenericSchema<ScreenState, ScreenState> = strictObject(
  {
    id,
    effect: picklist(SCREEN_EFFECTS),
    strength: share,
    colour: exactOptional(unitColour),
    ease: strictObject({
      in: bounded(NONE, MAX_EASE),
      out: bounded(NONE, MAX_EASE),
    }),
    hold: exactOptional(bounded(NONE, MAX_HOLD)),
    drive: exactOptional(ScreenDriveSchema),
  },
)

const LookCostsSchema: GenericSchema<LookCosts, LookCosts> = strictObject({
  renderScale: exactOptional(tiered(bounded(QUARTER, MAX_SCALE))),
  shadowSize: exactOptional(tiered(whole(MIN_SHADOW, MAX_SHADOW))),
  shadowRadius: exactOptional(tiered(bounded(NONE, MAX_SHADOW_RADIUS))),
  shadowDistance: exactOptional(tiered(bounded(ONE, MAX_DISTANCE))),
  ao: exactOptional(tiered(boolean())),
  bloom: exactOptional(tiered(boolean())),
  msaa: exactOptional(tiered(whole(NONE, MAX_MSAA))),
  motes: exactOptional(tiered(whole(NONE, MAX_MOTES))),
  details: exactOptional(tiered(share)),
  detailsRadius: exactOptional(tiered(bounded(NONE, MAX_DISTANCE))),
  postPasses: exactOptional(tiered(whole(NONE, MAX_POST))),
  fieldCell: exactOptional(tiered(bounded(MIN_CELL, MAX_CELL))),
  governor: exactOptional(
    tiered(
      strictObject({
        fps: whole(MIN_FPS, MAX_FPS),
        floor: bounded(QUARTER, ONE),
      }),
    ),
  ),
})

const MAX_GRADE = 4
const MIN_GAMMA = 0.1
const gradeColour: GenericSchema<Rgb, Rgb> = strictTuple([
  bounded(-ONE, MAX_GRADE),
  bounded(-ONE, MAX_GRADE),
  bounded(-ONE, MAX_GRADE),
])
/** An ao or bloom pass names no tier its `costs` switch off. */
function passesOnWhereCosted(style: LookStyle): boolean {
  return (style.chain ?? []).every((row: LookChainPass): boolean => {
    const cost =
      row.pass === 'ao' || row.pass === 'bloom'
        ? style.costs?.[row.pass]
        : undefined
    return (
      cost === undefined ||
      (row.tiers ?? TIERS).every(
        (tier: (typeof TIERS)[number]): boolean => cost[tier],
      )
    )
  })
}
/** On each tier, the graph passes that run there are no more than `costs.postPasses` allows. */
function graphPassesWithinCap(style: LookStyle): boolean {
  const cap = style.costs?.postPasses
  return (
    cap === undefined ||
    TIERS.every(
      (tier: (typeof TIERS)[number]): boolean =>
        (style.chain ?? []).filter(
          (row: LookChainPass): boolean =>
            row.pass === 'graph' && (row.tiers ?? TIERS).includes(tier),
        ).length <= cap[tier],
    )
  )
}

const LookOverSchema: GenericSchema<LookOver, LookOver> = strictObject({
  key: pipe(string(), minLength(ONE), maxLength(MAX_ID * TWO)),
  tone: exactOptional(LookStyleToneSchema),
  params: exactOptional(params),
  bloom: exactOptional(bounded(NONE, MAX_LINEAR)),
  grade: exactOptional(
    strictObject({
      contrast: exactOptional(bounded(NONE, MAX_GRADE)),
      saturation: exactOptional(bounded(NONE, MAX_GRADE)),
      lift: exactOptional(gradeColour),
      gain: exactOptional(gradeColour),
      gamma: exactOptional(bounded(MIN_GAMMA, MAX_GRADE)),
    }),
  ),
})

const chainPass = pipe(
  strictObject({
    pass: picklist(CHAIN_PASSES),
    post: exactOptional(whole(NONE, MAX_POST - ONE)),
    source: exactOptional(picklist(['bright', 'glow'])),
    tiers: exactOptional(
      pipe(
        array(picklist(TIERS)),
        minLength(ONE),
        maxLength(TIERS.length),
        check(tiersUnique, 'tiers are unique'),
      ),
    ),
    params: exactOptional(params),
  }),
  check(
    (row: LookChainPass): boolean =>
      (row.pass === 'graph') === (row.post !== undefined),
    'a graph pass names its look.post index, and only a graph pass does',
  ),
  check(
    (row: LookChainPass): boolean =>
      row.source === undefined || row.pass === 'bloom',
    'only a bloom pass takes a source',
  ),
)
/** The engine passes appear once each, and in the engine's order; graph passes may repeat. */
function chainInOrder(rows: LookChainPass[]): boolean {
  const keys = rows.map((row: LookChainPass): string =>
    row.pass === 'graph' ? `graph:${String(row.post)}` : row.pass,
  )
  const order = rows
    .filter((row: LookChainPass): boolean => row.pass !== 'graph')
    .map((row: LookChainPass): number => CHAIN_PASSES.indexOf(row.pass))
  return (
    unique(keys) &&
    order.every(
      (at: number, index: number): boolean =>
        index === NONE || at > (order[index - ONE] ?? NONE),
    )
  )
}

/** HA7: the one look style, on `look.style`. */
const LookStyleSchema: GenericSchema<LookStyle, LookStyle> = pipe(
  strictObject({
    lighting: LookLightingSchema,
    masks: exactOptional(
      pipe(
        array(picklist(LOOK_MASKS)),
        maxLength(LOOK_MASKS.length),
        check(masksUnique, 'mask channels are unique'),
      ),
    ),
    tone: exactOptional(LookStyleToneSchema),
    screen: exactOptional(
      pipe(
        array(ScreenStateSchema),
        maxLength(MAX_SCREEN),
        check(screenIdsUnique, 'screen state ids are unique'),
      ),
    ),
    costs: exactOptional(LookCostsSchema),
    over: exactOptional(
      pipe(
        array(LookOverSchema),
        maxLength(MAX_OVER),
        check(overKeysUnique, 'one override per named key'),
      ),
    ),
    chain: exactOptional(
      pipe(
        array(chainPass),
        maxLength(MAX_CHAIN),
        check(
          chainInOrder,
          'the image chain names each engine pass once, in the engine order',
        ),
      ),
    ),
    fog: exactOptional(RampFogSchema),
    shadows: exactOptional(ShadowRigSchema),
  }),
  check(
    passesOnWhereCosted,
    'an ao or bloom pass runs only on tiers whose costs leave it on',
  ),
  check(
    graphPassesWithinCap,
    'the graph passes on a tier are within its costs.postPasses',
  ),
  check(
    (style: LookStyle): boolean =>
      (style.chain ?? []).every(
        (row: LookChainPass): boolean =>
          row.source !== 'glow' || (style.masks ?? []).includes('glow'),
      ),
    'a bloom from the glow mask needs the glow mask declared',
  ),
)

const corner: GenericSchema<[number, number], [number, number]> = strictTuple([
  bounded(-MAX_DISTANCE, MAX_DISTANCE),
  bounded(-MAX_DISTANCE, MAX_DISTANCE),
])
function fieldFits(row: WorldField): boolean {
  const [left, near] = row.min
  const [right, far] = row.max
  const width = (right - left) / row.cell
  const depth = (far - near) / row.cell
  return (
    width > NONE &&
    depth > NONE &&
    Math.ceil(width) <= MAX_FIELD_SIDE &&
    Math.ceil(depth) <= MAX_FIELD_SIDE
  )
}
function fieldSourced(row: WorldField): boolean {
  return (
    (row.source === 'bake') === (row.file !== undefined) &&
    (row.source === 'bodies') === (row.stamp !== undefined) &&
    row.rest.length === row.channels &&
    (row.stamp === undefined || row.stamp.channel < row.channels)
  )
}
const WorldFieldSchema: GenericSchema<WorldField, WorldField> = pipe(
  strictObject({
    id,
    channels: whole(ONE, MAX_CHANNELS),
    cell: bounded(MIN_CELL, MAX_CELL),
    min: corner,
    max: corner,
    rest: pipe(array(share), minLength(ONE), maxLength(MAX_CHANNELS)),
    relax: exactOptional(bounded(NONE, MAX_RELAX)),
    source: picklist(FIELD_SOURCES),
    file: exactOptional(pipe(string(), regex(/^[a-f0-9]{64}$/u))),
    stamp: exactOptional(
      strictObject({
        channel: whole(NONE, MAX_CHANNELS - ONE),
        value: share,
        radius: bounded(NONE, MAX_RADIUS),
      }),
    ),
    ...WORLD_FIELD_BYTE_ENTRIES,
  }),
  check(
    fieldFits,
    `a world field spans min to max in at most ${MAX_FIELD_SIDE} cells a side`,
  ),
  check(
    fieldSourced,
    'a baked field names its file, a body-stamped field its stamp; rest has one value per channel',
  ),
)
/** HA7 (G30): the world fields on `look.fields`. */
const WorldFieldsSchema: GenericSchema<WorldField[], WorldField[]> = pipe(
  array(WorldFieldSchema),
  maxLength(MAX_FIELDS),
  check(fieldIdsUnique, 'world field ids are unique'),
)

// ---------------------------------------------------------------------------------------------------------------
// Rules across the look

/** What `lookStyleRules` reads: the style and fields, the material catalogue, the post stack, the day sky keys and state. */
interface StyleSource {
  readonly look: Readonly<{
    style?: Readonly<LookStyle>
    fields?: readonly Readonly<WorldField>[]
    materials: Readonly<Record<string, unknown>>
    post?: readonly unknown[]
  }>
  readonly namedKeys: readonly string[]
  readonly stateFields: readonly string[]
  /** The hashes of the file's `files` rows (undefined: not known, so a baked field's file is not checked). */
  readonly files?: readonly string[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The inline graphs of the catalogue and the post stack, with where each sits. */
function inlineGraphs(
  look: StyleSource['look'],
): [string, Record<string, unknown>][] {
  const out: [string, Record<string, unknown>][] = []
  for (const [materialId, material] of Object.entries(look.materials)) {
    if (isRecord(material) && isRecord(material['graph'])) {
      out.push([`material ${materialId}`, material['graph']])
    }
  }
  for (const [index, pass] of (look.post ?? []).entries()) {
    if (isRecord(pass) && isRecord(pass['graph'])) {
      out.push([`look.post[${String(index)}]`, pass['graph']])
    }
  }
  return out
}

/** The nodes of one node table that are objects. */
function nodesOf(nodes: unknown): Record<string, unknown>[] {
  return isRecord(nodes)
    ? Object.values(nodes).filter(
        (node: unknown): node is Record<string, unknown> => isRecord(node),
      )
    : []
}

/** Every node of a graph, loop bodies included. */
function graphNodes(
  graph: Readonly<Record<string, unknown>>,
): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  const pending: Record<string, unknown>[] = nodesOf(graph['nodes'])
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    out.push(node)
    const { body } = node
    if (isRecord(body)) {
      pending.push(...nodesOf(body['nodes']))
    }
  }
  return out
}

/** The mask channels a graph's surface writes (`surface['mask.<channel>']`). */
function surfaceMasks(graph: Readonly<Record<string, unknown>>): string[] {
  const { stages } = graph
  const surface = isRecord(stages) ? stages['surface'] : undefined
  return isRecord(surface)
    ? Object.keys(surface)
        .filter((key: string): boolean => key.startsWith(MASK_OUTPUT))
        .map((key: string): string => key.slice(MASK_OUTPUT.length))
    : []
}

/** The `name` of each node of op `op`. */
function namesOf(
  nodes: readonly Record<string, unknown>[],
  op: string,
): string[] {
  return nodes.flatMap((node: Readonly<Record<string, unknown>>): string[] => {
    const { name } = node
    return node['op'] === op && typeof name === 'string' ? [name] : []
  })
}

/** The mask channels a graph writes (`surface['mask.<channel>']`) and reads (`sceneMask`), and the fields it samples. */
function graphStyleRefs(graph: Readonly<Record<string, unknown>>): {
  masks: string[]
  fields: string[]
} {
  const nodes = graphNodes(graph)
  return {
    masks: [...surfaceMasks(graph), ...namesOf(nodes, 'sceneMask')],
    fields: namesOf(nodes, 'worldField'),
  }
}

/** The style's lighting graph: a catalogue graph with a lighting stage (a graph file is held to it with its bytes). */
function lightingErrors(
  source: Readonly<StyleSource>,
  lighting: Readonly<LookLighting>,
): string[] {
  if (!('graph' in lighting)) {
    return []
  }
  const material = source.look.materials[lighting.graph]
  if (
    !isRecord(material) ||
    material['family'] !== 'graph' ||
    'preset' in material
  ) {
    return [
      `look.style.lighting: ${lighting.graph} names no graph of look.materials`,
    ]
  }
  const { graph } = material
  if (!isRecord(graph)) {
    return []
  }
  const { stages } = graph
  return graph['kind'] === 'material' &&
    graph['model'] === 'standard' &&
    isRecord(stages) &&
    isRecord(stages['lighting'])
    ? []
    : [
        `look.style.lighting: ${lighting.graph} is a standard material graph with a lighting stage`,
      ]
}

/** What one graph names that the look does not declare. */
function undeclared(
  where: string,
  refs: Readonly<{ masks: readonly string[]; fields: readonly string[] }>,
  declared: Readonly<{
    masks: ReadonlySet<string>
    fields: ReadonlySet<string>
  }>,
): string[] {
  return [
    ...refs.masks
      .filter((mask: string): boolean => !declared.masks.has(mask))
      .map(
        (mask: string): string =>
          `${where}: mask ${mask} is not declared in look.style.masks`,
      ),
    ...refs.fields
      .filter((field: string): boolean => !declared.fields.has(field))
      .map(
        (field: string): string =>
          `${where}: world field ${field} is not declared in look.fields`,
      ),
  ]
}

/** Every mask and field an inline graph names that the look does not declare. */
function graphRefErrors(source: Readonly<StyleSource>): string[] {
  const { style, fields = [] } = source.look
  const declared = {
    masks: new Set<string>(style?.masks),
    fields: new Set(fields.map((row: Readonly<WorldField>): string => row.id)),
  }
  return inlineGraphs(source.look).flatMap(
    ([where, graph]: readonly [string, Record<string, unknown>]): string[] =>
      undeclared(where, graphStyleRefs(graph), declared),
  )
}

/** The engine presets' look params by preset: what a migration may carry over from the old look sections. */
const PRESET_PARAMS: Readonly<Record<LookPreset, readonly string[]>> = {
  pbr: [],
  toon: ['lift', 'rim', 'cloudShadow', 'night'],
  painterly: ['shade', 'rim', 'warm', 'floor', 'wet'],
  painted: [
    'bounce',
    'bounceLift',
    'rim',
    'floor',
    'lift',
    'rimBack',
    'rimSide',
  ],
}

/** The style source a shard file gives: its look, its `world/days` sky named keys and its public numeric state. */
function styleSourceOf(
  shard: Readonly<{
    look: StyleSource['look']
    rows: Readonly<{
      days: readonly Readonly<{
        sky?: Readonly<{ named?: readonly Readonly<{ id: string }>[] }>
      }>[]
    }>
    files?: readonly Readonly<{ hash: string }>[]
  }>,
  stateFields: readonly string[],
): StyleSource {
  // Codex HA7 r2: the client runs the first day row, so only its named keys blend with an override
  const [active] = shard.rows.days
  const namedKeys = (active?.sky?.named ?? []).map(
    (key: Readonly<{ id: string }>): string => key.id,
  )
  const files = shard.files?.map(
    (row: Readonly<{ hash: string }>): string => row.hash,
  )
  return {
    look: shard.look,
    namedKeys,
    stateFields,
    ...(files === undefined ? {} : { files }),
  }
}

/** Each baked field names a `files` row. */
function bakeErrors(source: Readonly<StyleSource>): string[] {
  const { files } = source
  if (files === undefined) {
    return []
  }
  const known = new Set(files)
  return (source.look.fields ?? [])
    .filter(
      (row: Readonly<WorldField>): boolean =>
        row.file !== undefined && !known.has(row.file),
    )
    .map(
      (row: Readonly<WorldField>): string =>
        `look.fields ${row.id}: its baked file is not a files row`,
    )
}

/** The param names the lighting takes: a preset's own, or an inline graph's declared params (undefined: a packed
 * graph, not read here). */
function lightingParamNames(
  source: Readonly<StyleSource>,
  lighting: Readonly<LookLighting>,
): ReadonlySet<string> | undefined {
  if ('preset' in lighting) {
    return new Set(PRESET_PARAMS[lighting.preset])
  }
  const material = source.look.materials[lighting.graph]
  const graph = isRecord(material) ? material['graph'] : undefined
  if (!isRecord(graph)) {
    return undefined
  }
  const declared = graph['params']
  return new Set(isRecord(declared) ? Object.keys(declared) : [])
}

/** Codex HA7 r2: the base and area params name params the lighting takes. */
function paramErrors(
  source: Readonly<StyleSource>,
  style: Readonly<LookStyle>,
): string[] {
  const names = lightingParamNames(source, style.lighting)
  if (names === undefined) {
    return []
  }
  const base =
    'preset' in style.lighting ? Object.keys(style.lighting.params ?? {}) : []
  const named = [
    ...base.map((name: string): [string, string] => [
      'look.style.lighting',
      name,
    ]),
    ...(style.over ?? []).flatMap(
      (over: Readonly<LookOver>): [string, string][] =>
        Object.keys(over.params ?? {}).map((name: string): [string, string] => [
          `look.style.over ${over.key}`,
          name,
        ]),
    ),
  ]
  return named
    .filter(([, name]: readonly [string, string]): boolean => !names.has(name))
    .map(
      ([at, name]: readonly [string, string]): string =>
        `${at}: ${name} is not a param the lighting takes`,
    )
}

/** Each graph pass names a `look.post` pass. */
function chainErrors(style: Readonly<LookStyle>, passes: number): string[] {
  return (style.chain ?? []).flatMap(
    (row: Readonly<LookChainPass>): string[] =>
      row.post !== undefined && row.post >= passes
        ? [
            `look.style.chain: graph pass ${String(row.post)} names no look.post pass`,
          ]
        : [],
  )
}

/** Each override names a `world/days` sky named key. */
function overErrors(
  style: Readonly<LookStyle>,
  namedKeys: readonly string[],
): string[] {
  const named = new Set(namedKeys)
  return (style.over ?? []).flatMap((over: Readonly<LookOver>): string[] =>
    named.has(over.key)
      ? []
      : [`look.style.over: ${over.key} names no world/days sky named key`],
  )
}

/** Each state drive names a declared public numeric field. */
function screenErrors(
  style: Readonly<LookStyle>,
  stateFields: readonly string[],
): string[] {
  const state = new Set(stateFields)
  return (style.screen ?? []).flatMap(
    (row: Readonly<ScreenState>): string[] => {
      const { drive } = row
      return drive !== undefined &&
        'state' in drive &&
        !state.has(`${drive.scope}.${drive.state}`)
        ? [
            `look.style.screen ${row.id}: ${drive.scope}.${drive.state} is no declared public numeric state field`,
          ]
        : []
    },
  )
}

/**
 * The checks no one schema can make: the lighting graph names a catalogue graph with a lighting stage; every mask a
 * graph writes or reads is declared; every field a graph samples is declared; a graph pass names a `look.post` pass; an
 * override names a `world/days` sky named key; a state drive names a declared public numeric field.
 */
function lookStyleRules(source: Readonly<StyleSource>): string[] {
  const { style } = source.look
  const refs = [...graphRefErrors(source), ...bakeErrors(source)]
  if (style === undefined) {
    return refs
  }
  return [
    ...refs,
    ...lightingErrors(source, style.lighting),
    ...paramErrors(source, style),
    ...chainErrors(style, source.look.post?.length ?? NONE),
    ...overErrors(style, source.namedKeys),
    ...screenErrors(style, source.stateFields),
  ]
}

/** A graph file's IR by its hash; it may throw on an unreadable file (the graph file rules report that). */
type GraphFileReader = (hash: string) => unknown

/** A graph file read, or no graph when it throws (the graph file rules report an unreadable file). */
function readSafely(read: GraphFileReader, hash: string): unknown {
  try {
    return read(hash)
  } catch {
    return false
  }
}

/** One look entry with its graph file read in, or as it was when it has no file or the file is unreadable. */
function withFileGraph(entry: unknown, read: GraphFileReader): unknown {
  if (!isRecord(entry) || typeof entry['file'] !== 'string') {
    return entry
  }
  const graph = readSafely(read, entry['file'])
  return isRecord(graph) ? { ...entry, graph } : entry
}

/** Codex HA7 r1: the style's graph checks on packed graphs too. Every graph file a material or post pass names is read
 * in, then the mask, field and lighting-stage checks run as on an inline graph. */
function lookStyleFileRules(
  look: StyleSource['look'],
  read: GraphFileReader,
): string[] {
  const files = Object.entries(look.materials).filter(
    ([, entry]: readonly [string, unknown]): boolean =>
      isRecord(entry) && typeof entry['file'] === 'string',
  )
  const posts = (look.post ?? []).filter(
    (entry: unknown): boolean =>
      isRecord(entry) && typeof entry['file'] === 'string',
  )
  if (files.length === NONE && posts.length === NONE) {
    return []
  }
  const materials = Object.fromEntries(
    Object.entries(look.materials).map(
      ([materialId, entry]: readonly [string, unknown]): [string, unknown] => [
        materialId,
        withFileGraph(entry, read),
      ],
    ),
  )
  const post = (look.post ?? []).map((entry: unknown): unknown =>
    withFileGraph(entry, read),
  )
  const source = {
    look: { ...look, materials, post },
    namedKeys: [],
    stateFields: [],
  }
  const inline = new Set(
    lookStyleRules({ look, namedKeys: [], stateFields: [] }),
  )
  return [
    ...graphRefErrors(source),
    ...(look.style === undefined
      ? []
      : lightingErrors(source, look.style.lighting)),
  ].filter((error: string): boolean => !inline.has(error))
}

export {
  CHAIN_PASSES,
  lookStyleFileRules,
  LOOK_MASKS,
  LOOK_PRESETS,
  LookCostsSchema,
  LookLightingSchema,
  LookStyleSchema,
  LookStyleToneSchema,
  PRESET_PARAMS,
  SCREEN_EFFECTS,
  SCREEN_EVENTS,
  SCREEN_READS,
  ScreenStateSchema,
  TONE_CURVES,
  WorldFieldsSchema,
  graphStyleRefs,
  lookStyleRules,
  styleSourceOf,
}
export type {
  LookChainPass,
  LookCosts,
  LookLighting,
  LookMask,
  LookOver,
  LookOverGrade,
  LookPreset,
  LookStyle,
  LookStyleTone,
  ScreenDrive,
  ScreenState,
  StyleParam,
  WorldField,
}
