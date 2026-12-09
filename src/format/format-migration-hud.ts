// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- a step edits the shard it is handed, in place; the steps and the words they replace read as one
/**
 * HOST-AUDIT HA28 (G25, J486): the HUD and UI as `ui/ui` rows. Two steps:
 *
 * - `ha28-hud-rows` writes rows for what the level manifest said with fixed engine words: `hud.dayBadge` (the sun and
 *   moon on the map's rim) becomes a `readout` of the clock in the `mini` slot, and `bag.tabs` (the engine's fixed bag
 *   tabs) become `tab` rows in their order. It fills, never moves: the manifest keeps both until HA28's delete step
 *   (D), so an engine that still reads them draws what it did. It adds `ui/ui` (and its index row) when a file has
 *   none, and writes only rows the format admits.
 * - `ha28-action-names` renames the two core input actions named for one weapon and one mode: `bolt.cycle` becomes
 *   `ammo.next` and `hover` becomes `mode.toggle`, wherever an input declaration, an item context or an item's touch
 *   verbs name them. A rename moves (one action has one id); the engine binds both names until the delete step.
 *
 * Both are same-version repairs at 0.1.0.6. A one-shard `quests/panels.json` is a named file the chain does not reach;
 * its panels become `panel` rows when its shard rebuilds.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { CatalogueIconSchema, ItemsSchema } from './items.ts'
import { PlumbingSchema } from './plumbing.ts'
import { ENGINE_GLYPHS, atlasCellOf } from './ui-icons.ts'
import { WidgetsSchema } from './ui-widgets.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const LEVEL = 'ui/level'
const UI = 'ui/ui'
const ITEMS = 'combat/items'
const PLUMBING = 'sim/plumbing'
const SCHEMA = `wildshard:${UI}@1`
const NONE = 0
const ONE = 1
const DAY_ID = 'hud.day'
const TAB_PREFIX = 'tab.'
/** The core actions HA28 renames, old to new (S82). */
const RENAMED: ReadonlyMap<string, string> = new Map([
  ['bolt.cycle', 'ammo.next'],
  ['hover', 'mode.toggle'],
])

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The level manifest, if the file has one. */
function manifestOf(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(LEVEL)
  const { manifest } = isRecord(section) ? section : { manifest: undefined }
  return isRecord(manifest) ? manifest : undefined
}

/** The `ui/ui` rows a file has (none when it has no section). */
function uiRowsOf(
  shard: Readonly<MigratingShard>,
  field: 'ui' | 'widgets',
): unknown[] {
  const section = shard.sections.get(UI)
  const rows = isRecord(section) ? section[field] : undefined
  return Array.isArray(rows) ? rows : []
}

/** The day readout `hud.dayBadge: true` meant. */
function dayRows(manifest: Readonly<JsonRecord>): JsonRecord[] {
  const { hud } = manifest
  return isRecord(hud) && hud['dayBadge'] === true
    ? [
        {
          kind: 'readout',
          id: DAY_ID,
          slot: 'mini',
          value: { read: 'clock.phase' },
          format: 'clock',
        },
      ]
    : []
}

/** The legacy tab ids the engine took for its panels. */
const TAB_ALIASES: ReadonlyMap<string, string> = new Map([
  ['inventory', 'pack'],
  ['achievements', 'feats'],
])
type LegacyTab = readonly [string, number, boolean]
/** The engine's bag tabs in its order: the map and gear always, the rest only when `bag.tabs` names them. */
/** The engine spaced its bag tabs' orders by ten. */
const TAB_STEP = 10
const THIRD = 3
const FOURTH = 4
const LEGACY_TABS: readonly LegacyTab[] = [
  ['map', NONE, false],
  ['gear', TAB_STEP, false],
  ['finds', TAB_STEP + TAB_STEP, true],
  ['pack', TAB_STEP * THIRD, true],
  ['feats', TAB_STEP * FOURTH, true],
]

/** What a file's `ui/ui` already holds: its row ids and the panels its tabs open. */
interface UiHas {
  readonly ids: ReadonlySet<unknown>
  readonly tabbed: ReadonlySet<unknown>
}

