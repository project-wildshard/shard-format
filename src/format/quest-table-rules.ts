// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA19 (G11): the cross-section half of the quest table (`quest-table.ts`). A world condition reads a
 * declared day clock (a guide's `night` excepted: it reads its player's page's sky), water body, weather channel, page layer and a level at or below the top; a happening stands on
 * declared tags and layers; a sense trigger names a declared species; a weather trigger names a plain weather row
 * and its own state, cell or strike.
 */
import { safeParse } from 'valibot'

import { volumeTagsOf } from './body-rules.ts'
import { PlaceTagsSchema, placePointRadii } from './place-tags.ts'
import { PlayerLevelsSchema } from './player-levels.ts'
import { channelsOf, idsOf, tagsOf } from './population-rules.ts'
import { questTableShardRules } from './quest-table.ts'
import { pageWord } from './scene-page-deprecations.ts'
import { readScenePages } from './scene-pages.ts'

import type { WeatherNames } from './quest-table.ts'
import type { SceneLayer } from './scene-pages.ts'
import type { Shardfile } from './shardSchema.ts'
import type { WaterDriver, WaterStates } from './water-motion.ts'

const NONE = 0

/** The `world/pages` layer ids, or undefined when this check holds no sections. */
function layersOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const layers = readScenePages(sections.get('world/pages'))?.layers ?? []
  return new Set(layers.map((layer: Readonly<SceneLayer>): string => layer.id))
}

/** `player/levels`' top level, when the file declares one that admits. */
function topOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): number | undefined {
  const parsed = safeParse(PlayerLevelsSchema, sections?.get('player/levels'))
  return parsed.success ? parsed.output.top : undefined
}

/** Codex HA19 r3: the tags placed `world/tags` points and volumes carry, or undefined when this check holds no
 *  sections. */
function placedTagsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  const places = parsed.success
    ? [...(parsed.output.points ?? []), ...(parsed.output.volumes ?? [])]
    : []
  return new Set(
    places.flatMap(
      (place: Readonly<{ tags: string[] }>): string[] => place.tags,
    ),
  )
}

/** What a `collect` goal may count: item rows, catalogue families and kept items. */
function collectablesOf(
  items: Readonly<Pick<Shardfile['items'], 'rows' | 'catalogue' | 'kept'>>,
): ReadonlySet<string> {
  return new Set([
    ...idsOf(items.rows),
    ...idsOf(items.catalogue ?? []),
    ...idsOf(items.kept ?? []),
  ])
}

type WeatherRow = Extract<
  Shardfile['rows']['weather'][number],
  { states: unknown }
>

/** Codex HA9 r2 and r3: the states each climate cell can turn to: its own as it appears, a hold's that forces it, and
 *  (for a cell gated on global `states`) the global state it goes on, one outside its gate (engine climate.ts). A hold
 *  another always outranks still counts: priority among holds is the engine's to resolve. */
function cellStatesOf(
  row: Readonly<WeatherRow>,
): ReadonlyMap<string, ReadonlySet<string>> {
  const holds = row.climate?.holds ?? []
  const all = row.states.map(
    (state: Readonly<{ id: string }>): string => state.id,
  )
  return new Map(
    (row.climate?.cells ?? []).map(
      (
        cell: Readonly<{ id: string; state: string; states?: string[] }>,
      ): [string, ReadonlySet<string>] => [
        cell.id,
        new Set([
          cell.state,
          ...holds.flatMap(
            (hold: Readonly<{ cell?: string; state?: string }>): string[] =>
              hold.cell === cell.id && hold.state !== undefined
                ? [hold.state]
                : [],
          ),
          ...all.filter(
            (state: string): boolean =>
              cell.states !== undefined && !cell.states.includes(state),
          ),
        ]),
      ],
    ),
  )
}

/** HA9: the climate row's states, cells and strikes, by row id. Only a row with a climate raises the weather events
 *  (Codex HA9 r1), so a trigger on a plain row without one could never fire. */
function weatherNamesOf(
  rows: Readonly<Shardfile['rows']['weather']>,
): ReadonlyMap<string, WeatherNames> {
  const names = new Map<string, WeatherNames>()
  for (const row of rows) {
    if ('states' in row && row.climate !== undefined) {
      names.set(row.id, {
        states: idsOf(row.states),
        cells: cellStatesOf(row),
        strikes: idsOf(row.climate.strikes ?? []),
      })
    }
  }
  return names
}

/** HA19: the happening a raw `sim/scripts` row binds, if it binds one. Read raw: the rows' own schema runs in their
 *  check. */
function happeningOf(row: unknown): string | undefined {
  const binding: unknown =
    typeof row === 'object' && row !== null
      ? Reflect.get(row, 'binding')
      : undefined
  const happening: unknown =
    typeof binding === 'object' && binding !== null
      ? Reflect.get(binding, 'happening')
      : undefined
  return typeof happening === 'string' ? happening : undefined
}

