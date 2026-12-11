// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, typescript/consistent-type-definitions -- valibot's output rows have mutable types and nothing here writes them; the widgets, their bindings and their rules read as one; part entries are type aliases (valibot entries need an index signature)
/**
 * HOST-AUDIT HA28 (G25): the HUD and UI a shard declares, as `ui/ui` rows. The engine owns every widget's look, motion,
 * placement and input; a row says which widgets the shard has, what each shows, and the shard's theme, icons, tabs,
 * map layers, settings and panels. No shard draws DOM. A zone's HUD logic runs in its scripts and writes declared state
 * fields; widgets read those fields.
 *
 * - **bindings**: what a widget shows. `{ state, scope }` reads a declared `state/state` field (the player's own or the
 *   shared world's); `{ read }` reads one of the engine's own values (`ENGINE_READS`: the player's health, the clock,
 *   the weather, the target, the ammo, the level ...).
 * - **widgets**: `meter` (a value against a max), `readout` (one value as a number, a percent, a time, a clock dial or
 *   text), `chip` (the activity chip: a title, a figure and a sub-line while a bool holds), `badge` (level and XP),
 *   `purse` (currencies), `slotbar` (quick slots), `plate` (name plates per creature rank), `banner` (a closed set of
 *   moments). Each sits in a named `slot` the engine lays out; a row never places pixels.
 * - **screens**: `tab` (a menu tab: an engine panel or a declared panel), `panel` (a panel template, the language that
 *   was quest-only), `mapLayer` (a height band of the map), `setting` (a settings choice whose options are rows and
 *   which writes a declared state field).
 * - **look**: `theme` (fonts, palette, frame; at most one) and `icons` (an atlas: an image and its cells, named
 *   `<atlas>:<cell>` by any icon field).
 *
 * Plain data and checks, no engine.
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
  string,
  strictObject,
  strictTuple,
  union,
} from 'valibot'

import { inputActionOwned } from './inputDeclarations.ts'
import { TouchVerbsSchema } from './item-template.ts'
import { PanelDefinitionSchema, parsePanelDefinition } from './panelTemplate.ts'
import {
  SETTING_OPTION_ENTRIES,
  SETTING_WRITE_ENTRIES,
  settingFlagErrors,
  settingIndexErrors,
  settingWriteErrors,
} from './setting-writes.ts'
import { sketchReference } from './sketch.ts'
import { atlasCellOf, IconRefSchema } from './ui-icons.ts'

import type { TouchVerb } from './item-template.ts'
import type {
  PanelDefinition,
  PanelDefinitionInput,
  PanelTemplate,
} from './panelTemplate.ts'
import type { ExactOptionalSchema, GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_ID = 64
const MAX_FIELD = 128
const MAX_TEXT = 128
const MAX_ORDER = 999
const MAX_CURRENCIES = 8
const MAX_QUICK = 8
const MAX_OPTIONS = 16
const MIN_OPTIONS = 2
const MAX_CELLS = 1024
const MAX_CELL_PX = 512
const MAX_GRID = 64
const MAX_RANGE = 500
const MAX_HEIGHT = 100_000
const MAX_FONT = 512
const ID = /^[a-z][a-z0-9.-]*$/u
const FIELD = /^[A-Za-z][A-Za-z0-9._-]*$/u
const CELL = /^[a-z][a-z0-9.-]*$/u
const HEX = /^#[0-9a-fA-F]{6}$/u
const ATLAS = /^[a-z][a-z0-9-]*$/u
/** A `ui/strings` key, as that table admits one. */
const STRING_KEY = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u
const UNSAFE_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
])

const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const text = pipe(string(), minLength(ONE), maxLength(MAX_TEXT))
const order = pipe(number(), integer(), minValue(NONE), maxValue(MAX_ORDER))
const fraction = pipe(number(), finite(), minValue(NONE), maxValue(ONE))
const colour = pipe(string(), regex(HEX))

// ---------------------------------------------------------------------------------------------------------------
// Bindings

/** The engine's own values a widget may show. */
const ENGINE_READS = [
  'player.health',
  'player.health.max',
  'player.stamina',
  'player.stamina.max',
  'player.breath',
  'player.breath.max',
  'progress.level',
  'progress.xp',
  'progress.xp.next',
  'clock.hour',
  'clock.day',
  'clock.phase',
  'weather.state',
  'weather.intensity',
  'water.level',
  'place.name',
  'place.layer',
  'quest.step',
  'quest.count',
  'quest.count.max',
  'target.name',
  'target.rank',
  'target.health',
  'target.health.max',
  'boss.name',
  'boss.health',
  'boss.phase',
  'boss.stagger',
  'boss.shield',
  'ammo.count',
  'ammo.max',
  'ammo.reserve',
  'activity.timer',
  'activity.score',
  'activity.laps',
  'activity.wave',
  'activity.waves',
] as const
type EngineRead = (typeof ENGINE_READS)[number]
/** The engine reads that are words, not numbers: a meter or a number readout cannot show them. */
const TEXT_READS: ReadonlySet<string> = new Set([
  'place.name',
  'place.layer',
  'quest.step',
  'target.name',
  'target.rank',
  'boss.name',
  'weather.state',
])
/** A declared state field a widget reads: its name and which state holds it. */
interface StateBinding {
  state: string
  scope: 'player' | 'shared'
}
type Binding = StateBinding | { read: EngineRead }
const stateBinding: GenericSchema<StateBinding> = strictObject({
  state: pipe(string(), regex(FIELD), maxLength(MAX_FIELD)),
  scope: picklist(['player', 'shared']),
})
const BindingSchema: GenericSchema<Binding> = union([
  stateBinding,
  strictObject({ read: picklist(ENGINE_READS) }),
])

