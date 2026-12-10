// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- a step edits the shard it is handed, in place; the step and the words it replaces read as one
/**
 * HOST-AUDIT HA14 (G7, J486): item templates. What an item row said through a weapon's name, a fixed slot union or a
 * section of its own, it now says as template data (`item-template.ts`):
 *
 * - an ammo row's `kind`, from its touch mode and `magazine` flag (as the engine reads them today);
 * - the row's touch `verbs`, from its touch mode (its baseline context's actions, `lock` when it locks on);
 * - the declared slot table and each row's `equip`, from `loadout.runtime.owners`' fixed slot names;
 * - `combat/items` `swept`, a copy of the `held/melee` section (a file with no `combat/items` gains one with no rows).
 *
 * It fills, never moves: every old word stays until HA14's delete step (D), so an engine that still reads it plays as
 * before. The section is written only when the format admits the result and the file stays inside the source byte
 * cap; a partly filled file gets what it still lacks. A same-version repair: it writes what format
 * 0.1.0.6 admits and runs on any file that still lacks one of these. The weapon documents in named files
 * (`weapons/*.json`) and the one-shard `held/equipment`, `held/gear` and `held/loadout` sections move when their shards
 * rebuild on the template (an `items/held/<class>/` document named by the row's `held`, `slots`, `equip`).
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import {
  legacyAmmoKind,
  legacyTouchVerbs,
  misfiledMagazine,
} from './item-template.ts'
import { ItemsSchema } from './items.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const ITEMS = 'combat/items'
const SCHEMA = `wildshard:${ITEMS}@1`
const MELEE = 'held/melee'
const NONE = 0
const SLOT_MAX = 1

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The `combat/items` section's items, if it has any. */
function itemsOf(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(ITEMS)
  const { items } = isRecord(section) ? section : { items: undefined }
  return isRecord(items) ? items : undefined
}

/** The item rows (weapons and tools). */
function rowsOf(items: Readonly<JsonRecord>): JsonRecord[] {
  const { rows } = items
  return (Array.isArray(rows) ? rows : []).filter(
    (row: unknown): row is JsonRecord => isRecord(row),
  )
}

/** A row's equipment `ui`, if it has one. */
function equipmentUi(row: Readonly<JsonRecord>): JsonRecord | undefined {
  const { equipment } = row
  const { ui } = isRecord(equipment) ? equipment : { ui: undefined }
  return isRecord(ui) ? ui : undefined
}

/** Fill an ammo row's kind from its touch mode and `magazine` flag, and mend the `magazine` kind 0.92.0 wrote on a
 *  thrown weapon with no magazine; whether it changed. */
function fillAmmoKind(ammo: unknown, touch: string): boolean {
  if (!isRecord(ammo)) {
    return false
  }
  const { magazine, kind } = ammo
  const flag = typeof magazine === 'boolean' ? magazine : undefined
  if (kind !== undefined && !misfiledMagazine(touch, flag, kind)) {
    return false
  }
  ammo['kind'] = legacyAmmoKind(touch, flag)
  return true
}

/** Fill one equipment ui's ammo kind and touch verbs from its touch mode; whether anything changed. */
function fillOneUi(ui: JsonRecord): boolean {
  const { touch, ammo, verbs, lockOn } = ui
  if (typeof touch !== 'string') {
    return false
  }
  const kind = fillAmmoKind(ammo, touch)
  if (verbs !== undefined) {
    return kind
  }
  ui['verbs'] = legacyTouchVerbs(touch, lockOn === true)
  return true
}

/** Fill each ammo row's kind and each equipment's touch verbs; whether anything changed. */
function fillUi(items: Readonly<JsonRecord>): boolean {
  return rowsOf(items)
    .map((row: Readonly<JsonRecord>): boolean => {
      const ui = equipmentUi(row)
      return ui !== undefined && fillOneUi(ui)
    })
    .includes(true)
}

/** The runtime owners (`loadout.runtime.owners`), if a row lists them. */
function ownersOf(items: Readonly<JsonRecord>): JsonRecord[] | undefined {
  const { loadout } = items
  const { runtime } = isRecord(loadout) ? loadout : { runtime: undefined }
  const { owners } = isRecord(runtime) ? runtime : { owners: undefined }
  return Array.isArray(owners)
    ? owners.filter((owner: unknown): owner is JsonRecord => isRecord(owner))
    : undefined
}

/** The owners' slots in first-seen order, each owner's row equipped with its slot when it has none. */
function equipOwners(
  rows: readonly JsonRecord[],
  owners: readonly JsonRecord[],
): string[] {
  const slots: string[] = []
  for (const { slot, item } of owners) {
    if (typeof slot === 'string') {
      slots.push(...(slots.includes(slot) ? [] : [slot]))
      const row = rows.find(
        (entry: Readonly<JsonRecord>): boolean => entry['id'] === item,
      )
      if (row !== undefined && row['equip'] === undefined) {
        row['equip'] = slot
      }
    }
  }
  return slots
}

