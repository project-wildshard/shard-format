// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- valibot's output rows have mutable types and nothing here writes them; the template's parts, strike parts and species parts read as one
/**
 * HOST-AUDIT HA14 (G7): item templates. A `combat/items` row is the one template every weapon and tool is written in;
 * these are the parts it gains so no item needs a section, a file name or an engine branch of its own:
 *
 * - **slots**: the shard's declared equip-slot table (`combat/items` `slots`), which a row names by `equip`. No fixed
 *   union of hands, saddles or boards: a shard declares the slots it has.
 * - **held**: the row's held presentation document, a named file of one class (`items/held/<class>/<id>.json`): a
 *   `bow`, `firearm`, `launcher`, `blade`, `polearm` or `grapple`. The class picks the document's schema; the row names the file.
 * - **ammo kind** (`equipment.ui.ammo.kind`): how a ranged item loads, which the HUD reads: `draw` (one from a pool per
 *   shot), `single` (one shot loaded at a time) or `magazine` (rounds in a magazine, a reserve behind it).
 * - **touch verbs** (`equipment.ui.verbs`): the thumb buttons the item puts on a touch screen, first the primary. The
 *   engine places and draws them; a row never names a spot.
 * - **upgrades**: an upgrade track, tiers from 1 with the stat changes each tier makes.
 *
 * And on every strike (a `combat/strikes` row, a creature strike, an item's light and heavy attack):
 *
 * - **effects**: timed effects a landed hit applies (a catalogue effect of kind `timed`, HD38).
 * - **pull**: a hit that moves bodies: the target to the striker, the striker to the target, whichever is lighter, or
 *   both to meet.
 * - **reflects** / **reflectable**: a strike that turns projectiles back at their causer, and a projectile that can be.
 * - **rules**: combat rules (poise and break, dodge windows, finishers, openings) reserved for the combat engine
 *   (HD34): admitted and checked, not read yet.
 *
 * On a species row, `mass` (what a `lighter` pull weighs) and the reserved `rules` (poise, weak points, a damage cap per
 * blow, armour). On `combat/items`, `credit`: how long a hit's causer keeps the kill when the world finishes the job.
 *
 * Plain data and checks, no engine. Contact, motion and hits stay native (WASM-HOST R1-06).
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
  regex,
  string,
  strictObject,
} from 'valibot'

import { InputActionSchema } from './inputDeclarations.ts'
import { issueError, withIssueCode as coded } from './issue-codes.ts'
import { IconRefSchema } from './ui-icons.ts'

import type { InputActionRows } from './inputDeclarations.ts'
import type { BooleanSchema, ExactOptionalSchema, GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_ID = 128
const MAX_TEXT = 512
const MAX_SLOTS = 32
const MAX_SLOT_ITEMS = 16
const MAX_VERBS = 7
const MAX_TIERS = 16
const MAX_MODIFIERS = 32
const MAX_EFFECTS = 8
const MAX_WEAK_POINTS = 16
const MAX_SECONDS = 3600
const MIN_SECONDS = 0.01
const MAX_SPEED = 60
const MAX_REACH = 50
const MAX_MASS = 100_000
const MAX_AMOUNT = 10_000
const MAX_MULTIPLIER = 100
const MAX_ATTR = 10_000_000
const MAX_CREDIT = 60
const ID = /^[a-z][a-zA-Z0-9.-]*$/u
const EFFECT = /^effect\./u
const MAX_EFFECT = 512

const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const text = pipe(string(), minLength(ONE), maxLength(MAX_TEXT))
const seconds = pipe(
  number(),
  finite(),
  minValue(MIN_SECONDS),
  maxValue(MAX_SECONDS),
)
const fraction = pipe(number(), finite(), minValue(NONE), maxValue(ONE))
const amount = pipe(number(), finite(), minValue(NONE), maxValue(MAX_AMOUNT))
const multiplier = pipe(
  number(),
  finite(),
  minValue(NONE),
  maxValue(MAX_MULTIPLIER),
)
/** How long a timed effect lasts, or how often it ticks (HD38). */
const TIMED_SECONDS: GenericSchema<number> = seconds
const effectId: GenericSchema<string> = pipe(
  string(),
  regex(EFFECT),
  maxLength(MAX_EFFECT),
)