/** When a widget shows: always, only in a fight, a while after its value changes, or while a declared bool holds
 *  (`when`); `below` hides it while its value stands above that share of its max. */
interface ShowRule {
  show?: 'always' | 'change' | 'fight'
  below?: number
  when?: StateBinding
}
const showRule = {
  show: exactOptional(picklist(['always', 'fight', 'change'])),
  below: exactOptional(fraction),
  when: exactOptional(stateBinding),
}

/** The HUD's named slots: the engine lays each out per screen form; a shard only says which a widget sits in. */
const HUD_SLOTS = [
  'status',
  'xp',
  'mini',
  'tracker',
  'chip',
  'menu',
  'chat',
  'target',
  'boss',
  'banner',
  'toast',
  'prompt',
  'bar',
  'cast',
  'caption',
  'feed',
  'fps',
] as const
type HudSlot = (typeof HUD_SLOTS)[number]
const slot = picklist(HUD_SLOTS)

// ---------------------------------------------------------------------------------------------------------------
// Widgets

/** A value against a max, in a tone from the theme's palette. */
interface Meter extends ShowRule {
  kind: 'meter'
  id: string
  label: string
  slot: HudSlot
  value: Binding
  max: Binding | number
  tone?: 'accent' | 'bad' | 'calm' | 'good' | 'warn'
  icon?: string
}
const tone = picklist(['accent', 'good', 'warn', 'bad', 'calm'])
const meterMax = union([
  BindingSchema,
  pipe(number(), finite(), minValue(Number.MIN_VALUE)),
])
const meter: GenericSchema<Meter> = strictObject({
  kind: literal('meter'),
  id,
  label: text,
  slot,
  value: BindingSchema,
  max: meterMax,
  tone: exactOptional(tone),
  icon: exactOptional(IconRefSchema),
  ...showRule,
})
/** One value: a number, a percent, a time (seconds as m:ss), a clock dial (the sun and moon on the dial), or text. */
interface Readout extends ShowRule {
  kind: 'readout'
  id: string
  label?: string
  slot: HudSlot
  value: Binding
  format: 'clock' | 'number' | 'percent' | 'text' | 'time'
  icon?: string
}
const readout: GenericSchema<Readout> = strictObject({
  kind: literal('readout'),
  id,
  label: exactOptional(text),
  slot,
  value: BindingSchema,
  format: picklist(['number', 'percent', 'time', 'clock', 'text']),
  icon: exactOptional(IconRefSchema),
  ...showRule,
})
/** The activity chip, under the map: its title, a figure and a sub-line, while `when` holds (it takes the tracker's
 *  place). */
interface Chip {
  kind: 'chip'
  id: string
  title: string
  figure?: Binding
  sub?: Binding
  when: StateBinding
  tone?: 'accent' | 'bad' | 'calm' | 'good' | 'warn'
  icon?: string
}
const chip: GenericSchema<Chip> = strictObject({
  kind: literal('chip'),
  id,
  title: text,
  figure: exactOptional(BindingSchema),
  sub: exactOptional(BindingSchema),
  when: stateBinding,
  tone: exactOptional(tone),
  icon: exactOptional(IconRefSchema),
})
/** The level badge and XP bar (the progression row's level and XP). */
interface Badge {
  kind: 'badge'
  id: string
  slot: 'status' | 'xp'
  level?: Binding
  xp?: Binding
  next?: Binding
}
const badge: GenericSchema<Badge> = strictObject({
  kind: literal('badge'),
  id,
  slot: picklist(['xp', 'status']),
  level: exactOptional(BindingSchema),
  xp: exactOptional(BindingSchema),
  next: exactOptional(BindingSchema),
})
/** The currencies shown, each when it changes. */
interface Purse {
  kind: 'purse'
  id: string
  currencies: string[]
}
const currencies = pipe(array(id), minLength(ONE), maxLength(MAX_CURRENCIES))
const purse: GenericSchema<Purse> = strictObject({
  kind: literal('purse'),
  id,
  currencies,
})
/** Quick slots: the declared equip slots shown on the bar, with counts from the bag. */
interface Slotbar {
  kind: 'slotbar'
  id: string
  slots: string[]
}
// An equip slot id, as long as `items.slots` lets one be
const slotId = pipe(string(), regex(ID), maxLength(MAX_FIELD))
const quickSlots = pipe(array(slotId), minLength(ONE), maxLength(MAX_QUICK))
const slotbar: GenericSchema<Slotbar> = strictObject({
  kind: literal('slotbar'),
  id,
  slots: quickSlots,
})
/** Name plates for one creature rank: a level prefix, con colours, how far they show, a status tint. */
interface Plate {
  kind: 'plate'
  id: string
  rank: 'boss' | 'elite' | 'normal'
  level: boolean
  con: boolean
  range: number
  status: boolean
}
const plateRange = pipe(number(), finite(), minValue(ONE), maxValue(MAX_RANGE))
const plate: GenericSchema<Plate> = strictObject({
  kind: literal('plate'),
  id,
  rank: picklist(['normal', 'elite', 'boss']),
  level: boolean(),
  con: boolean(),
  range: plateRange,
  status: boolean(),
})
/** A banner for one of the engine's moments, worded by a `ui/strings` key; the engine owns its timing and lane. */
interface Banner {
  kind: 'banner'
  id: string
  moment:
    | 'area'
    | 'boss'
    | 'discovered'
    | 'happening'
    | 'level-up'
    | 'quest-complete'
  text: string
}
const banner: GenericSchema<Banner> = strictObject({
  kind: literal('banner'),
  id,
  moment: picklist([
    'level-up',
    'discovered',
    'quest-complete',
    'area',
    'boss',
    'happening',
  ]),
  text: pipe(
    string(),
    regex(STRING_KEY),
    check(
      (key: string): boolean => !UNSAFE_KEYS.has(key),
      'a key ui/strings admits',
    ),
  ),
})