/** Slot rows for the owners' slots a table lacks. */
function missingSlots(
  table: readonly unknown[],
  slots: readonly string[],
): JsonRecord[] {
  const ids = new Set(
    table.flatMap((row: unknown): unknown[] =>
      isRecord(row) ? [row['id']] : [],
    ),
  )
  return slots
    .filter((slot: string): boolean => !ids.has(slot))
    .map((slot: string): JsonRecord => ({
      id: slot,
      label: slot,
      kind: 'hand',
      max: SLOT_MAX,
    }))
}

/** The runtime owners' fixed slots added to the declared slot table where it lacks them, and each owner's row's
 *  `equip` where it has none; whether anything changed. */
function fillSlots(items: JsonRecord): boolean {
  const owners = ownersOf(items)
  if (owners === undefined) {
    return false
  }
  const before = JSON.stringify(items)
  const { slots: declared } = items
  const table: unknown[] = Array.isArray(declared) ? declared : []
  const added = missingSlots(table, equipOwners(rowsOf(items), owners))
  if (
    added.length > NONE &&
    (declared === undefined || Array.isArray(declared))
  ) {
    items['slots'] = [...table, ...added]
  }
  return JSON.stringify(items) !== before
}

/** `held/melee` copied to `combat/items` `swept`; whether anything changed. */
function fillSwept(
  shard: Readonly<MigratingShard>,
  items: JsonRecord,
): boolean {
  const melee = shard.sections.get(MELEE)
  if (!isRecord(melee) || items['swept'] !== undefined) {
    return false
  }
  items['swept'] = structuredClone(melee)
  return true
}

/** The items a file with `held/melee` and no items (no `combat/items`, or an envelope without them) starts from: no
 *  rows, no contexts, an empty loadout. */
function emptyItems(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(ITEMS)
  return (section === undefined || isRecord(section)) &&
    isRecord(shard.sections.get(MELEE))
    ? {
        version: 1,
        rows: [],
        contexts: [],
        // oxlint-disable-next-line unicorn/no-null -- an empty loadout's two hands are JSON null
        loadout: { primary: null, secondary: null, tools: [] },
      }
    : undefined
}

/** The `combat/items` section holding `items`, keeping the rest of the old envelope. */
function sectionOf(
  shard: Readonly<MigratingShard>,
  items: Readonly<JsonRecord>,
): JsonRecord {
  const old = shard.sections.get(ITEMS)
  return { ...(isRecord(old) ? old : {}), items }
}

/** The items with each fill applied in turn, each kept only when the format admits the result and the file stays
 *  inside the source byte cap (one refused fill never holds back another); whether anything was kept. */
function filled(
  shard: Readonly<MigratingShard>,
  items: Readonly<JsonRecord>,
): { items: JsonRecord; changed: boolean } {
  const fills = [
    fillUi,
    fillSlots,
    (copy: JsonRecord): boolean => fillSwept(shard, copy),
  ]
  let current = structuredClone(items)
  let changed = false
  for (const fill of fills) {
    const next = structuredClone(current)
    if (
      fill(next) &&
      safeParse(ItemsSchema, next).success &&
      fitsSourceBytes(shard, ITEMS, sectionOf(shard, next))
    ) {
      current = next
      changed = true
    }
  }
  return { items: current, changed }
}

/** The `combat/items` section this step would write, or `undefined` when there is nothing to write, the format would
 *  refuse it or the file would pass the source byte cap. */
function filledSection(
  shard: Readonly<MigratingShard>,
): JsonRecord | undefined {
  const items = itemsOf(shard) ?? emptyItems(shard)
  if (items === undefined) {
    return undefined
  }
  const result = filled(shard, items)
  return result.changed ? sectionOf(shard, result.items) : undefined
}

/** HA14: item rows gain the template data their old words meant. */
const itemTemplates: FormatMigration = {
  id: 'ha14-item-templates',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const section = filledSection(shard)
    const index: unknown = shard.index['sections']
    if (section === undefined || !Array.isArray(index)) {
      return
    }
    if (!shard.sections.has(ITEMS)) {
      index.push({
        name: ITEMS,
        path: `sections/${ITEMS}.json`,
        schema: SCHEMA,
        hash: '',
        bytes: NONE,
      })
    }
    shard.sections.set(ITEMS, section)
  },
  repairs: (shard: MigratingShard): boolean =>
    Array.isArray(shard.index['sections']) &&
    filledSection(shard) !== undefined,
}

/** A deprecated item word: where it is and whether a file carries it. */
interface ItemDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** Whether any item row's equipment ui satisfies `test`. */
function anyUi(
  shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  test: (ui: Readonly<JsonRecord>) => boolean,
): boolean {
  const section = shard.sections.get(ITEMS)
  const items = isRecord(section) ? section['items'] : undefined
  return (
    isRecord(items) &&
    rowsOf(items).some((row: Readonly<JsonRecord>): boolean => {
      const ui = equipmentUi(row)
      return ui !== undefined && test(ui)
    })
  )
}