/** Whether the old pack had room: the engine showed it only with slots. */
function packHasSlots(bag: unknown): boolean {
  const pack = isRecord(bag) ? bag['pack'] : undefined
  const slots = isRecord(pack) ? pack['slots'] : undefined
  return typeof slots === 'number' && slots > NONE
}

/** The tab rows `bag.tabs` meant: a filter on the engine's own tabs, which keep their order (the pack only with
 *  slots; a panel already tabbed or an id already taken is left out). */
function tabRows(manifest: Readonly<JsonRecord>, has: UiHas): JsonRecord[] {
  const { bag } = manifest
  const { tabs } = isRecord(bag) ? bag : { tabs: undefined }
  if (!Array.isArray(tabs)) {
    return []
  }
  const named = new Set(
    tabs.flatMap((name: unknown): string[] =>
      typeof name === 'string' ? [TAB_ALIASES.get(name) ?? name] : [],
    ),
  )
  if (!packHasSlots(bag)) {
    named.delete('pack')
  }
  return LEGACY_TABS.filter(
    ([panel, , optional]: LegacyTab): boolean => !optional || named.has(panel),
  )
    .map(([panel, order]: LegacyTab): JsonRecord => ({
      kind: 'tab',
      id: `${TAB_PREFIX}${panel}`,
      panel,
      order,
    }))
    .filter(
      (row: JsonRecord): boolean =>
        !has.ids.has(row['id']) && !has.tabbed.has(row['panel']),
    )
}

/** The ids of a file's `ui/ui` rows and the panels its tabs open. */
function uiHas(rows: readonly unknown[]): UiHas {
  const records = rows.filter((row: unknown): row is JsonRecord =>
    isRecord(row),
  )
  return {
    ids: new Set(records.map((row: JsonRecord): unknown => row['id'])),
    tabbed: new Set(
      records.flatMap((row: JsonRecord): unknown[] =>
        row['kind'] === 'tab' ? [row['panel']] : [],
      ),
    ),
  }
}

/** A copy of `rows` with `added` after them. */
function appended(
  rows: readonly unknown[],
  added: readonly JsonRecord[],
): unknown[] {
  return [...structuredClone(rows), ...added]
}

/** The `ui/ui` widgets this step would write, or `undefined` when there is nothing to add or the format would refuse
 *  it: the day readout and the tabs together, else whichever fits alone. */
function hudRows(shard: Readonly<MigratingShard>): unknown[] | undefined {
  const manifest = manifestOf(shard)
  const rows = uiRowsOf(shard, 'widgets')
  const has = uiHas([...uiRowsOf(shard, 'ui'), ...rows])
  const day =
    manifest === undefined || has.ids.has(DAY_ID) ? [] : dayRows(manifest)
  const tabs = manifest === undefined ? [] : tabRows(manifest, has)
  const old = shard.sections.get(UI)
  if (old !== undefined && !isRecord(old)) {
    return undefined
  }
  return [[...day, ...tabs], day, tabs]
    .filter((added: JsonRecord[]): boolean => added.length > NONE)
    .map((added: JsonRecord[]): unknown[] => appended(rows, added))
    .find(
      (next: unknown[]): boolean =>
        safeParse(WidgetsSchema, next).success &&
        fitsSourceBytes(shard, UI, {
          ...(isRecord(old) ? old : {}),
          widgets: next,
        }),
    )
}

/** HA28: the manifest's day badge and bag tabs become `ui/ui` rows. */
const hudRowsStep: FormatMigration = {
  id: 'ha28-hud-rows',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    const rows = hudRows(shard)
    const index: unknown = shard.index['sections']
    if (rows === undefined || !Array.isArray(index)) {
      return
    }
    const section = shard.sections.get(UI)
    if (isRecord(section)) {
      section['widgets'] = rows
      return
    }
    shard.sections.set(UI, { widgets: rows })
    index.push({
      name: UI,
      path: `sections/${UI}.json`,
      schema: SCHEMA,
      hash: '',
      bytes: NONE,
    })
  },
  repairs: (shard: MigratingShard): boolean =>
    Array.isArray(shard.index['sections']) && hudRows(shard) !== undefined,
}

