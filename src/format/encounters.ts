import * as v from 'valibot'

import {
  ARENA_PLACE_ENTRIES,
  ENCOUNTER_FIGHT_ENTRIES,
  PHASE_FIGHT_ENTRIES,
  encounterArenaHolds,
  encounterFightHolds,
} from './boss-arena.ts'
import { BRAIN_FIGHT_ENTRIES } from './encounter-brain.ts'
import {
  EncounterStandSchema,
  encounterStandsApart,
} from './encounter-stand.ts'

import type { ArenaPlace, EncounterFight, PhaseFight } from './boss-arena.ts'
import type { BrainFight } from './encounter-brain.ts'
import type { EncounterStand } from './encounter-stand.ts'

const id = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9.:-]*$/u), v.maxLength(128))
const label = v.pipe(v.string(), v.minLength(1), v.maxLength(128))
const finite = v.pipe(v.number(), v.finite())
const coord = v.pipe(finite, v.minValue(-250), v.maxValue(250))
const point = v.tuple([coord, coord, coord])
/** Where a fight puts a fallen player back; optional since 0.110 (HOST-AUDIT HA29). */
const positive = v.pipe(finite, v.minValue(0.001), v.maxValue(500))
const duration = v.pipe(finite, v.minValue(0), v.maxValue(60))
// ONE-FORMAT CC59: a phase's `adds` are spawn rows that wait out of the world until the fight reaches that phase.
const MAX_ADDS = 8
const adds = v.exactOptional(
  v.pipe(v.array(id), v.nonEmpty(), v.maxLength(MAX_ADDS)),
)
const phase = v.strictObject({
  at: v.pipe(finite, v.minValue(0.001), v.maxValue(1)),
  name: label,
  caption: label,
  speed: v.pipe(finite, v.minValue(0), v.maxValue(15)),
  stopDistance: v.pipe(finite, v.minValue(0), v.maxValue(50)),
  turnRate: v.pipe(finite, v.minValue(0), v.maxValue(30)),
  adds,
  ...PHASE_FIGHT_ENTRIES,
})
/**
 * ONE-FORMAT OF34a (J420 (1), Jake 2026-11-18): every boss is three parts. `boss` is the one fight: it `start`s `placed`
 * (its body stands in the world from load, as before), `spawned` (no body until a player enters the arena) or `resident`
 * (its body lives in the world and the fight starts at the first blow, wherever it is), and `capExempt` keeps it out of
 * the cell's fight cap. The arena's leash is its `reset` (boss-arena.ts): `left` resets the fight when every contender has
 * left it, `drawn` when the boss is drawn out past its radius; HOST-AUDIT Wave 3 deleted the old `bounds` (`room`,
 * `open`). Tells are any ability's (CC11b), not a boss field. A row without these fields reads as before: placed,
 * capped, no leash.
 */
const BOSS_STARTS = ['placed', 'spawned', 'resident'] as const
const start = v.exactOptional(v.picklist(BOSS_STARTS, 'Unknown boss start'))
// HOST-AUDIT HA18 (G10): an arena's kind, its leash (`reset`) and its kind's own field (boss-arena.ts)
const arena = v.strictObject({
  at: point,
  radius: positive,
  ...ARENA_PLACE_ENTRIES,
})
const capExempt = v.exactOptional(v.literal(true))
// HOST-AUDIT HA18 (0.114): where its reward stands, when the fight's host places none of its own (an open arena)
const reward = v.exactOptional(v.strictObject({ at: point }))
/** Only a boss starts, and only a boss skips the fight cap. */
function bossOnly(
  row: Readonly<{
    kind: 'elite' | 'boss'
    start?: (typeof BOSS_STARTS)[number]
    capExempt?: true
  }>,
): boolean {
  return (
    row.kind === 'boss' ||
    (row.start === undefined && row.capExempt === undefined)
  )
}
/** HA18 (Codex r1): a won flag has one writer, so no other fight's body standing again clears it. */
function wonFlagsApart(
  rows: readonly Readonly<{ flags?: Readonly<{ won?: string }> }>[],
): boolean {
  const won = rows.flatMap(
    (row: Readonly<{ flags?: Readonly<{ won?: string }> }>): string[] =>
      row.flags?.won === undefined ? [] : [row.flags.won],
  )
  return new Set(won).size === won.length
}
/** HOST-AUDIT HA18 follow-up: a resident fight begins at the first blow, a scripted one when its decision row says. */
function scriptedHolds(
  row: Readonly<{ scripted?: true; start?: (typeof BOSS_STARTS)[number] }>,
): boolean {
  return row.scripted !== true || row.start !== 'resident'
}
const encounter = v.pipe(
  v.strictObject({
    id,
    entity: id,
    kind: v.picklist(['elite', 'boss']),
    panel: v.nullable(id),
    name: label,
    title: label,
    retry: label,
    start,
    capExempt,
    arena,
    intro: duration,
    introShort: duration,
    reward,
    phases: v.pipe(v.array(phase), v.minLength(1), v.maxLength(16)),
    ...ENCOUNTER_FIGHT_ENTRIES,
    // HOST-AUDIT HA18 (0.113): an in-step brain and a deformable floor (encounter-brain.ts)
    ...BRAIN_FIGHT_ENTRIES,
    // HOST-AUDIT HA18 (lane enc-home, 0.120): how the engine stands the fight, the old fight host row's fields
    stand: v.exactOptional(EncounterStandSchema),
  }),
  v.check((e): boolean => {
    let last = Number.POSITIVE_INFINITY
    for (const step of e.phases) {
      if (!(step.at < last)) {
        return false
      }
      last = step.at
    }
    return e.phases[0]?.at === 1
  }, 'descending phase thresholds starting at 1'),
  v.check<ShardEncounters[number], string>(
    bossOnly,
    'Only a boss has a start or capExempt',
  ),
  v.check<ShardEncounters[number], string>(
    scriptedHolds,
    'a scripted fight is not resident',
  ),
  v.check<ShardEncounters[number], string>(
    encounterArenaHolds,
    'an arena carries its kind’s own field, tags only as a volume, a leash only when drawn and past its radius',
  ),
  v.check<ShardEncounters[number], string>(
    encounterFightHolds,
    'a phase starts only the encounter’s own clocked hazards, and only a fight with a brain has driven ones',
  ),
)
/** Elite/boss phase tables with checkpoints/retry, neutral steering data and declared panel references. */
export const EncountersSchema: v.GenericSchema<
  ShardEncountersInput,
  ShardEncounters