// ---------------------------------------------------------------------------------------------------------------
// Screens

/** The engine's panels a tab may open. */
const ENGINE_PANELS = [
  'map',
  'gear',
  'finds',
  'pack',
  'feats',
  'journal',
  'shop',
] as const
type EnginePanel = (typeof ENGINE_PANELS)[number]
/** A menu tab: an engine panel, or a declared `panel` row by id, with its title, icon and order. */
interface Tab {
  kind: 'tab'
  id: string
  panel: string
  title?: string
  icon?: string
  order: number
}
const tab: GenericSchema<Tab> = strictObject({
  kind: literal('tab'),
  id,
  panel: id,
  title: exactOptional(text),
  icon: exactOptional(IconRefSchema),
  order,
})
/** The engine's values a declared panel may read (HA19, HA28): `quests` is the quest table's `collections` (each with
 *  its finds found, its count and its rewards reached) and `chapters` (each with its quests done and active). */
const PANEL_SOURCES = ['quests'] as const
type PanelSource = (typeof PANEL_SOURCES)[number]
/** A panel template (`panelTemplate.ts`'s language), opened by a tab or a script. With a `source`, the engine draws it
 *  over that source's values, in the Bag when a tab opens it. */
interface Panel {
  kind: 'panel'
  id: string
  panel: PanelDefinition
  source?: PanelSource
}
interface PanelInput {
  kind: 'panel'
  id: string
  panel: PanelDefinitionInput
  source?: PanelSource
}
/** Whether the panel parser takes `definition` too: its node and depth bounds and a transient's shown frame. */
function panelParses(definition: PanelDefinition): boolean {
  try {
    parsePanelDefinition(definition)
    return true
  } catch {
    return false
  }
}
const panel: GenericSchema<PanelInput, Panel> = strictObject({
  kind: literal('panel'),
  id,
  panel: pipe(
    PanelDefinitionSchema,
    check(
      // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- valibot's output row, only read
      (definition: PanelDefinition): boolean => panelParses(definition),
      'a panel the panel parser admits',
    ),
  ),
  source: exactOptional(picklist(PANEL_SOURCES)),
})
/** A height band of the map (a floor, a cave level, a deck): what the map draws while the player stands in it. */
interface MapLayer {
  kind: 'mapLayer'
  id: string
  label: string
  from: number
  to: number
  fog: boolean
  order: number
}
const height = pipe(
  number(),
  finite(),
  minValue(-MAX_HEIGHT),
  maxValue(MAX_HEIGHT),
)
const mapLayerFields = strictObject({
  kind: literal('mapLayer'),
  id,
  label: text,
  from: height,
  to: height,
  fog: boolean(),
  order,
})
const mapLayer: GenericSchema<MapLayer> = pipe(
  mapLayerFields,
  check(
    (row: MapLayer): boolean => row.from < row.to,
    'a map layer from below to',
  ),
)
/** A settings choice: its options are rows, and the chosen option's id is written to a declared string state field
 *  the shard's scripts read. */
