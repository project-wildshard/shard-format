// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/consistent-type-definitions, eslint/max-statements, eslint/max-lines, eslint/complexity, eslint/max-lines-per-function, unicorn/no-array-callback-reference, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; part entries are type aliases; a rule walks each reference list in turn; a valibot schema nests its pipes
/**
 * HOST-AUDIT HA14 (G7): the held arms, on `combat/items` `arms`. Item rows say their slot (`equip`) and held document
 * (`held`); what the one-zone `held/slots.json` said beyond that, the engine needs to stand the arms without guessing:
 *
 * - `id`: the arms' stable id, which the arms' steps and saves key off (the old document's `id`).
 * - `slots`: each held item row (`item`, a row with a `held` document) under a stable slot `id`, in construction
 *   order; `registration` the order they register in (default: the same). A `starter` slot (lane ha14-3, Nine's wood
 *   jian) holds a weapon row with no held document: a starter `blade` (`wood` or `iron`), its `viewmodel` (`wood`,
 *   `iron`, or `declared` by the shard) and an optional `framing` document, the held slot grammar's starter form.
 * - `bindAt` (`equipment`, the default, or `entered`) and `pause` (the loader yields between slot constructions).
 * - `primary`, `rifle` (a firearm), `secondary`, `extras` and `order`: where each slot goes among the hands, every
 *   weapon slot once (`order` the display order).
 * - `unlock` and `initial`: the slots selection starts unlocked, and the first pick.
 * - No list but `registration` names a tool (a `grapple` document).
 * - `mount`: the slots usable while mounted (a bow, polearm or blade document).
 * - `refills`: a slot's ammunition refill: `add-magazine` (a bow) or `fill-capacity` (a polearm).
 * - `upgrades`: a slot's swap for a stronger item (`replacement` item and name, never one of the slots' items), `bow`
 *   or `blade-pass` by its document's class, a bow's optional `charged-pierce` power.
 *
 * Slot ids, not item ids, are what saves hold, so a shard can rename an item without breaking a save.
 */
import {
  array,
  safeParse,
  check,
  boolean,
  exactOptional,
  literal,
  maxLength,
  minLength,
  picklist,
  pipe,
  regex,
  strictObject,
  string,
} from 'valibot'

import { BowVariantSchema } from './bowVariantRows.ts'
import { heldClassOf } from './item-template.ts'
import { ReturnProgramDocumentSchema } from './returnProgramDocument.ts'

import type { BowVariantRows } from './bowVariantRows.ts'
import type { GenericSchema } from 'valibot'

const ONE = 1
const MAX_ID = 128
const MAX_NAME = 512
const MAX_SLOTS = 32
const MAX_CHANGES = 16

const slotId = pipe(string(), regex(/^[a-z][a-z0-9.-]*$/u), maxLength(MAX_ID))
const fileName = pipe(
  string(),
  regex(/^[a-z0-9][a-z0-9_./-]*\.json$/u),
  maxLength(MAX_NAME),
)
const itemId = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const WEAPON_ITEM = /^weapon\.[a-zA-Z0-9][a-zA-Z0-9.-]*$/u
/** The longest trail a charged bow power draws. */
const MAX_TRAIL_POINTS = 48
const slotList = pipe(array(slotId), maxLength(MAX_SLOTS))

type ArmsStarter = {
  blade: 'wood' | 'iron'
  viewmodel: 'wood' | 'iron' | 'declared'
  framing?: string
}
type ArmsSlot = { id: string; item: string; starter?: ArmsStarter }
type ArmsRefill = { slot: string; kind: 'add-magazine' | 'fill-capacity' }
type ArmsUpgrade = {
  id: string
  slot: string
  kind: 'bow' | 'blade-pass'
  replacement: { item: string; name: string }
  power?: { kind: 'charged-pierce'; rows: BowVariantRows }
}
type ItemArms = {
  id: string
  slots: ArmsSlot[]
  registration?: string[]
  bindAt?: 'equipment' | 'entered'
  pause?: boolean
  primary: string
  rifle?: string
  secondary?: string
  extras: string[]
  order?: string[]
  unlock: string[]
  initial?: string
  mount: string[]
  refills: ArmsRefill[]
  upgrades: ArmsUpgrade[]
}

/** The arms as written: a bow power's rows are checked by their own parser. */
type ItemArmsInput = Omit<ItemArms, 'upgrades'> & {
  upgrades: (Omit<ArmsUpgrade, 'power'> & {
    power?: { kind: 'charged-pierce'; rows: unknown }
  })[]
}

