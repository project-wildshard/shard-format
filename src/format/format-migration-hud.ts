// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- a step edits the shard it is handed, in place; the steps and the words they replace read as one
/**
 * HOST-AUDIT HA28 (G25, J486): the HUD and UI as `ui/ui` rows.
 *
 * - `ha28-hud-rows` writes rows for what the level manifest said with fixed engine words: `hud.dayBadge` (the sun and
 *   moon on the map's rim) becomes a `readout` of the clock in the `mini` slot, and `bag.tabs` (the engine's fixed bag
 *   tabs) become `tab` rows in their order. It fills, never moves: the manifest keeps both until HA28's delete step
 *   (D), so an engine that still reads them draws what it did. It adds `ui/ui` (and its index row) when a file has
 *   none, and writes only rows the format admits.
 * - `ha28-action-names` (`bolt.cycle` to `ammo.next`, `hover` to `mode.toggle`) is deleted (HOST-AUDIT Wave 3): no kept
 *   original or engine pin names either old action, and the format admits only the generic names.
 *
 * It is a same-version repair at 0.1.0.6. A one-shard `quests/panels.json` is a named file the chain does not reach;
 * its panels become `panel` rows when its shard rebuilds.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { CatalogueIconSchema } from './items.ts'
import { ENGINE_GLYPHS, atlasCellOf } from './ui-icons.ts'
import { WidgetsSchema } from './ui-widgets.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const LEVEL = 'ui/level'
const UI = 'ui/ui'
const ITEMS = 'combat/items'
const SCHEMA = `wildshard:${UI}@1`
const NONE = 0
const DAY_ID = 'hud.day'
const TAB_PREFIX = 'tab.'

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

export { HUD_DEPRECATIONS, hudRowsStep }