interface SettingOption {
  id: string
  label: string
  flag?: string
}
interface Setting {
  kind: 'setting'
  id: string
  label: string
  group: 'audio' | 'controls' | 'game' | 'graphics'
  options: SettingOption[]
  default: string
  writes: StateBinding
  index?: { state: string; scope: 'player' }
}
const option = strictObject({ id, label: text, ...SETTING_OPTION_ENTRIES })
const options = pipe(
  array(option),
  minLength(MIN_OPTIONS),
  maxLength(MAX_OPTIONS),
  check(
    (rows: SettingOption[]): boolean =>
      new Set(rows.map((row: SettingOption): string => row.id)).size ===
      rows.length,
    'unique setting options',
  ),
)
const settingFields = strictObject({
  kind: literal('setting'),
  id,
  label: text,
  group: picklist(['game', 'graphics', 'audio', 'controls']),
  options,
  default: id,
  writes: stateBinding,
  // HOST-AUDIT HA28: the chosen option's index and its flag (setting-writes.ts)
  ...SETTING_WRITE_ENTRIES,
})
const setting: GenericSchema<Setting> = pipe(
  settingFields,
  check(
    (row: Readonly<Setting>): boolean =>
      row.options.some(
        (entry: SettingOption): boolean => entry.id === row.default,
      ),
    'a setting defaults to one of its options',
  ),
)

// ---------------------------------------------------------------------------------------------------------------
// Look

/** The shard's theme: display and body fonts (font assets), its palette and its panel frame; absent parts keep the
 *  engine's default theme. */
interface Theme {
  kind: 'theme'
  id: string
  fonts?: { display?: string; body?: string }
  palette?: Partial<
    Record<
      'accent' | 'bad' | 'calm' | 'good' | 'ink' | 'paper' | 'warn',
      string
    >
  >
  frame?: 'glass' | 'none' | 'paper' | 'plate'
}
const font = pipe(string(), minLength(ONE), maxLength(MAX_FONT))
const fonts = strictObject({
  display: exactOptional(font),
  body: exactOptional(font),
})
const palette = strictObject({
  ink: exactOptional(colour),
  paper: exactOptional(colour),
  accent: exactOptional(colour),
  good: exactOptional(colour),
  warn: exactOptional(colour),
  bad: exactOptional(colour),
  calm: exactOptional(colour),
})
const theme: GenericSchema<Theme> = strictObject({
  kind: literal('theme'),
  id,
  fonts: exactOptional(fonts),
  palette: exactOptional(palette),
  frame: exactOptional(picklist(['glass', 'plate', 'paper', 'none'])),
})
/** An icon atlas: an image (an admitted image hash or inert SVG data), its cell size in pixels, and each named cell's
 *  column and row. Icon fields name a cell as `<atlas id>:<cell>`. */
interface Icons {
  kind: 'icons'
  id: string
  image: string
  size: number
  cells: Record<string, [number, number]>
}
const image = pipe(
  string(),
  check(sketchReference, 'an admitted image hash or inert SVG data'),
)
const cellPx = pipe(number(), integer(), minValue(ONE), maxValue(MAX_CELL_PX))
const gridIndex = pipe(number(), integer(), minValue(NONE), maxValue(MAX_GRID))
const cellRecord = record(
  pipe(string(), regex(CELL), maxLength(MAX_ID)),
  strictTuple([gridIndex, gridIndex]),
)
const cells = pipe(
  cellRecord,
  check((row: Record<string, [number, number]>): boolean => {
    const count = Object.keys(row).length
    return count >= ONE && count <= MAX_CELLS
  }, '1 to 1024 cells'),
)
const atlasId = pipe(string(), regex(ATLAS), maxLength(MAX_ID))
const icons: GenericSchema<Icons> = strictObject({
  kind: literal('icons'),
  id: atlasId,
  image,
  size: cellPx,
  cells,
})

// ---------------------------------------------------------------------------------------------------------------
// Touch

/** The movement modes a shard's verbs may follow (the input declarations' modes). */
const MOVE_MODES = [
  'foot',
  'board',
  'swim',
  'wade',
  'ride',
  'grapple',
  'glide',
  'climb',
  'drive',
] as const
type MoveMode = (typeof MOVE_MODES)[number]
/** The touch verbs a movement mode brings (riding, gliding, a board ...), beside the held item's own (`combat/items`
 *  `equipment.ui.verbs`): the engine places and draws them; one row per mode. */
interface ModeVerbs {
  kind: 'verbs'
  id: string
  mode: MoveMode
  verbs: TouchVerb[]
}
const modeVerbs: GenericSchema<ModeVerbs> = strictObject({
  kind: literal('verbs'),
  id,
  mode: picklist(MOVE_MODES),
  verbs: TouchVerbsSchema,
})

/** Every widget, screen and look row HA28 adds to `ui/ui`. */
type UiWidget =
  | Badge
  | Banner
  | Chip
  | Icons
  | MapLayer
  | Meter
  | ModeVerbs
  | Panel
  | Plate
  | Purse
  | Readout
  | Setting
  | Slotbar
  | Tab
  | Theme
/** What a widget row admits (a panel's template before its own parse). */
type UiWidgetInput = Exclude<UiWidget, Panel> | PanelInput
const UI_WIDGETS: readonly GenericSchema<UiWidgetInput, UiWidget>[] = [
  meter,
  readout,
  chip,
  badge,
  purse,
  slotbar,
  plate,
  banner,
  tab,
  panel,
  mapLayer,
  setting,
  theme,
  icons,
  modeVerbs,
]

