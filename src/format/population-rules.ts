// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA15 (G8): the cross-section half of the population. A camp names a declared species and its variants, a
 * declared brain, strike, group and mover, and a `world/tags` volume; a condition on a camp or a spawn row reads a
 * `world/days` clock, a declared weather channel, a `world/water` body and declared quest flags.
 */
import { safeParse } from 'valibot'

import {
  always,
  campPartErrors,
  limbPoseErrors,
  sheltersOf,
} from './camp-parts.ts'
import { spawnCapacity } from './creature-sizes.ts'
import { campBindingErrors } from './decision-camp.ts'
import { PlaceTagsSchema } from './place-tags.ts'
import { campCapacity, populationRules } from './population.ts'
import { copyIds } from './spawn-copies.ts'
import { WEATHER_CHANNELS, weatherLookInputs } from './weather-climate.ts'

import type { CampPartContext } from './camp-parts.ts'
import type { PlaceTags } from './place-tags.ts'
import type { PopulationContext } from './population.ts'
import type { Shardfile } from './shardSchema.ts'

const LOOK_PREFIX = 'weather.'
const NONE = 0
const ONE = 1

/** The ids of a list of rows. */
function idsOf(rows: readonly Readonly<{ id: string }>[]): Set<string> {
  return new Set(rows.map((row: Readonly<{ id: string }>): string => row.id))
}

/** The `world/tags` volume ids, or undefined when this check holds no sections (a worker); a file with sections but no
 *  `world/tags` declares none. */
function volumesOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  const volumes: PlaceTags['volumes'] = parsed.success
    ? parsed.output.volumes
    : []
  return new Set(
    (volumes ?? []).map(
      (volume: Readonly<{ id: string }>): string => volume.id,
    ),
  )
}

/** The declared `world/tags` tags, or undefined when this check holds no sections. */
function tagsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  return new Set(
    parsed.success
      ? parsed.output.tags.map(
          (tag: Readonly<{ id: string }>): string => tag.id,
        )
      : [],
  )
}

/** Each weather channel a condition may read, with its range: the built-in five 0 to 1, a declared climate channel its
 *  own range (0 to 1 when it names none). */
function channelsOf(
  rows: readonly unknown[],
): ReadonlyMap<string, readonly [number, number]> {
  const climate = rows
    .map((row: unknown): unknown =>
      typeof row === 'object' && row !== null && 'climate' in row
        ? row.climate
        : undefined,
    )
    .find((value: unknown): boolean => value !== undefined)
  const declared =
    typeof climate === 'object' && climate !== null && 'channels' in climate
      ? climate.channels
      : undefined
  const ranges = new Map<string, readonly [number, number]>(
    Array.isArray(declared)
      ? declared.map(
          (
            row: Readonly<{ id: string; range?: [number, number] }>,
          ): [string, readonly [number, number]] => [
            row.id,
            row.range ?? [NONE, ONE],
          ],
        )
      : [],
  )
  // A weather program row (`program`, no `states`) drives the built-in five as plainly as a states row does (its initial
  // holds all five, weatherProgram.ts), so a camp or quest band may read them (HOST-AUDIT HA15: a rain shelter on a
  // programmed sky was refused "weather channel rain is not declared").
  const programmed = rows.some(
    (row: unknown): boolean =>
      typeof row === 'object' && row !== null && 'program' in row,
  )
  const inputs = weatherLookInputs(rows)
  const names =
    inputs.length === NONE && programmed
      ? WEATHER_CHANNELS.map((name: string): string => `${LOOK_PREFIX}${name}`)
      : inputs
  return new Map(
    names.map(
      (input: string): [string, readonly [number, number]] => {
        const id = input.slice(LOOK_PREFIX.length)
        return [id, ranges.get(id) ?? [NONE, ONE]]
      },
    ),
  )
}

/** What the population rules read of the file. */
function contextOf(
  shard: Shardfile,
  sections: ReadonlyMap<string, unknown> | undefined,
): PopulationContext {
  return {
    species: new Map(
      shard.rows.species.map(
        (
          row: Shardfile['rows']['species'][number],
        ): [string, { variants: string[]; flies: boolean }] => [
          row.id,
          {
            variants: row.variants.map(
              (variant: Readonly<{ id: string }>): string => variant.id,
            ),
            flies: row.flight !== undefined,
          },
        ],
      ),
    ),
    strikes: idsOf(shard.rows.strikes),
    brains: idsOf(shard.creatures.brains),
    groups: idsOf(shard.creatures.groups),
    tags: tagsOf(sections),
    quests: new Map(
      shard.quests.quests.map(
        (
          quest: Readonly<{ id: string; steps: readonly unknown[] }>,
        ): [string, number] => [quest.id, quest.steps.length],
      ),
    ),
    movers: idsOf(shard.movers),
    volumes: volumesOf(sections),
    flags: new Set(shard.quests.flags),
    channels: channelsOf(shard.rows.weather),
    days: shard.rows.days.length > NONE,
    water: shard.water.length > NONE,
    spawns: idsOf(shard.creatures.spawns),
  }
}

