// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA30 (G19): the cross-section half of the level row, and the cosmetics page kind it deprecates. When
 * `player/levels` is declared, a camp's level band and the attack budget's level bands stay at or below its top level.
 */
import { safeParse } from 'valibot'

import { PlayerLevelsSchema } from './player-levels.ts'

import type { Shardfile } from './shardSchema.ts'

const SECTION = 'player/levels'
const CURRENT = '0.1.0.6'
const ONE = 1

/** HA30: the level row's errors across the file. */
function shardPlayerLevelRules(
  shard: Readonly<Pick<Shardfile, 'creatures'>>,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const raw = sections?.get(SECTION)
  if (raw === undefined) {
    return []
  }
  const parsed = safeParse(PlayerLevelsSchema, raw)
  if (!parsed.success) {
    return [`${SECTION} parses`]
  }
  const { top } = parsed.output
  const camps = (shard.creatures.camps ?? []).flatMap(
    (camp: Readonly<{ id: string; level?: [number, number] }>): string[] =>
      camp.level !== undefined && camp.level[ONE] > top
        ? [`camp ${camp.id}: level band past the top level ${String(top)}`]
        : [],
  )
  const bands = (shard.creatures.population?.budget?.bands ?? []).some(
    (band: Readonly<{ below: number }>): boolean => band.below > top + ONE,
  )
  return [
    ...camps,
    ...(bands
      ? [`population budget: a level band past the top level ${String(top)}`]
      : []),
  ]
}

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A deprecated progression word: where it is and whether a file carries it. */
interface LevelDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
  readonly uses: (
    shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** HA30 (S30): the cosmetics page kind, which a finish on an item template replaces (deleted at HA30's D step). */
const PROGRESS_DEPRECATIONS: readonly LevelDeprecation[] = [
  {
    id: 'progress.cosmetics-kind',
    path: 'the client/plan kind held.cosmetics (HOST-AUDIT HA30, G19, S30)',
    since: CURRENT,
    replacement:
      'a finish on an item template (held/finishes), its icon an atlas cell',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const plan = shard.sections.get('client/plan')
      const features = isRecord(plan) ? plan['features'] : undefined
      return (
        Array.isArray(features) &&
        features.some(
          (row: unknown): boolean =>
            isRecord(row) && row['kind'] === 'held.cosmetics',
        )
      )
    },
  },
]

/** The icons of goods and bag cosmetics anywhere under `value` (Codex HA30 r1: only the two lists HA30 widened, so
 *  another field's icon, such as a course's, is not read as an atlas cell). */
function goodIcons(value: unknown): { icon: string }[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry: unknown): { icon: string }[] =>
      goodIcons(entry),
    )
  }
  if (typeof value !== 'object' || value === null) {
    return []
  }
  return Object.entries(value).flatMap(
    ([key, entry]: [string, unknown]): { icon: string }[] =>
      (key === 'goods' || key === 'cosmetics') && Array.isArray(entry)
        ? entry.flatMap((row: unknown): { icon: string }[] =>
            typeof row === 'object' &&
            row !== null &&
            'icon' in row &&
            typeof row.icon === 'string'
              ? [{ icon: row.icon }]
              : [],
          )
        : goodIcons(entry),
  )
}

export { goodIcons, PROGRESS_DEPRECATIONS, shardPlayerLevelRules }
