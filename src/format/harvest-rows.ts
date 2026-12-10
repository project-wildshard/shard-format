import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  gtValue,
  integer,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  regex,
  strictObject,
  string,
} from 'valibot'

import type { GenericSchema } from 'valibot'

/** Ordered deterministic drops; an omitted selector matches every admitted variant. */
interface HarvestDrop {
  item: string
  count: number
  variants?: string[]
}

const MAX_ID_LENGTH = 128
const MAX_ITEMS = 64
const MIN_COUNT = 1
const EMPTY_TOTAL = 0
const identifier = pipe(
  string(),
  regex(/^[a-z][a-zA-Z0-9.:-]*$/u),
  maxLength(MAX_ID_LENGTH),
)
const variants = pipe(
  array(identifier),
  minLength(MIN_COUNT),
  maxLength(MAX_ITEMS),
  check<string[], 'unique harvest variants'>(
    (rows: readonly string[]): boolean => new Set(rows).size === rows.length,
    'unique harvest variants',
  ),
)
const drop = strictObject({
  item: identifier,
  count: pipe(number(), integer(), minValue(MIN_COUNT), maxValue(MAX_ITEMS)),
  variants: exactOptional(variants),
})

/** At most 64 item units across a species' entire declaration, even before selectors reduce it. */
const HarvestDropsSchema: GenericSchema<HarvestDrop[], HarvestDrop[]> = pipe(
  array(drop),
  maxLength(MAX_ITEMS),
  check<HarvestDrop[], 'harvest item budget'>(
    (rows: readonly Readonly<{ count: number }>[]): boolean =>
      rows.reduce(
        (total: number, row: Readonly<{ count: number }>): number =>
          total + row.count,
        EMPTY_TOTAL,
      ) <= MAX_ITEMS,
    'harvest item budget',
  ),
)

/**
 * HOST-AUDIT HA16: a timed harvest. The page holds the player `seconds` before it asks for the drops: the weapon stowed,
 * the page's held tool shown through it when `tool` is set (where the shard has one), one kneeling step as it starts.
 * The body stays after it when `keep` is set (for what comes for it, a view module's fade), else it fades as an
 * untimed harvest's does. The page lends its view programs the hold as the value source `harvest` (`active`,
 * `elapsed`, `seconds`, the body's `x`, `y`, `z`, `count`), so a module carries the rest (camera, cuts, sounds).
 * `step` names the surface the kneeling step sounds (a footstep surface); absent, the ground the player stands on.
 */
interface HarvestTime {
  seconds: number
  tool?: boolean
  keep?: boolean
  step?: StepSurface
}
/** The footstep surfaces a step can sound (the audio scene's own vocabulary). */
const STEP_SURFACES = [
  'rock',
  'planks',
  'metal',
  'grass',
  'gravel',
  'sand',
  'wetSand',
  'stone',
  'water',
  'litter',
  'mud',
  'wet',
] as const
type StepSurface = (typeof STEP_SURFACES)[number]
const MOST_HOLD_SECONDS = 60
const NO_SECONDS = 0
const HarvestTimeSchema: GenericSchema<HarvestTime, HarvestTime> = strictObject(
  {
    seconds: pipe(
      number(),
      finite(),
      gtValue(NO_SECONDS),
      maxValue(MOST_HOLD_SECONDS),
    ),
    tool: exactOptional(boolean()),
    keep: exactOptional(boolean()),
    step: exactOptional(picklist(STEP_SURFACES)),
  },
)

interface HarvestSpecies {
  readonly id: string
  readonly harvestTime?: Readonly<HarvestTime>
  readonly variants: readonly Readonly<{ id: string }>[]
  readonly spawnOnly?: readonly Readonly<{ id: string }>[]
  readonly harvest?: readonly Readonly<{
    item: string
    count: number
    variants?: readonly string[]
  }>[]
}

/** HOST-AUDIT HA16: a harvest time needs drops to give. */
function harvestTimeRules(row: Readonly<HarvestSpecies>): string[] {
  const timeless =
    row.harvestTime === undefined ||
    (row.harvest ?? []).some((): boolean => true)
  return timeless
    ? []
    : [`species ${row.id}: a harvest time needs harvest drops`]
}

/** Row admission checks variants; full shard admission additionally checks the pack catalogue. */
function harvestSpeciesRules(
  species: readonly HarvestSpecies[],
  items?: ReadonlySet<string>,
): string[] {
  const errors: string[] = species.flatMap(
    (row: Readonly<HarvestSpecies>): string[] => harvestTimeRules(row),
  )
  for (const row of species) {
    const known = new Set(
      [...row.variants, ...(row.spawnOnly ?? [])].map(
        (variant: Readonly<{ id: string }>): string => variant.id,
      ),
    )
    for (const entry of row.harvest ?? []) {
      if (items !== undefined && !items.has(entry.item)) {
        errors.push(`species ${row.id}: unknown harvest item ${entry.item}`)
      }
      for (const variant of entry.variants ?? []) {
        if (!known.has(variant)) {
          errors.push(`species ${row.id}: unknown harvest variant ${variant}`)
        }
      }
    }
  }
  return errors
}

export { HarvestDropsSchema, HarvestTimeSchema, harvestSpeciesRules }
export type { HarvestDrop, HarvestSpecies, HarvestTime }