/** Unique by a key. */
function uniqueBy<Row>(
  rows: readonly Row[],
  key: (row: Row) => string,
): boolean {
  return new Set(rows.map((row: Row): string => key(row))).size === rows.length
}

// ---------------------------------------------------------------------------------------------------------------
// Slots

/** What a slot holds: a hand (a weapon or tool in use), something worn, a charm, a tool kept to hand, ammunition, or
 *  tack on a mount. */
const SLOT_KINDS = ['hand', 'worn', 'charm', 'tool', 'ammo', 'mount'] as const
type ItemSlotKind = (typeof SLOT_KINDS)[number]
/** One declared equip slot: its id, label key or text, what it holds and how many items it holds at once. */
interface ItemSlot {
  id: string
  label: string
  kind: ItemSlotKind
  max: number
  icon?: string
}
const ItemSlotSchema: GenericSchema<ItemSlot> = strictObject({
  id,
  label: text,
  kind: picklist(SLOT_KINDS),
  max: pipe(number(), integer(), minValue(ONE), maxValue(MAX_SLOT_ITEMS)),
  icon: exactOptional(IconRefSchema),
})
/** A shard's equip-slot table (`combat/items` `slots`): unique ids. */
const ItemSlotsSchema: GenericSchema<ItemSlot[]> = pipe(
  array(ItemSlotSchema),
  minLength(ONE),
  maxLength(MAX_SLOTS),
  check(
    (rows: ItemSlot[]): boolean =>
      uniqueBy(rows, (row: ItemSlot): string => row.id),
    'unique slot ids',
  ),
)

// ---------------------------------------------------------------------------------------------------------------
// Held documents

/** The held presentation classes: each a document schema a named file under `items/held/<class>/` is checked by. */
const HELD_CLASSES = [
  'bow',
  'firearm',
  'launcher',
  'blade',
  'polearm',
  'grapple',
] as const
type HeldClass = (typeof HELD_CLASSES)[number]
const HELD_FILE =
  /^items\/held\/(?<heldClass>bow|firearm|launcher|blade|polearm|grapple)\/[a-z0-9][a-z0-9_.-]{0,127}\.json$/u
/** A row's held document: the named file of its class. */
const ItemHeldSchema: GenericSchema<string> = pipe(string(), regex(HELD_FILE))
/** The class a held file's path names, or `undefined` for a path outside the family. */
function heldClassOf(file: string): HeldClass | undefined {
  const found = HELD_FILE.exec(file)?.groups?.['heldClass']
  return HELD_CLASSES.find((name: HeldClass): boolean => name === found)
}

// ---------------------------------------------------------------------------------------------------------------
// Ammo kind

/** How a ranged item loads: one drawn from a pool each shot, one shot loaded at a time, or rounds in a magazine. */
const AMMO_KINDS = ['draw', 'single', 'magazine'] as const
type AmmoKind = (typeof AMMO_KINDS)[number]
const AmmoKindSchema: GenericSchema<AmmoKind> = picklist(AMMO_KINDS)
/** The ammo kind a row without `kind` meant, as the engine reads it today: a `bow` touch mode draws; otherwise the
 *  `magazine` flag is the reload chip's own test, so a row with it loads a magazine and any other (a `ranged` row with
 *  no magazine, a thrown weapon) loads one at a time. */
function legacyAmmoKind(
  touch: string,
  magazine: boolean | undefined,
): AmmoKind {
  if (touch === 'bow') {
    return 'draw'
  }
  return magazine === true ? 'magazine' : 'single'
}

/** Whether a row's `kind` is the one 0.92.0's repair wrote by mistake: `magazine` on a touch mode other than `bow` or
 *  `ranged` whose `magazine` flag is not set (the engine shows no reload chip for it). */