/** HA19: a decision row bound to a happening names one `quests/quests` declares. */
function happeningBindingErrors(
  shard: Readonly<Shardfile>,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const rows: unknown = sections?.get('sim/scripts')
  const declared = idsOf(shard.quests.happenings ?? [])
  return Array.isArray(rows) &&
    rows.some((row: unknown): boolean => {
      const happening = happeningOf(row)
      return happening !== undefined && !declared.has(happening)
    })
    ? [
        'a decision row bound to a happening names a declared quests/quests happening',
      ]
    : []
}

/** HOST-AUDIT HA16: the flags a water state stands on, on every body's driver and every stream's driven levels. */
function waterStateFlags(shard: Readonly<Shardfile>): string[] {
  const drivers = shard.water.flatMap(
    (body: Readonly<Shardfile['water'][number]>): readonly WaterDriver[] => {
      if (body.kind === 'stream') {
        return Object.values(body.drivers ?? {})
      }
      return body.driver === undefined ? [] : [body.driver]
    },
  )
  return drivers.flatMap((driver: Readonly<WaterDriver>): string[] =>
    driver.kind === 'states'
      ? driver.states.flatMap(
          (state: Readonly<WaterStates['states'][number]>): string[] => [
            ...(state.when?.all ?? []),
            ...(state.when?.any ?? []),
            ...(state.when?.none ?? []),
          ],
        )
      : [],
  )
}

/** HA16: a water state stands on declared quest flags. */
function waterFlagErrors(shard: Readonly<Shardfile>): string[] {
  const declared = new Set(shard.quests.flags)
  return [...new Set(waterStateFlags(shard))]
    .filter((flag: string): boolean => !declared.has(flag))
    .map(
      (flag: string): string =>
        `water state flag ${flag} is not a declared quest flag`,
    )
}

/** HA19's rules over a whole file. */
function shardQuestTableRules(
  shard: Readonly<Shardfile>,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  return [
    ...happeningBindingErrors(shard, sections),
    ...waterFlagErrors(shard),
    ...questTableShardRules(shard.quests, {
      channels: channelsOf(shard.rows.weather),
      days: shard.rows.days.length > NONE,
      water: shard.water.length > NONE,
      layers: layersOf(sections),
      top: topOf(sections),
      tags: tagsOf(sections),
      volumeTags: volumeTagsOf(sections),
      placedTags: placedTagsOf(sections),
      points: placePointRadii(sections?.get('world/tags'), sections),
      species: idsOf(shard.rows.species),
      items: collectablesOf(shard.items),
      interactions: idsOf(shard.targets.interactions),
      movers: idsOf(shard.movers),
      weather: weatherNamesOf(shard.rows.weather),
      compendiums: idsOf(shard.rows.compendiums),
    }),
  ]
}

const QUEST_TABLE =
  'quests/quests rows (steps with world conditions and fails, sense triggers, happenings, boards, chapters, collections); the quest logic in the zone’s WASM on a quest-bound decision row'

/** HA19: the one-zone quest words the table replaces, deprecated with no migration: their data lives in named files
 *  and plan kinds the chain cannot read, so the zone writes its table when it rebuilds (Z) and the D step deletes them. */
const QUEST_DEPRECATIONS: readonly ReturnType<typeof pageWord>[] = [
  pageWord('quests.zone-kinds', {
    kinds: [
      'quest.spawns',
      'quest.chapter-view',
      'quest.continuation',
      'quest.reference',
      'quest.world',
      'quest.composition',
      'bag.finds',
    ],
    files: [],
    sections: ['server/quest'],
    row: 'HA19, G11',
    replacement: QUEST_TABLE,
  }),
  pageWord('quests.zone-files', {
    kinds: [],
    files: [
      'quests/runtime.json',
      'quests/forest-story.json',
      'quests/native-spots.json',
      'quests/native-story.json',
      'quests/contracts.json',
      'quests/chapter-director.json',
      'quests/chapters.json',
      'quests/content.json',
      'quests/carried.json',
      'quests/finds.json',
      'quests/steps.json',
      'quests/discovery.json',
      'quests/hints.json',
      'quests/interaction-source.json',
      'quests/page-composition.json',
      'quests/story.json',
      'quests/services.json',
      'quests/stall.json',
      'quests/trader.json',
      'quests/mill-door.json',
      'quests/lanterns.json',
      'quests/panels.json',
    ],
    row: 'HA19, G11',
    replacement: QUEST_TABLE,
  }),
]

export {
  QUEST_DEPRECATIONS,
  collectablesOf,
  happeningBindingErrors,
  shardQuestTableRules,
  waterFlagErrors,
  weatherNamesOf,
}