/** `action` under `names`' new name, or as it was. */
function renamed(action: unknown, names: ReadonlyMap<string, string>): unknown {
  return typeof action === 'string' ? (names.get(action) ?? action) : action
}

/** A copy of `value` with every input action renamed where an action goes: an `action` field, the entries of an
 *  `actions` or `blocks` list, and the `id` of an `actions` list's rows. Nothing else changes. */
function renameActions(
  value: unknown,
  names: ReadonlyMap<string, string>,
  key = '',
): unknown {
  if (Array.isArray(value)) {
    const listed = key === 'actions' || key === 'blocks'
    return value.map((entry: unknown): unknown =>
      listed && !isRecord(entry)
        ? renamed(entry, names)
        : renameActions(entry, names, listed ? 'listed' : ''),
    )
  }
  if (!isRecord(value)) {
    return value
  }
  return Object.fromEntries(
    Object.entries(value).map(
      ([field, entry]: [string, unknown]): [string, unknown] => {
        const named = field === 'action' || (key === 'listed' && field === 'id')
        return [
          field,
          named ? renamed(entry, names) : renameActions(entry, names, field),
        ]
      },
    ),
  )
}

/** The parts of `combat/items` that say a hunter's eye: each context's extra and each equipment. */
function itemActionParts(items: JsonRecord): JsonRecord[] {
  const { contexts, rows } = items
  const extras = (Array.isArray(contexts) ? contexts : []).flatMap(
    (ctx: unknown): JsonRecord[] =>
      isRecord(ctx) && isRecord(ctx['extra']) ? [ctx] : [],
  )
  const equipment = (Array.isArray(rows) ? rows : []).flatMap(
    (row: unknown): JsonRecord[] => {
      const held = isRecord(row) ? row['equipment'] : undefined
      return isRecord(held) && isRecord(held['ui']) ? [held] : []
    },
  )
  return [...extras, ...equipment]
}

/** A copy of `section` with the actions under `field` renamed; `undefined` when nothing changes. */
function renamedField(
  section: unknown,
  field: string,
  names: ReadonlyMap<string, string>,
): JsonRecord | undefined {
  if (!isRecord(section) || section[field] === undefined) {
    return undefined
  }
  const value = renameActions(section[field], names, field)
  return JSON.stringify(value) === JSON.stringify(section[field])
    ? undefined
    : { ...section, [field]: value }
}

/** A section that names input actions: how to rename them in a copy and whether the format admits the copy. */
interface Renamer {
  readonly name: string
  readonly rename: (
    section: unknown,
    names: ReadonlyMap<string, string>,
  ) => JsonRecord | undefined
  readonly admits: (section: Readonly<JsonRecord>) => boolean
}
/** Items (a tool's action, a context's actions, an equipment's verbs), input declarations and a mode's verbs. */
const RENAMERS: readonly Renamer[] = [
  {
    name: ITEMS,
    rename: (
      section: unknown,
      names: ReadonlyMap<string, string>,
    ): JsonRecord | undefined => renamedField(section, 'items', names),
    admits: (section: Readonly<JsonRecord>): boolean =>
      safeParse(ItemsSchema, section['items']).success,
  },
  {
    name: PLUMBING,
    rename: (
      section: unknown,
      names: ReadonlyMap<string, string>,
    ): JsonRecord | undefined => {
      const plumbing = isRecord(section)
        ? renamedField(section['plumbing'], 'input', names)
        : undefined
      return plumbing === undefined || !isRecord(section)
        ? undefined
        : { ...section, plumbing }
    },
    admits: (section: Readonly<JsonRecord>): boolean =>
      safeParse(PlumbingSchema, section['plumbing']).success,
  },
  {
    name: UI,
    rename: (
      section: unknown,
      names: ReadonlyMap<string, string>,
    ): JsonRecord | undefined => {
      const widgets = isRecord(section) ? section['widgets'] : undefined
      if (!isRecord(section) || !Array.isArray(widgets)) {
        return undefined
      }
      // Only a mode's verbs name actions; a panel's text may say an action's name as words
      const next = widgets.map((row: unknown): unknown =>
        isRecord(row) && row['kind'] === 'verbs'
          ? (renamedField(row, 'verbs', names) ?? row)
          : row,
      )
      return JSON.stringify(next) === JSON.stringify(widgets)
        ? undefined
        : { ...section, widgets: next }
    },
    admits: (section: Readonly<JsonRecord>): boolean =>
      safeParse(WidgetsSchema, section['widgets']).success,
  },
]