function misfiledMagazine(
  touch: string,
  magazine: boolean | undefined,
  kind: unknown,
): boolean {
  return (
    kind === 'magazine' &&
    magazine !== true &&
    touch !== 'bow' &&
    touch !== 'ranged'
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Touch verbs

/** How a verb's button reads a press: a tap, held while down, a latch each tap flips, drawn back and released, or
 *  charged while held and let go on release. */
const TOUCH_PRESSES = ['tap', 'hold', 'toggle', 'draw', 'charge'] as const
type TouchPress = (typeof TOUCH_PRESSES)[number]
/** One thumb button: the action it sends, how it reads a press, and its label and icon (the action's own when absent). */
interface TouchVerb {
  action: InputActionRows
  press: TouchPress
  label?: string
  icon?: string
}
const TouchVerbSchema: GenericSchema<TouchVerb> = strictObject({
  action: InputActionSchema,
  press: picklist(TOUCH_PRESSES),
  label: exactOptional(text),
  icon: exactOptional(IconRefSchema),
})
/** An item's or a mode's touch verbs, the primary first: at most seven (the HUD's thumb budget), one per action. */
const TouchVerbsSchema: GenericSchema<TouchVerb[]> = pipe(
  array(TouchVerbSchema),
  minLength(ONE),
  maxLength(MAX_VERBS),
  check(
    (rows: TouchVerb[]): boolean =>
      uniqueBy(rows, (row: TouchVerb): string => row.action),
    'one touch verb per action',
  ),
)
/** The buttons each legacy touch mode drew, as verbs: a melee tap swings and a held tap charges the heavy; a bow
 *  draws and its sight is a latch; a throw winds up while held; a gun fires on a tap and its sight is a latch (an empty
 *  gun reloads itself, so no reload button). */
const LEGACY_RANGED: readonly TouchVerb[] = [
  { action: 'attack', press: 'tap' },
  { action: 'aim', press: 'toggle' },
]
const LEGACY_VERBS: ReadonlyMap<string, readonly TouchVerb[]> = new Map([
  [
    'melee',
    [
      { action: 'attack', press: 'tap' },
      { action: 'heavy', press: 'charge' },
    ],
  ],
  [
    'bow',
    [
      { action: 'attack', press: 'draw' },
      { action: 'aim', press: 'toggle' },
    ],
  ],
  [
    'throwing',
    [
      { action: 'attack', press: 'tap' },
      { action: 'aim', press: 'charge' },
    ],
  ],
  ['ranged', LEGACY_RANGED],
])

/** The verbs a legacy touch mode meant: the actions of its baseline context (`ItemContextSchema`), with `lock` when the
 *  row locks on. */
function legacyTouchVerbs(touch: string, lockOn: boolean): TouchVerb[] {
  const lock: TouchVerb[] = lockOn ? [{ action: 'lock', press: 'toggle' }] : []
  return [...(LEGACY_VERBS.get(touch) ?? LEGACY_RANGED), ...lock]
}

// ---------------------------------------------------------------------------------------------------------------
// Upgrades

/** One stat change: an attribute, how it applies and by what (the economy's modifier grammar). */
interface ItemModifier {
  attr: string
  op: 'add' | 'mul' | 'override'
  value: number
}
const modifier: GenericSchema<ItemModifier> = strictObject({
  attr: id,
  op: picklist(['add', 'mul', 'override']),
  value: pipe(number(), finite(), minValue(-MAX_ATTR), maxValue(MAX_ATTR)),
})
/** One tier of an item's upgrade track: what it is called, what unlocks it (a catalogue or goods id) and its changes. */
interface ItemUpgrade {
  tier: number
  label: string
  needs?: string
  modifiers: ItemModifier[]
}
const ItemUpgradeSchema: GenericSchema<ItemUpgrade> = strictObject({
  tier: pipe(number(), integer(), minValue(ONE), maxValue(MAX_TIERS)),
  label: text,
  needs: exactOptional(id),
  modifiers: pipe(array(modifier), maxLength(MAX_MODIFIERS)),
})
/** An item's upgrade track: tiers 1, 2, 3 ... in order. */
const ItemUpgradesSchema: GenericSchema<ItemUpgrade[]> = pipe(
  array(ItemUpgradeSchema),
  minLength(ONE),
  maxLength(MAX_TIERS),
  check(
    (rows: ItemUpgrade[]): boolean =>
      rows.every(
        (row: ItemUpgrade, index: number): boolean => row.tier === index + ONE,
      ),
    'upgrade tiers run 1, 2, 3 in order',
  ),
)

// ---------------------------------------------------------------------------------------------------------------
// Strikes: effects, pull, reflect, reserved rules

/** A timed effect a landed hit applies to what it hits, for `seconds` (the effect's own when absent), with a chance. */
interface HitEffect {
  effect: string
  seconds?: number
  chance?: number
}
const HitEffectSchema: GenericSchema<HitEffect> = strictObject({
  effect: effectId,
  seconds: exactOptional(seconds),
  chance: exactOptional(fraction),
})
const HitEffectsSchema: GenericSchema<HitEffect[]> = pipe(
  array(HitEffectSchema),
  minLength(ONE),
  maxLength(MAX_EFFECTS),
  check(
    (rows: HitEffect[]): boolean =>
      uniqueBy(rows, (row: HitEffect): string => row.effect),
    'one hit effect per effect',
  ),
)
/** A hit that moves bodies: which body moves (the target to the striker, the striker to the target, whichever weighs
 *  less, or both to meet), how fast, where it stops (metres apart) and for how long at most. A body heavier than `mass`
 *  (kilograms) does not move; with `lighter`, the heavier body is the anchor. */
interface Pull {
  moves: 'both' | 'lighter' | 'self' | 'target'
  speed: number
  stop: number
  seconds: number
  mass?: number
}
const pullSpeed = pipe(
  number(),
  finite(),
  minValue(MIN_SECONDS),
  maxValue(MAX_SPEED),
)
const pullStop = pipe(number(), finite(), minValue(NONE), maxValue(MAX_REACH))
const mass = pipe(number(), finite(), minValue(MIN_SECONDS), maxValue(MAX_MASS))
const PullSchema: GenericSchema<Pull> = strictObject({
  moves: picklist(['target', 'self', 'lighter', 'both']),
  speed: pullSpeed,
  stop: pullStop,
  seconds,
  mass: exactOptional(mass),
})
/** HD34, reserved for the combat engine: what a strike does to poise, the window a dodge beats it in (and a perfect
 *  dodge's), the opening it leaves on its target, and whether it is a finisher (only on a broken foe or one below a
 *  health fraction). Admitted and checked; nothing reads it yet. */
interface StrikeRules {
  poise?: number
  dodge?: { window: number; perfect?: number }
  opening?: { seconds: number; multiplier: number }
  finisher?: { below?: number; broken?: boolean }
}
const dodgeWindows = strictObject({
  window: seconds,
  perfect: exactOptional(seconds),
})
const dodge = pipe(
  dodgeWindows,
  check(
    (row: Readonly<{ window: number; perfect?: number }>): boolean =>
      row.perfect === undefined || row.perfect <= row.window,
    'a perfect dodge window inside the dodge window',
  ),
)
const finisherWhen = strictObject({
  below: exactOptional(fraction),
  broken: exactOptional(boolean()),
})
const finisher = pipe(
  finisherWhen,
  check(
    (row: Readonly<{ below?: number; broken?: boolean }>): boolean =>
      row.below !== undefined || row.broken === true,
    'a finisher says when it may land',
  ),
)
const opening = strictObject({ seconds, multiplier })
const StrikeRulesSchema: GenericSchema<StrikeRules> = strictObject({
  poise: exactOptional(amount),
  dodge: exactOptional(dodge),
  opening: exactOptional(opening),
  finisher: exactOptional(finisher),
})
/** The strike parts every strike row takes (combat strikes, creature strikes, an item's attacks). */
interface StrikeParts {
  effects?: HitEffect[]
  pull?: Pull
  reflects?: boolean
  reflectable?: boolean
  rules?: StrikeRules
}
// oxlint-disable-next-line typescript/consistent-type-definitions -- valibot's ObjectEntries needs the index signature only a type alias has
type StrikePartEntries = {
  readonly effects: ExactOptionalSchema<GenericSchema<HitEffect[]>, undefined>
  readonly pull: ExactOptionalSchema<GenericSchema<Pull>, undefined>
  readonly reflects: ExactOptionalSchema<BooleanSchema<undefined>, undefined>
  readonly reflectable: ExactOptionalSchema<BooleanSchema<undefined>, undefined>
  readonly rules: ExactOptionalSchema<GenericSchema<StrikeRules>, undefined>
}
const STRIKE_PARTS: StrikePartEntries = {
  effects: exactOptional(HitEffectsSchema),
  pull: exactOptional(PullSchema),
  reflects: exactOptional(boolean()),
  reflectable: exactOptional(boolean()),
  rules: exactOptional(StrikeRulesSchema),
}

/** HD34, reserved for the combat engine: a species' poise (its meter, regeneration per second, how long it stays broken,
 *  how long it is immune after and the damage multiplier while broken), its weak points (a body part and a multiplier),
 *  the most of its health one blow may take, and armour (blows below `below` damage glance off). */
interface WeakPoint {
  id: string
  part: string
  multiplier: number
}
interface SpeciesRules {
  poise?: {
    max: number
    regen: number
    broken: number
    immune: number
    multiplier: number
  }
  weakPoints?: WeakPoint[]
  damageCap?: number
  armour?: { below: number }
}
const poiseMax = pipe(amount, minValue(MIN_SECONDS))
const immune = pipe(number(), finite(), minValue(NONE), maxValue(MAX_SECONDS))
const poise = strictObject({
  max: poiseMax,
  regen: amount,
  broken: seconds,
  immune,
  multiplier,
})
const weakPoint = strictObject({ id, part: id, multiplier })
const weakPointRows = array(weakPoint)
const weakPoints = pipe(
  weakPointRows,
  minLength(ONE),
  maxLength(MAX_WEAK_POINTS),
  check(
    (rows: WeakPoint[]): boolean =>
      uniqueBy(rows, (row: WeakPoint): string => row.id),
    'unique weak point ids',
  ),
)
const damageCap = pipe(fraction, minValue(MIN_SECONDS))
const armour = strictObject({ below: amount })
const SpeciesRulesSchema: GenericSchema<SpeciesRules> = strictObject({
  poise: exactOptional(poise),
  weakPoints: exactOptional(weakPoints),
  damageCap: exactOptional(damageCap),
  armour: exactOptional(armour),
})
/** What a species row takes: its mass (kilograms, what a `lighter` pull weighs) and the reserved rules. */
interface SpeciesParts {
  mass?: number
  rules?: SpeciesRules
}
// oxlint-disable-next-line typescript/consistent-type-definitions -- valibot's ObjectEntries needs the index signature only a type alias has
type SpeciesPartEntries = {
  readonly mass: ExactOptionalSchema<GenericSchema<number>, undefined>
  readonly rules: ExactOptionalSchema<GenericSchema<SpeciesRules>, undefined>
}
const SPECIES_PARTS: SpeciesPartEntries = {
  mass: exactOptional(mass),
  rules: exactOptional(SpeciesRulesSchema),
}

/** Kill credit: a hit's causer keeps the kill for `seconds` after the hit, and with `environment` a death the world
 *  causes in that time (a fall, a hazard, a shove off a ledge) is theirs too. */
interface KillCredit {
  seconds: number
  environment: boolean
}
const KillCreditSchema: GenericSchema<KillCredit> = strictObject({
  seconds: pipe(number(), finite(), minValue(NONE), maxValue(MAX_CREDIT)),
  environment: boolean(),
})

// ---------------------------------------------------------------------------------------------------------------
// Rules

/** What `itemTemplateRules` reads of a `combat/items` section. */
interface TemplateRow {
  readonly id: string
  readonly equip?: string
  readonly held?: string
  readonly equipment?: {
    readonly ui: {
      readonly touch?: string
      readonly verbs?: readonly TouchVerb[]
      readonly ammo?: { readonly magazine?: boolean; readonly kind?: AmmoKind }
    }
  }
}
interface TemplateItems {
  readonly rows: readonly TemplateRow[]
  readonly slots?: readonly ItemSlot[]
}

/** A row whose ammo kind disagrees with the kind its legacy touch mode and `magazine` flag mean (what an engine that
 *  reads only the legacy fields loads). */
function ammoDisagrees(row: TemplateRow): boolean {
  const ui = row.equipment?.ui
  const kind = ui?.ammo?.kind
  return (
    kind !== undefined &&
    ui?.touch !== undefined &&
    kind !== legacyAmmoKind(ui.touch, ui.ammo?.magazine)
  )
}

/** A row with equipment that says neither its touch verbs nor its legacy touch mode, or that dropped its touch mode
 *  and has ammo with no kind (nothing left to read how it loads from). */
function untouched(row: TemplateRow): boolean {
  const ui = row.equipment?.ui
  return (
    ui !== undefined &&
    ui.touch === undefined &&
    (ui.verbs === undefined ||
      (ui.ammo !== undefined && ui.ammo.kind === undefined))
  )
}

/** The template's references: `equip` names a declared slot (a slot's `max` bounds what is worn at once, not how many
 *  rows may name it), a held file belongs to one row, an ammo kind agrees with the legacy fields, and equipment says
 *  its touch verbs (or its legacy touch mode). */
function itemTemplateRules(items: Readonly<TemplateItems>): string[] {
  const slots = new Set(
    (items.slots ?? []).map((slot: Readonly<ItemSlot>): string => slot.id),
  )
  const held = items.rows.flatMap((row: TemplateRow): string[] =>
    row.held === undefined ? [] : [row.held],
  )
  const unslotted = items.rows.some(
    (row: TemplateRow): boolean =>
      row.equip !== undefined && !slots.has(row.equip),
  )
  return [
    ...(unslotted ? ['item equip names a declared slot'] : []),
    ...(new Set(held).size === held.length
      ? []
      : ['one item per held document']),
    ...items.rows
      .filter((row: TemplateRow): boolean => ammoDisagrees(row))
      .map(
        (row: TemplateRow): string =>
          `ammo kind agrees with the legacy touch and magazine: ${row.id}`,
      ),
    ...items.rows
      .filter((row: TemplateRow): boolean => untouched(row))
      .map(
        (row: TemplateRow): string =>
          `equipment says its touch verbs and its ammo kind: ${row.id}`,
      ),
  ]
}

/** Every item's held file is a named file of the shard. */
function heldFileRules(
  items: Readonly<TemplateItems>,
  named: ReadonlySet<string>,
): string[] {
  return items.rows
    .filter(
      (row: TemplateRow): boolean =>
        row.held !== undefined && !named.has(row.held),
    )
    .map(
      (row: TemplateRow): string => `item held file is a named file: ${row.id}`,
    )
}

type JsonRow = Readonly<Record<string, unknown>>
function isRow(value: unknown): value is JsonRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Every row of an `effects` list anywhere under `value`. */
function effectRowsUnder(value: unknown): JsonRow[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry: unknown): JsonRow[] => effectRowsUnder(entry))
  }
  if (!isRow(value)) {
    return []
  }
  const { effects } = value
  const own = Array.isArray(effects)
    ? effects.filter((entry: unknown): entry is JsonRow => isRow(entry))
    : []
  return [
    ...own,
    ...Object.values(value).flatMap((entry: unknown): JsonRow[] =>
      effectRowsUnder(entry),
    ),
  ]
}