/** The most `widgets` rows one shard declares. */
const WIDGETS_MAX = 256
/** A shard's `widgets`: the rows the engine draws in its own look, beside the old `ui` kinds. */
const WidgetsSchema: GenericSchema<UiWidgetInput[], UiWidget[]> = pipe(
  array(union(UI_WIDGETS)),
  maxLength(WIDGETS_MAX),
)

// ---------------------------------------------------------------------------------------------------------------
// Rules

/** The declared state a binding may name. */
interface StateField {
  readonly name: string
  readonly type: string
  readonly privacy?: string
  readonly min?: number | undefined
  readonly max?: number | undefined
}
interface StateFields {
  readonly shared: readonly StateField[]
  readonly player: readonly StateField[]
}
/** Whether the client's HUD may read a field: a shared one is public, a player one is not the host's. */
function readable(field: StateField, scope: 'player' | 'shared'): boolean {
  return scope === 'shared'
    ? (field.privacy ?? 'public') === 'public'
    : field.privacy !== 'host'
}
const NUMERIC = new Set(['i32', 'f64'])

/** Whether `binding` names a declared field of one of `types` in its scope (engine reads always resolve). */
function bindingDeclared(
  binding: Binding | undefined,
  state: StateFields,
  types: ReadonlySet<string>,
): boolean {
  if (binding === undefined) {
    return true
  }
  if ('read' in binding) {
    return types.has('string') || !TEXT_READS.has(binding.read)
  }
  const fields = binding.scope === 'player' ? state.player : state.shared
  return fields.some(
    (field: StateField): boolean =>
      field.name === binding.state &&
      types.has(field.type) &&
      readable(field, binding.scope),
  )
}

type Bound = [Binding | undefined, ReadonlySet<string>]
const BOOL: ReadonlySet<string> = new Set(['bool'])
const ANY: ReadonlySet<string> = new Set(['string', 'i32', 'f64'])
const STRING: ReadonlySet<string> = new Set(['string'])

/** The bindings a row's value parts read, each with the field types it needs. */
function valueBindingsOf(row: Readonly<UiWidget>): Bound[] {
  if (row.kind === 'meter') {
    return [
      [row.value, NUMERIC],
      [typeof row.max === 'number' ? undefined : row.max, NUMERIC],
    ]
  }
  if (row.kind === 'readout') {
    return [[row.value, row.format === 'text' ? ANY : NUMERIC]]
  }
  if (row.kind === 'chip') {
    return [
      [row.figure, ANY],
      [row.sub, ANY],
    ]
  }
  if (row.kind === 'badge') {
    return [
      [row.level, NUMERIC],
      [row.xp, NUMERIC],
      [row.next, NUMERIC],
    ]
  }
  return row.kind === 'setting'
    ? [
        [row.writes, STRING],
        [row.index, NUMERIC],
      ]
    : []
}

/** The bindings a row reads: its values and its `when`, each with the field types it needs. */
function bindingsOf(row: Readonly<UiWidget>): Bound[] {
  const shown: Bound[] = 'when' in row ? [[row.when, BOOL]] : []
  return [...valueBindingsOf(row), ...shown]
}

/** The names a panel icon's own data draws: its literal, a choice's two sides, a lookup's table and fallback. */
function iconLiterals(
  icon: Readonly<NonNullable<PanelTemplate['icon']>>,
): string[] {
  if (typeof icon === 'string') {
    return [icon]
  }
  if ('choose' in icon) {
    return [...iconLiterals(icon.yes), ...iconLiterals(icon.no)]
  }
  if ('lookup' in icon) {
    return [...Object.values(icon.lookup), icon.fallback]
  }
  return []
}

/** Every icon name a panel template and its children name in their own data. */
function templateIcons(node: Readonly<PanelTemplate>): string[] {
  const own = node.icon === undefined ? [] : iconLiterals(node.icon)
  const children = (node.children ?? []).flatMap(
    (child: Readonly<PanelTemplate>): string[] => templateIcons(child),
  )
  return [...own, ...children]
}

/** Every icon ref a row names. */
function iconsOf(row: Readonly<UiWidget>): string[] {
  const own = 'icon' in row && typeof row.icon === 'string' ? [row.icon] : []
  const verbs =
    row.kind === 'verbs'
      ? row.verbs.flatMap((verb: Readonly<TouchVerb>): string[] =>
          verb.icon === undefined ? [] : [verb.icon],
        )
      : []
  // Codex HA28 r1: a panel's icon names name atlas cells too
  const drawn =
    row.kind === 'panel'
      ? [row.panel.frame, ...(row.panel.body ?? [])].flatMap(
          (node: Readonly<PanelTemplate>): string[] => templateIcons(node),
        )
      : []
  return [...own, ...verbs, ...drawn]
}