/** The sections one rename changes; `undefined` when any of them would be refused or burst the byte cap: all or none,
 *  so a tool and its input declaration keep one name. */
function renameOnce(
  shard: Readonly<{
    index: Readonly<Record<string, unknown>>
    sections: ReadonlyMap<string, unknown>
  }>,
  names: ReadonlyMap<string, string>,
): [string, JsonRecord][] | undefined {
  const changed = RENAMERS.flatMap(
    (renamer: Renamer): [string, JsonRecord, Renamer][] => {
      const next = renamer.rename(shard.sections.get(renamer.name), names)
      return next === undefined ? [] : [[renamer.name, next, renamer]]
    },
  )
  const lands = changed.every(
    ([name, next, renamer]: [string, JsonRecord, Renamer]): boolean =>
      renamer.admits(next) && fitsSourceBytes(shard, name, next),
  )
  return lands
    ? changed.map(
        ([name, next]: [string, JsonRecord, Renamer]): [string, JsonRecord] => [
          name,
          next,
        ],
      )
    : undefined
}

/** Joining the chain: every renamed section together still fits the byte cap (checked once, with all of them). */
function allFit(
  shard: Readonly<MigratingShard>,
  sections: ReadonlyMap<string, unknown>,
  written: ReadonlyMap<string, JsonRecord>,
): boolean {
  const last: [string, JsonRecord] | undefined = [...written].at(-ONE)
  if (last === undefined) {
    return true
  }
  const [name, section] = last
  return fitsSourceBytes({ index: shard.index, sections }, name, section)
}

/** The renamed sections this step writes: one old name at a time, in order (a collision holds back only its own
 *  name). */
function renamedSections(
  shard: Readonly<MigratingShard>,
): Map<string, JsonRecord> {
  const sections = new Map(shard.sections)
  const written = new Map<string, JsonRecord>()
  for (const pair of RENAMED) {
    for (const [name, section] of renameOnce(
      { index: shard.index, sections },
      new Map([pair]),
    ) ?? []) {
      sections.set(name, section)
      written.set(name, section)
    }
  }
  return allFit(shard, sections, written)
    ? written
    : new Map<string, JsonRecord>()
}

/** HA28: the two core actions named for a weapon and a mode take their generic names. In the chain since engine main
 *  binds both names (engine 77922cb38), so a renamed file still binds. */
const actionNames: FormatMigration = {
  id: 'ha28-action-names',
  to: CURRENT,
  touches: 'data',
  affects: [],
  apply: (shard: MigratingShard): void => {
    for (const [name, section] of renamedSections(shard)) {
      shard.sections.set(name, section)
    }
  },
  repairs: (shard: MigratingShard): boolean =>
    renamedSections(shard).size > NONE,
}

/** A deprecated HUD word: where it is and whether a file carries it. */
interface HudDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** Whether the level manifest's `key` object carries `field`. */
function manifestHas(
  shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  key: string,
  field: string,
): boolean {
  const section = shard.sections.get(LEVEL)
  const manifest = isRecord(section) ? section['manifest'] : undefined
  const part = isRecord(manifest) ? manifest[key] : undefined
  return isRecord(part) && part[field] !== undefined
}

/** Whether an item, an input declaration or a mode's verbs still names `action` where an action goes. */
function namesAction(
  shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  action: string,
): boolean {
  const probe = new Map([[action, `${action}.renamed`]])
  return RENAMERS.some(
    (renamer: Renamer): boolean =>
      renamer.rename(shard.sections.get(renamer.name), probe) !== undefined,
  )
}

/** Whether the index names `quests/panels.json`. */
function namesQuestPanels(index: unknown): boolean {
  const files = isRecord(index) ? index['files'] : undefined
  return (
    Array.isArray(files) &&
    files.some(
      (file: unknown): boolean =>
        isRecord(file) && file['name'] === 'quests/panels.json',
    )
  )
}

