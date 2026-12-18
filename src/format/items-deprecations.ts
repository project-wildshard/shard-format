/** HOST-AUDIT HA14 (G7): the item words the item templates replace. Each is a deprecation: both validators warn on it and the corpus counts
 *  its kept users. The chain step that wrote the new shape went with the chain in 0.122.0. */

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const ITEMS = 'combat/items'
const MELEE = 'held/melee'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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

/** A deprecated item word: where it is and whether a file carries it. */
interface ItemDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: undefined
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
    migration: undefined,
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
    migration: undefined,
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
    migration: undefined,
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
    migration: undefined,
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

export { ITEM_DEPRECATIONS }