/** The sections whose `effects` rows are hits (strikes, creature strikes, item attacks). */
const STRIKE_SECTIONS: readonly string[] = [
  'combat/strikes',
  'actors/strikes',
  'actors/creatures',
  'combat/items',
]
/** The sections that declare economies (loot rows, the client plan's catalogue). */
const ECONOMY_SECTIONS: readonly string[] = ['economy/loot', 'client/plan']

/** Every `effects` row of an `economy` anywhere under `value`. */
function economyEffectsUnder(value: unknown): JsonRow[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry: unknown): JsonRow[] =>
      economyEffectsUnder(entry),
    )
  }
  if (!isRow(value)) {
    return []
  }
  const { economy } = value
  const effects =
    isRow(economy) && Array.isArray(economy['effects'])
      ? economy['effects']
      : []
  const rows = effects.filter((entry: unknown): entry is JsonRow =>
    isRow(entry),
  )
  return [
    ...rows,
    ...Object.values(value).flatMap((entry: unknown): JsonRow[] =>
      economyEffectsUnder(entry),
    ),
  ]
}

/** A hit's effects (an `effects` row with an `effect` and no `id`, under `strikes`) name timed effects an economy
 *  declares (an economy's `effects` row with `kind: timed`, under `economies`). */
function strikeEffectRules(
  strikes: readonly unknown[],
  economies: readonly unknown[],
): string[] {
  const timed = new Set(
    economyEffectsUnder(economies).flatMap((row: JsonRow): unknown[] =>
      row['kind'] === 'timed' ? [row['id']] : [],
    ),
  )
  const missing = effectRowsUnder(strikes).flatMap((row: JsonRow): unknown[] =>
    typeof row['effect'] === 'string' &&
    !Object.hasOwn(row, 'id') &&
    !timed.has(row['effect'])
      ? [row['effect']]
      : [],
  )
  return [...new Set(missing)].map(
    (effect: unknown): string =>
      `strike effect names a declared timed effect: ${String(effect)}`,
  )
}