const ItemArmsSchema: GenericSchema<ItemArmsInput, ItemArms> = strictObject({
  id: slotId,
  slots: pipe(
    array(
      strictObject({
        id: slotId,
        item: itemId,
        starter: exactOptional(
          strictObject({
            blade: picklist(['wood', 'iron']),
            viewmodel: picklist(['wood', 'iron', 'declared']),
            framing: exactOptional(fileName),
          }),
        ),
      }),
    ),
    minLength(ONE),
    maxLength(MAX_SLOTS),
  ),
  registration: exactOptional(slotList),
  bindAt: exactOptional(picklist(['equipment', 'entered'])),
  pause: exactOptional(boolean()),
  primary: slotId,
  rifle: exactOptional(slotId),
  secondary: exactOptional(slotId),
  extras: slotList,
  order: exactOptional(slotList),
  unlock: slotList,
  initial: exactOptional(slotId),
  mount: slotList,
  refills: pipe(
    array(
      strictObject({
        slot: slotId,
        kind: picklist(['add-magazine', 'fill-capacity']),
      }),
    ),
    maxLength(MAX_CHANGES),
  ),
  upgrades: pipe(
    array(
      strictObject({
        id: slotId,
        slot: slotId,
        kind: picklist(['bow', 'blade-pass']),
        replacement: strictObject({
          // Codex HA14 r1: a weapon item id, as the old document's
          item: pipe(itemId, regex(WEAPON_ITEM)),
          name: pipe(string(), minLength(ONE), maxLength(MAX_NAME)),
        }),
        power: exactOptional(
          strictObject({
            kind: literal('charged-pierce'),
            // Codex HA14 r2: the old document's projection: the power's return script is a whole declaration
            rows: pipe(
              BowVariantSchema,
              check(
                (rows: BowVariantRows): boolean =>
                  safeParse(ReturnProgramDocumentSchema, rows.program).success,
                'a charged power declares its whole return script',
              ),
            ),
          }),
        ),
      }),
    ),
    maxLength(MAX_CHANGES),
  ),
})

function unique(values: readonly string[]): boolean {
  return new Set(values).size === values.length
}

/** What the arms rules read of each item row: its id and its held document, if it has one. */
type ArmsItem = {
  readonly id: string
  readonly kind?: string
  readonly held?: string
  readonly profile?: Readonly<{ family: string }>
}

/** The held classes each use takes. */
const MOUNTED = new Set(['bow', 'polearm', 'blade'])
const REFILL_CLASS: Readonly<Record<ArmsRefill['kind'], string>> = {
  'add-magazine': 'bow',
  'fill-capacity': 'polearm',
}
/** A starter slot's class (a blade with no held document). */
const STARTER = 'starter'
const UPGRADE_CLASS: Readonly<Record<ArmsUpgrade['kind'], string>> = {
  bow: 'bow',
  'blade-pass': 'blade',
}

/** The weapon profile family each held weapon class stands on (the engine's held claims). */
const CLASS_FAMILY: Readonly<Record<string, string>> = {
  blade: 'melee',
  polearm: 'thrown',
  bow: 'bow',
  firearm: 'firearm',
}

/** Codex HA14 r3: a slot's item kind and profile family match its held document's class: a grapple document on a
 *  `tool` row, a weapon document on a `weapon` row whose profile family is that class's. */
function itemFits(row: ArmsItem): boolean {
  if (row.held === undefined) {
    return true
  }
  const held = heldClassOf(row.held)
  if (held === 'grapple' || row.kind === 'tool') {
    return held === 'grapple' && row.kind !== 'weapon'
  }
  return row.profile?.family === CLASS_FAMILY[held ?? '']
}

/** A row's held class: a `tool` row is a tool whatever its held document, so it never takes a weapon's place (Codex
 *  HA14 r2); a row with no held document has none. */
function classOf(row: ArmsItem): string | undefined {
  if (row.held === undefined) {
    return undefined
  }
  return row.kind === 'tool' ? 'grapple' : heldClassOf(row.held)
}

/** HA14: the arms' references: each slot a held item row once, every list naming declared slots, the hands no tool,
 *  and each mount, refill and upgrade on a slot whose document class can take it. */