> = v.pipe(
  v.array(encounter),
  v.maxLength(64),
  v.check(
    rows =>
      new Set(rows.map(e => e.id)).size === rows.length &&
      new Set(rows.map(e => e.entity)).size === rows.length,
    'unique encounter ids and actors',
  ),
  v.check<ShardEncounters, string>(
    wonFlagsApart,
    'each encounter raises its own won flag',
  ),
  v.check<ShardEncounters, string>(
    encounterStandsApart,
    'each stand has its own id, step and page owner',
  ),
)
/** Validated data-only encounter tables. */

/**
 * Full-loader references: declared actor spawn and the existing SF7f boss panel (if any). HA18 (0.113): an encounter
 * with an in-step brain may instead name a runtime boss spawn (`runtime.spawns.bosses`), the body a room's own entry
 * stands (Nalati's Golden King), since its brain, not a spawn's creature host, runs the fight. HA18 (0.114): a brain
 * with a posed body (the Storm Titan's cloud) needs neither: the body is the brain's own. HA18 (0.115): nor does one
 * with no body (Nalati's night patrol, whose riders are all adds), nor a wind brain (Nalati's wind elite, Qyran: his
 * body is the elite roster's, which stands it at his lair). HA18 (0.116): nor an elite brain (a lair's pouncer, Aqbars:
 * the roster stands its body too).
 */
export function encounterRules(
  rows: ShardEncounters,
  entities: readonly string[],
  refs: Readonly<{
    panels: readonly { id: string; encounter: string }[]
    bossSpawns?: readonly string[]
  }>,
): string[] {
  const errors: string[] = []
  for (const row of rows) {
    // HA18: a brain may name a runtime boss spawn (0.113); a posed body is the brain's own, so it names no actor (0.114)
    const brained =
      row.brain !== undefined &&
      ((refs.bossSpawns ?? []).includes(row.entity) ||
        row.brain.body?.kind === 'posed' ||
        row.brain.body?.kind === 'none' ||
        row.brain.wind === true ||
        row.brain.elite === true)
    if (!entities.includes(row.entity) && !brained)
      errors.push('declared encounter actor')
    if (
      row.panel !== null &&
      !refs.panels.some(p => p.id === row.panel && p.encounter === row.id)
    )
      errors.push('declared matching boss panel')
    for (const step of row.phases) {
      for (const add of step.adds ?? []) {
        if (add === row.entity || !entities.includes(add)) {
          errors.push('phase adds name other declared spawns')
        }
      }
    }
  }
  return [...new Set(errors)]
}

/** Admitted data contracts, independent of validator implementation metadata. */
export type ShardEncountersInput = ShardEncounters
export type ShardEncounters = (EncounterFight &
  BrainFight & {
    id: string
    entity: string
    kind: 'elite' | 'boss'
    panel: string | null
    name: string
    title: string
    retry: string
    start?: (typeof BOSS_STARTS)[number]
    capExempt?: true
    arena: {
      at: [number, number, number]
      radius: number
    } & ArenaPlace
    intro: number
    introShort: number
    /** HOST-AUDIT HA18 (lane enc-home, 0.120): how the engine stands its fight (`encounter-stand.ts`). */
    stand?: EncounterStand
    /** HOST-AUDIT HA18 (0.114): where its reward stands, when the fight's host places none of its own. */
    reward?: {
      at: [number, number, number]
    }
    phases: ({
      at: number
      name: string
      caption: string
      speed: number
      stopDistance: number
      turnRate: number
      adds?: string[]
    } & PhaseFight)[]
  })[]