/** Whether any equipment's ui says `huntersEye`. */
function saysHuntersEye(
  shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
): boolean {
  const section = shard.sections.get(ITEMS)
  const items = isRecord(section) ? section['items'] : undefined
  return (
    isRecord(items) &&
    itemActionParts(items).some(
      (part: JsonRecord): boolean =>
        isRecord(part['ui']) && part['ui']['huntersEye'] !== undefined,
    )
  )
}

/** Whether an `icon` under `value` names the fixed item icon list beyond the engine's glyphs. */
function fixedIconUnder(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((entry: unknown): boolean => fixedIconUnder(entry))
  }
  if (!isRecord(value)) {
    return false
  }
  return Object.entries(value).some(
    ([key, entry]: [string, unknown]): boolean =>
      key === 'icon' && typeof entry === 'string'
        ? safeParse(CatalogueIconSchema, entry).success &&
          atlasCellOf(entry) === undefined &&
          !ENGINE_GLYPHS.some((glyph: string): boolean => glyph === entry)
        : fixedIconUnder(entry),
  )
}

/** Whether an item, a find or a quest names an icon from the fixed list. */
function namesFixedIcon(
  shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
): boolean {
  return [...shard.sections].some(
    ([name, section]: [string, unknown]): boolean =>
      (name === ITEMS || name.startsWith('quests/')) && fixedIconUnder(section),
  )
}

/** HA28: the words the HUD rows replace (deleted at HA28's delete step). */
const HUD_DEPRECATIONS: readonly HudDeprecation[] = [
  {
    id: 'hud.day-badge',
    path: 'ui/level manifest hud.dayBadge (HOST-AUDIT HA28, G25)',
    since: CURRENT,
    replacement:
      'a ui/ui readout of clock.phase in the mini slot, format clock',
    migration: 'ha28-hud-rows',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => manifestHas(shard, 'hud', 'dayBadge'),
  },
  {
    id: 'bag.tabs',
    path: 'ui/level manifest bag.tabs, the engine’s fixed bag tabs (HOST-AUDIT HA28, G25)',
    since: CURRENT,
    replacement:
      'ui/ui tab rows: an engine panel or a declared panel each, in order',
    migration: 'ha28-hud-rows',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => manifestHas(shard, 'bag', 'tabs'),
  },
  {
    id: 'input.bolt-cycle',
    path: 'the core input action bolt.cycle (HOST-AUDIT HA28, S82)',
    since: CURRENT,
    replacement:
      'ammo.next (engine binds both names; the ha28-action-names repair renames it)',
    migration: 'ha28-action-names',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => namesAction(shard, 'bolt.cycle'),
  },
  {
    id: 'input.hover',
    path: 'the core input action hover (HOST-AUDIT HA28, S82)',
    since: CURRENT,
    replacement:
      'mode.toggle (engine binds both names; the ha28-action-names repair renames it)',
    migration: 'ha28-action-names',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => namesAction(shard, 'hover'),
  },
  {
    id: 'ui.quest-panels',
    path: 'the quests/panels.json named file (HOST-AUDIT HA28, S83)',
    since: CURRENT,
    replacement:
      'ui/ui panel rows, the same panel template language under a generic name',
    migration: undefined,
    uses: (shard: Readonly<{ index: unknown }>): boolean =>
      namesQuestPanels(shard.index),
  },
  {
    id: 'items.hunters-eye',
    path: 'combat/items equipment.ui.huntersEye, one shard’s settings option (HOST-AUDIT HA28, S80)',
    since: CURRENT,
    replacement:
      'a ui/ui setting row whose options are rows and which writes a declared state field',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => saysHuntersEye(shard),
  },
  {
    id: 'items.icon-names',
    path: 'the fixed item icon list beyond the engine glyphs, one zone\u2019s nouns among them (HOST-AUDIT HA28, S81)',
    since: CURRENT,
    replacement: 'a cell of a ui/ui icons atlas, named <atlas>:<cell>',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => namesFixedIcon(shard),
  },
]

export { HUD_DEPRECATIONS, actionNames, hudRowsStep }
