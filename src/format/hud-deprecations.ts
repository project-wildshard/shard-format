// oxlint-disable typescript/prefer-readonly-parameter-types -- a deprecation reads the shard it is handed
/** HOST-AUDIT HA28: the HUD words the `hud` rows replace. Each is a deprecation: both validators warn on it and the corpus counts
 *  its kept users. The chain step that wrote the new shape went with the chain in 0.122.0. */
import { safeParse } from 'valibot'

import { CatalogueIconSchema } from './items.ts'
import { ENGINE_GLYPHS, atlasCellOf } from './ui-icons.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const LEVEL = 'ui/level'
const ITEMS = 'combat/items'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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
  readonly migration: undefined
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
    migration: undefined,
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
    migration: undefined,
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

export { HUD_DEPRECATIONS }