/** Rows of which a shard has at most one: the theme, the badge, a plate per rank, a banner per moment. */
function singlesOf(row: Readonly<UiWidget>): string[] {
  if (row.kind === 'theme' || row.kind === 'badge') {
    return [row.kind]
  }
  if (row.kind === 'plate') {
    return [`plate:${row.rank}`]
  }
  if (row.kind === 'verbs') {
    return [`verbs:${row.mode}`]
  }
  return row.kind === 'banner' ? [`banner:${row.moment}`] : []
}

/** Whether a list holds a value twice. */
function repeats(values: readonly string[]): boolean {
  return new Set(values).size !== values.length
}

/** One row's own references: its bindings, its icon cells and the panel its tab opens. */
function rowErrors(
  row: Readonly<UiWidget>,
  state: StateFields,
  declared: Readonly<{
    atlases: ReadonlyMap<string, Readonly<Record<string, unknown>>>
    panels: ReadonlySet<string>
  }>,
): string[] {
  const unbound = bindingsOf(row).some(
    ([binding, types]: Bound): boolean =>
      !bindingDeclared(binding, state, types),
  )
  const uncelled = iconsOf(row).some((ref: string): boolean => {
    const cell = atlasCellOf(ref)
    return (
      cell !== undefined &&
      !Object.hasOwn(declared.atlases.get(cell.atlas) ?? {}, cell.cell)
    )
  })
  const unopened =
    row.kind === 'tab' &&
    !declared.panels.has(row.panel) &&
    !ENGINE_PANELS.some((name: string): boolean => name === row.panel)
  return [
    ...(unbound ? [`ui ${row.id} binds a declared state field`] : []),
    ...(uncelled ? [`ui ${row.id} icon names a declared atlas cell`] : []),
    ...(unopened
      ? [`ui tab ${row.id} opens an engine panel or a declared panel`]
      : []),
  ]
}

/** The rules across rows: bindings name declared fields of the right type, icon refs name declared atlas cells, a tab
 *  opens an engine panel or a declared panel, and the one-of rows are one. */
function uiWidgetRules(
  rows: readonly Readonly<UiWidget>[],
  state: StateFields,
): string[] {
  const atlases = new Map(
    rows.flatMap(
      (
        row: Readonly<UiWidget>,
      ): [string, Readonly<Record<string, unknown>>][] =>
        row.kind === 'icons' ? [[row.id, row.cells]] : [],
    ),
  )
  const panels = new Set(
    rows.flatMap((row: Readonly<UiWidget>): string[] =>
      row.kind === 'panel' ? [row.id] : [],
    ),
  )
  const singles = rows.flatMap((row: Readonly<UiWidget>): string[] =>
    singlesOf(row),
  )
  const tabs = rows.flatMap((row: Readonly<UiWidget>): string[] =>
    row.kind === 'tab' ? [row.panel] : [],
  )
  return [
    ...rows.flatMap((row: Readonly<UiWidget>): string[] =>
      rowErrors(row, state, { atlases, panels }),
    ),
    ...(repeats(singles)
      ? [
          'one theme, one badge, one plate per rank, one banner per moment and one verbs row per mode',
        ]
      : []),
    ...(repeats(tabs) ? ['one tab per panel'] : []),
  ]
}

/** Every `icon` string anywhere under `value`. */
function iconFieldsUnder(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry: unknown): string[] => iconFieldsUnder(entry))
  }
  if (typeof value !== 'object' || value === null) {
    return []
  }
  return Object.entries(value).flatMap(
    ([key, entry]: [string, unknown]): string[] =>
      key === 'icon' && typeof entry === 'string'
        ? [entry]
        : iconFieldsUnder(entry),
  )
}

/** Atlas icon refs outside `ui/ui` (an item's, a find's, a quest's icon) name a declared atlas cell: `holders` are the
 *  parts of a shard that carry icons. */
function iconRefRules(
  rows: readonly Readonly<UiWidget | { kind: string }>[],
  holders: readonly unknown[],
): string[] {
  const atlases = new Map(
    rows.flatMap(
      (
        row: Readonly<UiWidget | { kind: string }>,
      ): [string, Readonly<Record<string, unknown>>][] =>
        row.kind === 'icons' && 'cells' in row ? [[row.id, row.cells]] : [],
    ),
  )
  const missing = iconFieldsUnder(holders).filter((ref: string): boolean => {
    const cell = atlasCellOf(ref)
    return (
      cell !== undefined &&
      !Object.hasOwn(atlases.get(cell.atlas) ?? {}, cell.cell)
    )
  })
  return [...new Set(missing)].map(
    (ref: string): string => `icon ${ref} names a declared atlas cell`,
  )
}

// ---------------------------------------------------------------------------------------------------------------
// The old kinds' new parts

