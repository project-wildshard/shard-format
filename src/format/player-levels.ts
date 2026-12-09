// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/consistent-type-definitions, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; rows are type aliases; a valibot schema nests its pipes
/**
 * HOST-AUDIT HA30 (G19, the replacement half): one level and XP row. `player/levels` says how far a player levels and
 * how much XP each level takes, the bands those levels fall in (their labels), the con colours a foe's level shows
 * against the player's, and what earns XP. The full progression design (perks, respec, tiers priced in days) is the
 * saga's; this row is what every room's levels, bands and con colours already need. Plain data and checks.
 *
 * The two fixed icon lists (a good's four, a cosmetic's two) take a declared atlas cell beside the old names
 * (`catalogueEconomy.ts`, `lootBag.ts`), and the cosmetics page kind is deprecated for a finish on an item template.
 */
import {
  array,
  check,
  exactOptional,
  finite,
  integer,
  literal,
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
  unknown,
} from 'valibot'

import { isJsonData } from './json.ts'

import type { GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const MIN_TOP = 2
const MAX_TOP = 100
const MAX_XP = 1_000_000_000
const MAX_BANDS = 16
const MAX_CON = 8
const MAX_DIFF = 100
const MAX_SOURCES = 16
const MAX_LABEL = 32
const MAX_ID = 128
const FIRST_VERSION = 1
const MAX_COLOUR = 16_777_215
const ID = /^[a-z][a-z0-9.:-]*$/u

const XP_SOURCES = [
  'kill',
  'quest',
  'find',
  'gather',
  'craft',
  'daily',
] as const
type XpSource = (typeof XP_SOURCES)[number]

/** A band of levels from `from` up to the next band's start, with its label. */
type LevelBand = { id: string; from: number; label: string; colour?: number }
/** A con colour: a foe at least `diff` levels above the player (negative: below) shows this colour and label. */
type ConColour = { diff: number; colour: number; label: string }
/** What earns XP, and how much (scaled by the foe's or quest's level when `scale` says so). */
type XpRule = { kind: XpSource; xp: number; scale?: 'level' }
type PlayerLevels = {
  version: typeof FIRST_VERSION
  top: number
  xp: number[]
  bands?: LevelBand[]
  con?: ConColour[]
  sources?: XpRule[]
}

function whole(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), integer(), minValue(least), maxValue(most))
}

function rising(values: number[]): boolean {
  return values.every(
    (value: number, at: number): boolean =>
      at === NONE || (values[at - ONE] ?? value) < value,
  )
}

const idSchema = pipe(string(), regex(ID), maxLength(MAX_ID))
const label = pipe(string(), minLength(ONE), maxLength(MAX_LABEL))
const colour = whole(NONE, MAX_COLOUR)

const BandSchema: GenericSchema<LevelBand, LevelBand> = strictObject({
  id: idSchema,
  from: whole(ONE, MAX_TOP),
  label,
  colour: exactOptional(colour),
})

const ConSchema: GenericSchema<ConColour, ConColour> = strictObject({
  diff: whole(-MAX_DIFF, MAX_DIFF),
  colour,
  label,
})

const SourceSchema: GenericSchema<XpRule, XpRule> = strictObject({
  kind: picklist(XP_SOURCES),
  xp: whole(NONE, MAX_XP),
  scale: exactOptional(literal('level')),
})

const PlayerLevelsShape: GenericSchema<PlayerLevels, PlayerLevels> = pipe(
  strictObject({
    version: literal(FIRST_VERSION),
    top: whole(MIN_TOP, MAX_TOP),
    // The XP to reach levels 2 to `top`, counted from level 1: one entry a level, rising
    xp: pipe(
      array(whole(ONE, MAX_XP)),
      minLength(ONE),
      maxLength(MAX_TOP - ONE),
      check(rising, 'XP rises level by level'),
    ),
    bands: exactOptional(
      pipe(
        array(BandSchema),
        minLength(ONE),
        maxLength(MAX_BANDS),
        check(
          (bands: LevelBand[]): boolean =>
            bands[NONE]?.from === ONE &&
            rising(bands.map((band: LevelBand): number => band.from)),
          'bands start at level 1 and rise',
        ),
        check(
          (bands: LevelBand[]): boolean =>
            new Set(bands.map((band: LevelBand): string => band.id)).size ===
            bands.length,
          'each band id once',
        ),
      ),
    ),
    con: exactOptional(
      pipe(
        array(ConSchema),
        minLength(ONE),
        maxLength(MAX_CON),
        check(
          (rows: ConColour[]): boolean =>
            rising(rows.map((row: ConColour): number => row.diff)),
          'con colours rise by level difference',
        ),
      ),
    ),
    sources: exactOptional(
      pipe(
        array(SourceSchema),
        minLength(ONE),
        maxLength(MAX_SOURCES),
        check(
          (rows: XpRule[]): boolean =>
            new Set(rows.map((row: XpRule): string => row.kind)).size ===
            rows.length,
          'each XP source once',
        ),
      ),
    ),
  }),
  check(
    (row: PlayerLevels): boolean => row.xp.length === row.top - ONE,
    'one XP entry for each level from 2 to top',
  ),
  check(
    (row: PlayerLevels): boolean =>
      (row.bands ?? []).every(
        (band: LevelBand): boolean => band.from <= row.top,
      ),
    'every band starts at or below the top level',
  ),
)

/** The `player/levels` section: plain JSON, then its shape. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the raw check reads before the shape, which types it
const PlayerLevelsSchema: GenericSchema<PlayerLevels, PlayerLevels> = pipe(
  unknown(),
  check((input: unknown): boolean => isJsonData(input), 'plain JSON'),
  PlayerLevelsShape as GenericSchema<unknown, PlayerLevels>,
) as GenericSchema<PlayerLevels, PlayerLevels>

/** The level a total of XP reaches. */
function levelAt(row: Readonly<PlayerLevels>, xp: number): number {
  return ONE + row.xp.filter((need: number): boolean => xp >= need).length
}

export { PlayerLevelsSchema, XP_SOURCES, levelAt }
export type { ConColour, LevelBand, PlayerLevels, XpRule, XpSource }