/** What `itemShardRules` reads of a whole shard folder: its items, its named files and its section payloads. */
interface ItemFolder {
  readonly items: Readonly<TemplateItems>
  readonly named: ReadonlySet<string>
  readonly sections: ReadonlyMap<string, unknown>
}

/** The payloads of the named sections a folder has. */
function payloadsOf(
  sections: ReadonlyMap<string, unknown>,
  names: readonly string[],
): unknown[] {
  return names.flatMap((name: string): unknown[] =>
    sections.has(name) ? [sections.get(name)] : [],
  )
}

/** The template's whole-folder rules: held files are named files of the folder, and every hit effect of a strike
 *  section names a timed effect an economy of the folder declares. */
function itemShardRules(folder: Readonly<ItemFolder>): string[] {
  return [
    ...heldFileRules(folder.items, folder.named),
    ...strikeEffectRules(
      payloadsOf(folder.sections, STRIKE_SECTIONS),
      payloadsOf(folder.sections, ECONOMY_SECTIONS),
    ),
  ]
}

/** Throw `item-templates` when a folder breaks `itemShardRules`: `files` are its index rows (a held file is one with
 *  that `name`), `sections` its section payloads. */
function checkItemFolder(
  items: Readonly<TemplateItems>,
  files: readonly Readonly<{ name?: string }>[],
  sections: ReadonlyMap<string, unknown>,
): void {
  const named = new Set(
    files.flatMap((file: Readonly<{ name?: string }>): string[] =>
      file.name === undefined ? [] : [file.name],
    ),
  )
  const errors = coded('item-templates', (): string[] =>
    itemShardRules({ items, named, sections }),
  )
  if (errors.length > NONE) {
    throw issueError('item-templates', errors.join('; '))
  }
}

export {
  AMMO_KINDS,
  AmmoKindSchema,
  HELD_CLASSES,
  HitEffectSchema,
  HitEffectsSchema,
  ItemHeldSchema,
  ItemSlotsSchema,
  ItemUpgradesSchema,
  KillCreditSchema,
  PullSchema,
  SLOT_KINDS,
  SPECIES_PARTS,
  STRIKE_PARTS,
  SpeciesRulesSchema,
  StrikeRulesSchema,
  TIMED_SECONDS,
  TOUCH_PRESSES,
  TouchVerbsSchema,
  checkItemFolder,
  heldClassOf,
  heldFileRules,
  itemShardRules,
  itemTemplateRules,
  legacyAmmoKind,
  misfiledMagazine,
  legacyTouchVerbs,
  strikeEffectRules,
}
export type {
  AmmoKind,
  HeldClass,
  HitEffect,
  ItemModifier,
  ItemSlot,
  ItemSlotKind,
  ItemUpgrade,
  KillCredit,
  Pull,
  SpeciesPartEntries,
  SpeciesParts,
  SpeciesRules,
  StrikePartEntries,
  StrikeParts,
  StrikeRules,
  TouchPress,
  TouchVerb,
}