function itemArmsRules(
  arms: Readonly<ItemArms> | undefined,
  rows: readonly ArmsItem[],
): string[] {
  if (arms === undefined) {
    return []
  }
  const classes = new Map(
    rows.map((row: ArmsItem): [string, string | undefined] => [
      row.id,
      classOf(row),
    ]),
  )
  // A starter slot's class is `starter`: a hand's blade with no held document, never mounted, refilled or upgraded
  const slotClass = (slot: ArmsSlot): string | undefined =>
    slot.starter === undefined ? classes.get(slot.item) : STARTER
  const slots = new Map(
    arms.slots.map((slot: ArmsSlot): [string, string | undefined] => [
      slot.id,
      slotClass(slot),
    ]),
  )
  const errors: string[] = []
  const known = (id: string): boolean => slots.has(id)
  if (
    !unique(arms.slots.map((slot: ArmsSlot): string => slot.id)) ||
    !unique(arms.slots.map((slot: ArmsSlot): string => slot.item))
  ) {
    errors.push('arms slots and their items each once')
  }
  if (
    arms.slots.some(
      (slot: ArmsSlot): boolean =>
        slot.starter === undefined && classes.get(slot.item) === undefined,
    )
  ) {
    errors.push('an arms slot names an item row with a held document')
  }
  if (
    arms.slots.some(
      (slot: ArmsSlot): boolean =>
        slot.starter !== undefined &&
        !rows.some(
          (row: ArmsItem): boolean =>
            row.id === slot.item &&
            row.kind === 'weapon' &&
            row.held === undefined,
        ),
    )
  ) {
    errors.push('an arms starter slot names a weapon row with no held document')
  }
  const used = new Set(arms.slots.map((slot: ArmsSlot): string => slot.item))
  if (
    rows.some((row: ArmsItem): boolean => used.has(row.id) && !itemFits(row))
  ) {
    errors.push(
      'an arms slot’s item kind and profile family match its held class',
    )
  }
  const registration = arms.registration ?? []
  if (
    arms.registration !== undefined &&
    (!unique(registration) ||
      registration.length !== arms.slots.length ||
      !registration.every(known))
  ) {
    errors.push('arms registration covers every slot once')
  }
  const hands = [
    arms.primary,
    ...(arms.rifle === undefined ? [] : [arms.rifle]),
    ...(arms.secondary === undefined ? [] : [arms.secondary]),
    ...arms.extras,
  ]
  const lists = [
    hands,
    arms.order ?? [],
    arms.unlock,
    arms.mount,
    arms.initial === undefined ? [] : [arms.initial],
  ]
  if (!lists.every((list: readonly string[]): boolean => list.every(known))) {
    errors.push('arms lists name declared slots')
  }
  if (
    !unique(hands) ||
    !unique(arms.order ?? []) ||
    !unique(arms.unlock) ||
    !unique(arms.mount)
  ) {
    errors.push('arms lists name each slot once')
  }
  // Codex HA14 r1: the old document's invariants: the hands hold every weapon slot once, a rifle is a firearm, and
  // no list but registration names a tool
  const weapons = arms.slots
    .filter((slot: ArmsSlot): boolean => classes.get(slot.item) !== 'grapple')
    .map((slot: ArmsSlot): string => slot.id)
  if (
    hands.length !== weapons.length ||
    !weapons.every((id: string): boolean => hands.includes(id))
  ) {
    errors.push('arms hands hold every weapon slot once')
  }
  if (arms.rifle !== undefined && slots.get(arms.rifle) !== 'firearm') {
    errors.push('an arms rifle slot holds a firearm')
  }
  if (
    lists.some((list: readonly string[]): boolean =>
      list.some((id: string): boolean => slots.get(id) === 'grapple'),
    )
  ) {
    errors.push('arms lists name no tool')
  }
  if (
    arms.mount.some((id: string): boolean => !MOUNTED.has(slots.get(id) ?? ''))
  ) {
    errors.push('an arms mount slot holds a bow, polearm or blade')
  }
  if (
    !unique(arms.refills.map((row: ArmsRefill): string => row.slot)) ||
    arms.refills.some(
      (row: ArmsRefill): boolean =>
        slots.get(row.slot) !== REFILL_CLASS[row.kind],
    )
  ) {
    errors.push('an arms refill fits its slot’s held class, once a slot')
  }
  const items = new Set(arms.slots.map((slot: ArmsSlot): string => slot.item))
  if (
    !unique(arms.upgrades.map((row: ArmsUpgrade): string => row.id)) ||
    !unique(
      arms.upgrades.map((row: ArmsUpgrade): string => row.replacement.item),
    ) ||
    arms.upgrades.some(
      (row: ArmsUpgrade): boolean =>
        slots.get(row.slot) !== UPGRADE_CLASS[row.kind] ||
        items.has(row.replacement.item) ||
        (row.power !== undefined &&
          (row.kind !== 'bow' ||
            row.power.rows.id !== row.replacement.item ||
            row.power.rows.name !== row.replacement.name ||
            row.power.rows.trail.points > MAX_TRAIL_POINTS)),
    )
  ) {
    errors.push(
      'an arms upgrade fits its slot’s held class and swaps in an item no slot holds',
    )
  }
  return errors
}

export { ItemArmsSchema, itemArmsRules }
export type {
  ArmsItem,
  ArmsRefill,
  ArmsSlot,
  ArmsStarter,
  ArmsUpgrade,
  ItemArms,
  ItemArmsInput,
}