/** A marker may say what it marks and show only while a declared bool holds. */
type MarkerPartEntries = {
  readonly mark: ExactOptionalSchema<
    GenericSchema<'giver' | 'place' | 'quest' | 'waypoint'>,
    undefined
  >
  readonly when: ExactOptionalSchema<GenericSchema<StateBinding>, undefined>
}
const MARKER_PARTS: MarkerPartEntries = {
  mark: exactOptional(picklist(['giver', 'quest', 'place', 'waypoint'])),
  when: exactOptional(stateBinding),
}
const MAX_PHASES = 8
const phaseShares = pipe(array(fraction), minLength(ONE), maxLength(MAX_PHASES))
/** A boss panel may mark its phases (health shares, high to low) and read a sub-line. */
type BossPartEntries = {
  readonly phases: ExactOptionalSchema<GenericSchema<number[]>, undefined>
  readonly sub: ExactOptionalSchema<GenericSchema<Binding>, undefined>
}
const BOSS_PARTS: BossPartEntries = {
  phases: exactOptional(
    pipe(
      phaseShares,
      check(
        (rows: number[]): boolean =>
          rows.every(
            (share: number, index: number): boolean =>
              index === NONE || share < (rows[index - ONE] ?? ONE),
          ),
        'boss phases fall',
      ),
    ),
  ),
  sub: exactOptional(BindingSchema),
}

/** HOST-AUDIT HA19: a boss panel's card line (its title, its retry), which may be empty: a card with no line. */
const CARD_LINE: GenericSchema<string> = pipe(string(), maxLength(MAX_TEXT))
const STINGS = ['pickup', 'death', 'chunk', 'dawn'] as const
/** HOST-AUDIT HA19: what one boss panel moment says on the page: a toast, a quest sting and the combat score (0 to 1). */
type BossPanelCue = {
  toast?: string
  sting?: (typeof STINGS)[number]
  combat?: number
}
const sting = picklist(STINGS)
const panelCue = pipe(
  strictObject({
    toast: exactOptional(text),
    sting: exactOptional(sting),
    combat: exactOptional(fraction),
  }),
  check(
    (cue: Readonly<BossPanelCue>): boolean => Object.keys(cue).length > NONE,
    'a panel cue says something',
  ),
)
/** HOST-AUDIT HA19: a boss panel may show no phase captions (`captions: false`), hold no weapons through its intro
 *  (`lock: false`), and say its fight's two moments on the page (`on`): `summoned`, a quest arms the dormant fight, and
 *  `won`. Each is heard as it happens in view, never off a save. */
type PanelPartEntries = {
  readonly captions: ExactOptionalSchema<GenericSchema<boolean>, undefined>
  readonly lock: ExactOptionalSchema<GenericSchema<boolean>, undefined>
  readonly on: ExactOptionalSchema<
    GenericSchema<{ summoned?: BossPanelCue; won?: BossPanelCue }>,
    undefined
  >
}
const PANEL_PARTS: PanelPartEntries = {
  captions: exactOptional(boolean()),
  lock: exactOptional(boolean()),
  on: exactOptional(
    strictObject({
      summoned: exactOptional(panelCue),
      won: exactOptional(panelCue),
    }),
  ),
}

/** A row of `ui/ui` as `uiRowRules` reads it: a widget, or one of the old kinds with its new parts. */
type UiRow =
  | Readonly<UiWidget>
  | Readonly<{ kind: 'bossPanel'; id: string; sub?: Binding }>
  | Readonly<{ kind: 'marker'; id: string; when?: StateBinding }>
  | Readonly<{ kind: 'bagPanel' | 'counter' | 'relabel'; id: string }>
const OLD_KINDS: ReadonlySet<string> = new Set([
  'marker',
  'counter',
  'bagPanel',
  'bossPanel',
  'relabel',
])
function isWidget(row: UiRow): row is Readonly<UiWidget> {
  return !OLD_KINDS.has(row.kind)
}

/** The old kinds' new parts: a marker's `when` is a declared bool, a boss panel's `sub` a declared field. */
function oldRowErrors(row: UiRow, state: StateFields): string[] {
  if (row.kind === 'marker' && !bindingDeclared(row.when, state, BOOL)) {
    return [`marker ${row.id} shows while a declared bool holds`]
  }
  return row.kind === 'bossPanel' && !bindingDeclared(row.sub, state, ANY)
    ? [`boss panel ${row.id} sub-line binds a declared state field`]
    : []
}

/** What else a shard declares that widgets name: its equip slots and whether an input action is declared. */
interface WidgetDeclarations {
  readonly slots: ReadonlySet<string>
  readonly action: (action: string) => boolean
  /** HA28: the declared quest flags a setting option may set, when known. */
  readonly flags?: ReadonlySet<string>
}

/** A slot bar's slots are declared equip slots; a mode's verbs are declared input actions. */
function declaredErrors(
  row: Readonly<UiWidget>,
  declared: WidgetDeclarations,
): string[] {
  if (
    row.kind === 'slotbar' &&
    row.slots.some((name: string): boolean => !declared.slots.has(name))
  ) {
    return [`ui ${row.id} shows declared equip slots`]
  }
  return row.kind === 'verbs' &&
    row.verbs.some(
      (verb: Readonly<TouchVerb>): boolean => !declared.action(verb.action),
    )
    ? [`ui ${row.id} verbs are declared input actions`]
    : []
}