/** The weapon documents in one-shard named files, each now a held class's document. */
const WEAPON_FILES = new Set([
  'weapons/bow-page.json',
  'weapons/rifle-page.json',
  'weapons/sabre.json',
  'weapons/spear.json',
  'weapons/jian-row.json',
  'held/slots.json',
  'models/held-cards.json',
  'client/ranged-page.json',
])

/** Whether the index names one of the one-shard weapon files. */
function namesWeaponFile(index: unknown): boolean {
  const files = isRecord(index) ? index['files'] : undefined
  return (
    Array.isArray(files) &&
    files.some(
      (file: unknown): boolean =>
        isRecord(file) &&
        typeof file['name'] === 'string' &&
        WEAPON_FILES.has(file['name']),
    )
  )
}

/** Whether a client or server plan lists a feature of `kind`. */
function plansKind(
  shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  kind: string,
): boolean {
  return ['client/plan', 'server/plan'].some((name: string): boolean => {
    const plan = shard.sections.get(name)
    const features = isRecord(plan) ? plan['features'] : undefined
    return (
      Array.isArray(features) &&
      features.some(
        (row: unknown): boolean => isRecord(row) && row['kind'] === kind,
      )
    )
  })
}

/** HA14: the words the item template replaces (deleted at HA14's delete step). */
const ITEM_DEPRECATIONS: readonly ItemDeprecation[] = [
  {
    id: 'items.ammo-magazine',
    path: 'combat/items equipment.ui.ammo.magazine (HOST-AUDIT HA14, G7)',
    since: CURRENT,
    replacement: 'equipment.ui.ammo.kind: draw, single or magazine',
    migration: 'ha14-item-templates',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean =>
      anyUi(
        shard,
        (ui: Readonly<JsonRecord>): boolean =>
          isRecord(ui['ammo']) && ui['ammo']['magazine'] !== undefined,
      ),
  },
  {
    id: 'items.touch-mode',
    path: 'combat/items equipment.ui.touch, a touch layout named for a weapon (HOST-AUDIT HA14, G7)',
    since: CURRENT,
    replacement:
      'equipment.ui.verbs: the item’s touch verbs, the primary first',
    migration: 'ha14-item-templates',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean =>
      anyUi(
        shard,
        (ui: Readonly<JsonRecord>): boolean => ui['touch'] !== undefined,
      ),
  },
  {
    id: 'items.owner-slot',
    path: 'combat/items loadout.runtime.owners slot, a fixed slot union (HOST-AUDIT HA14, G7)',
    since: CURRENT,
    replacement:
      'combat/items slots, the declared slot table, and each row’s equip',
    migration: 'ha14-item-templates',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const section = shard.sections.get(ITEMS)
      const items = isRecord(section) ? section['items'] : undefined
      const loadout = isRecord(items) ? items['loadout'] : undefined
      const runtime = isRecord(loadout) ? loadout['runtime'] : undefined
      return isRecord(runtime) && Array.isArray(runtime['owners'])
    },
  },
  {
    id: 'held.melee',
    path: 'the held/melee section (HOST-AUDIT HA14, G7)',
    since: CURRENT,
    replacement: 'combat/items swept',
    migration: 'ha14-item-templates',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => shard.sections.has(MELEE),
  },
  {
    id: 'held.one-shard-sections',
    path: 'the held/equipment, held/gear and held/loadout sections (HOST-AUDIT HA14, G7)',
    since: CURRENT,
    replacement:
      'item templates: slots and equip, an items/held/<class>/ document named by the row’s held, ammo.kind',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean =>
      ['held/equipment', 'held/gear', 'held/loadout'].some(
        (name: string): boolean => shard.sections.has(name),
      ),
  },
  {
    id: 'items.weapon-files',
    path: 'the weapons/*.json named weapon documents, held/slots.json, models/held-cards.json and client/ranged-page.json (HOST-AUDIT HA14, G7)',
    since: CURRENT,
    replacement:
      'an items/held/<class>/<id>.json document named by the item row’s held; combat/items slots and equip',
    migration: undefined,
    uses: (shard: Readonly<{ index: unknown }>): boolean =>
      namesWeaponFile(shard.index),
  },
  {
    id: 'held.ranged-page',
    path: 'the client/plan kind held.ranged-page, one shard\u2019s ranged page (HOST-AUDIT HA14, G7)',
    since: CURRENT,
    replacement:
      'an item template: an items/held/firearm/ or items/held/bow/ document named by the row\u2019s held',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => plansKind(shard, 'held.ranged-page'),
  },
  {
    id: 'held.ranged-feel',
    path: 'the client/plan (and its server/plan copy) kind held.ranged-feel, which carries no fields (HOST-AUDIT HA14, S68)',
    since: CURRENT,
    replacement:
      'nothing in the plan: the engine installs the ranged feel when a weapon row carries equipment.rangedFeel',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => plansKind(shard, 'held.ranged-feel'),
  },
]

export { ITEM_DEPRECATIONS, itemTemplates }