/** What the camp part rules read of the file. */
function campPartContext(
  shard: Shardfile,
  sections: ReadonlyMap<string, unknown> | undefined,
): CampPartContext {
  return {
    variants: new Map(
      shard.rows.species.map(
        (row: Shardfile['rows']['species'][number]): [string, string[]] => [
          row.id,
          row.variants.map(
            (variant: Readonly<{ id: string }>): string => variant.id,
          ),
        ],
      ),
    ),
    groups: new Map(
      shard.creatures.groups.map(
        (group: Readonly<{ id: string; kind: string }>): [string, string] => [
          group.id,
          group.kind,
        ],
      ),
    ),
    spawns: new Set(
      shard.creatures.spawns.flatMap(
        (
          spawn: Readonly<{ id: string; count?: Readonly<{ max: number }> }>,
        ): string[] => [spawn.id, ...copyIds(spawn)],
      ),
    ),
    slots: shard.creatures.population?.slots,
    shelters: sheltersOf(sections),
  }
}

/** Codex HA15 r3: a camp that wakes on a condition fits beside the bodies always held. */
function lateCampErrors(
  camps: readonly Readonly<{ when?: unknown; count: { min: number } }>[],
  room: Readonly<{ slots: number | undefined; held: number }>,
): string[] {
  const { slots, held } = room
  return slots !== undefined &&
    camps.some(
      (camp: Readonly<{ when?: unknown; count: { min: number } }>): boolean =>
        !always(camp.when) && camp.count.min > slots - held,
    )
    ? ['a conditional camp past the slots the always-held camps leave']
    : []
}

/** Codex HA15 r2: camps state the HD40 floor through a population row, and the bodies always alive fit its slots. */
function campBudgetErrors(
  creatures: Readonly<Shardfile['creatures']>,
): string[] {
  const errors: string[] = []
  const slots = creatures.population?.slots
  if (
    (creatures.camps ?? []).length > NONE &&
    creatures.population === undefined
  ) {
    errors.push('camps need a population row (its least wind-up, HD40)')
  }
  const held = (creatures.camps ?? [])
    .filter((camp: Readonly<{ when?: unknown }>): boolean => always(camp.when))
    .reduce(
      (sum: number, camp: Readonly<{ count: { min: number } }>): number =>
        sum + camp.count.min,
      NONE,
    )
  if (slots !== undefined && held > slots) {
    errors.push('population slots below the bodies camps always hold')
  }
  errors.push(...lateCampErrors(creatures.camps ?? [], { slots, held }))
  return errors
}

/** HA15: the population's cross-section errors, and the camps' bodies within the entity budget beside the spawn rows
 *  and crowds. */
function shardPopulationRules(
  shard: Shardfile,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const spawnBodies =
    spawnCapacity(shard.creatures.spawns) +
    shard.crowds.reduce(
      (sum: number, row: Readonly<{ count: number }>): number =>
        sum + row.count,
      NONE,
    )
  const { creatures } = shard
  const errors = [
    ...populationRules(creatures, contextOf(shard, sections)),
    ...campPartErrors(creatures.camps ?? [], campPartContext(shard, sections)),
    ...limbPoseErrors(creatures.limbPoses ?? [], idsOf(shard.rows.species)),
    ...campBindingErrors(
      creatures.camps ?? [],
      sections,
      creatures.population?.slots,
      new Set(
        shard.encounters.map(
          (row: Readonly<{ entity: string }>): string => row.entity,
        ),
      ),
    ),
  ]
  if (
    creatures.camps !== undefined &&
    spawnBodies + campCapacity(creatures.camps) > shard.serverBudget.entities
  ) {
    errors.push('declared entity capacity: camps')
  }
  const slots = creatures.population?.slots
  if (slots !== undefined && slots > shard.serverBudget.entities) {
    errors.push('population slots past the entity budget')
  }
  errors.push(...campBudgetErrors(creatures))
  return errors
}

export { campBudgetErrors, channelsOf, idsOf, shardPopulationRules, tagsOf }