/** What a shard declares that widgets name: its equip slots, and its input actions (the core ones and those in its
 *  input declarations). */
function widgetDeclarationsOf(
  slots: readonly Readonly<{ id: string }>[] | undefined,
  input:
    | readonly Readonly<{ actions: readonly Readonly<{ id: string }>[] }>[]
    | undefined,
  flags?: readonly string[],
): WidgetDeclarations {
  const actions = new Set(
    (input ?? []).flatMap(
      (
        row: Readonly<{ actions: readonly Readonly<{ id: string }>[] }>,
      ): string[] =>
        row.actions.map(
          (action: Readonly<{ id: string }>): string => action.id,
        ),
    ),
  )
  return {
    slots: new Set(
      (slots ?? []).map((row: Readonly<{ id: string }>): string => row.id),
    ),
    action: (action: string): boolean =>
      inputActionOwned(action, '') || actions.has(action),
    ...(flags === undefined ? {} : { flags: new Set(flags) }),
  }
}

/** Where `widgets` sit: the shard's `ui` rows, its declared state and (when known) its other declarations. */
interface WidgetContext {
  readonly ui: readonly Readonly<{ id: string }>[]
  readonly state: StateFields
  readonly declared?: WidgetDeclarations
}

/** HA28's whole-list setting rules: each index field's bounds, and each flag on one setting. */
function settingRules(
  widgets: readonly Readonly<UiWidget>[],
  state: StateFields,
): string[] {
  const settings = widgets.filter(
    (row: Readonly<UiWidget>): row is Readonly<Setting> =>
      row.kind === 'setting',
  )
  return [
    ...settings.flatMap((row: Readonly<Setting>): string[] =>
      settingIndexErrors(row, state.player),
    ),
    ...settingFlagErrors(settings),
  ]
}

/** The `widgets` rules: ids apart from each other and from the `ui` rows', `uiWidgetRules`, and (given the shard's
 *  declarations) slot bars and mode verbs name what it declares. */
function widgetRules(
  widgets: readonly Readonly<UiWidget>[],
  context: WidgetContext,
): string[] {
  const { declared } = context
  const ids = [...context.ui, ...widgets].map(
    (row: Readonly<{ id: string }>): string => row.id,
  )
  return [
    ...(new Set(ids).size === ids.length ? [] : ['unique ui and widget ids']),
    ...uiWidgetRules(widgets, context.state),
    ...settingRules(widgets, context.state),
    ...(declared === undefined
      ? []
      : widgets.flatMap((row: Readonly<UiWidget>): string[] => [
          ...declaredErrors(row, declared),
          ...(row.kind === 'setting'
            ? settingWriteErrors(row, declared.flags)
            : []),
        ])),
  ]
}

/** Every `ui/ui` row's HA28 rules: the widgets' (`uiWidgetRules`) and the old kinds' new parts. */
function uiRowRules(rows: readonly UiRow[], state: StateFields): string[] {
  return [
    ...uiWidgetRules(
      rows.filter((row: UiRow): row is Readonly<UiWidget> => isWidget(row)),
      state,
    ),
    ...rows.flatMap((row: UiRow): string[] => oldRowErrors(row, state)),
  ]
}

export {
  widgetDeclarationsOf,
  WIDGETS_MAX,
  WidgetsSchema,
  widgetRules,
  BOSS_PARTS,
  CARD_LINE,
  PANEL_PARTS,
  BindingSchema,
  MARKER_PARTS,
  uiRowRules,
  ENGINE_PANELS,
  PANEL_SOURCES,
  ENGINE_READS,
  HUD_SLOTS,
  MOVE_MODES,
  UI_WIDGETS,
  badge as BadgeSchema,
  banner as BannerSchema,
  chip as ChipSchema,
  iconRefRules,
  icons as IconsSchema,
  mapLayer as MapLayerSchema,
  meter as MeterSchema,
  modeVerbs as ModeVerbsSchema,
  panel as PanelSchema,
  plate as PlateSchema,
  purse as PurseSchema,
  readout as ReadoutSchema,
  setting as SettingSchema,
  slotbar as SlotbarSchema,
  tab as TabSchema,
  theme as ThemeSchema,
  uiWidgetRules,
}
export type {
  WidgetContext,
  WidgetDeclarations,
  Badge,
  BossPanelCue,
  BossPartEntries,
  PanelPartEntries,
  MarkerPartEntries,
  UiRow,
  Banner,
  Binding,
  Chip,
  EnginePanel,
  PanelSource,
  EngineRead,
  HudSlot,
  Icons,
  MapLayer,
  Meter,
  ModeVerbs,
  MoveMode,
  Panel,
  Plate,
  Purse,
  Readout,
  Setting,
  SettingOption,
  ShowRule,
  Slotbar,
  StateBinding,
  StateFields,
  Tab,
  Theme,
  UiWidget,
  UiWidgetInput,
}
