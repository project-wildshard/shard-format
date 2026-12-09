// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA8 (G12): the cross-section half of `world/tags`. Every placed row that carries `tags` (prop colliders
 * and bodies, mesh collider panels, use targets and talks, world targets and spots, runtime and creature spawns, movers,
 * scene pieces, vehicle docks) names tags `world/tags` declares; every tagged point or volume that rides something
 * rides a declared mover or exactly one placed row; every spawn standing on a point names a declared one.
 */
import { safeParse } from 'valibot'

import { PlaceTagsSchema, placeTagRules } from './place-tags.ts'
import { VehiclesSchema } from './vehicles.ts'
import { WorldScenesSchema } from './worldScenes.ts'
import { WorldTargetsSchema } from './worldTargets.ts'

import type { PlaceReference, PlaceTags, TaggedRow } from './place-tags.ts'
import type { Shardfile } from './shardSchema.ts'
import type { ParsedWorldScenes } from './worldScenes.ts'
import type { GenericSchema } from 'valibot'

const NONE = 0
/** The section the scene pieces live in. */
const SCENES = 'world/scenes'

/** A row that may carry tags. */
interface MaybeTagged {
  readonly id: string
  readonly tags?: readonly string[]
}

/** Each row of `rows` that carries tags, named `<where> <id>`. */
function tagged(where: string, rows: readonly MaybeTagged[]): TaggedRow[] {
  return rows.flatMap((row: MaybeTagged): TaggedRow[] =>
    row.tags === undefined
      ? []
      : [{ where: `${where} ${row.id}`, tags: row.tags }],
  )
}

/** A section's admitted value, or nothing when it is absent or malformed (its own check reports that). */
function admitted<Input, Output>(
  sections: ReadonlyMap<string, unknown> | undefined,
  name: string,
  schema: GenericSchema<Input, Output>,
): Output | undefined {
  const value = sections?.get(name)
  if (value === undefined) {
    return undefined
  }
  const parsed = safeParse(schema, value)
  return parsed.success ? parsed.output : undefined
}

/** The scene pieces of every step: its registry rows, each under every repeat instance's id as the engine installs
 * them (`<row>.<instance>`), with the row's tags. */
function scenePieces(
  sections: ReadonlyMap<string, unknown> | undefined,
): readonly MaybeTagged[] {
  const scenes = admitted(sections, SCENES, WorldScenesSchema)
  return (
    scenes?.steps.flatMap(
      (step: ParsedWorldScenes['steps'][number]): MaybeTagged[] => {
        const repeat = step.repeat ?? []
        return repeat.length === NONE
          ? step.registry
          : step.registry.flatMap((row: MaybeTagged): MaybeTagged[] =>
              repeat.map((instance: { readonly id: string }): MaybeTagged =>
                row.tags === undefined
                  ? { id: `${row.id}.${instance.id}` }
                  : { id: `${row.id}.${instance.id}`, tags: row.tags },
              ),
            )
      },
    ) ?? []
  )
}

/** The tagged rows the shard file itself holds. */
function shardTaggedRows(shard: Shardfile): TaggedRow[] {
  const spawns = shard.runtime?.spawns
  return [
    ...tagged('props collider', shard.props?.colliders ?? []),
    ...tagged('props body', shard.props?.bodies ?? []),
    ...tagged('mesh collider panel', shard.meshCollision?.panels ?? []),
    ...tagged('use target', shard.targets.interactions),
    ...tagged('talk', shard.targets.talks ?? []),
    ...tagged('runtime home', spawns?.homes ?? []),
    ...tagged('runtime boss', spawns?.bosses ?? []),
    ...tagged('runtime actor', spawns?.actors ?? []),
    ...tagged('creature spawn', shard.creatures.spawns),
    ...tagged('creature camp', shard.creatures.camps ?? []),
    ...tagged('mover', shard.movers),
  ]
}

/** The tagged rows the plain-value sections hold. */
function sectionTaggedRows(
  sections: ReadonlyMap<string, unknown> | undefined,
): TaggedRow[] {
  const targets = admitted(sections, 'world/targets', WorldTargetsSchema)
  const vehicles = admitted(sections, 'world/vehicles', VehiclesSchema)
  return [
    ...tagged('world target', targets?.targets ?? []),
    ...tagged('world spot', targets?.spots ?? []),
    ...tagged('scene piece', scenePieces(sections)),
    ...tagged('vehicle dock', vehicles?.docks ?? []),
  ]
}

/** HA8: what `world/tags` and the tagged rows break between them; a malformed section reports itself once. */
function shardPlaceTagRules(
  shard: Shardfile,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const raw = sections?.get('world/tags')
  const parsed = raw === undefined ? undefined : safeParse(PlaceTagsSchema, raw)
  if (parsed !== undefined && !parsed.success) {
    return ['world/tags parses']
  }
  const section: PlaceTags | undefined = parsed?.output
  const pieces = [
    ...(shard.props?.colliders ?? []),
    ...(shard.props?.bodies ?? []),
    ...(shard.meshCollision?.panels ?? []),
    ...scenePieces(sections),
  ].map((row: MaybeTagged): string => row.id)
  return placeTagRules(
    section,
    [...shardTaggedRows(shard), ...sectionTaggedRows(sections)],
    {
      movers: shard.movers.map((row: MaybeTagged): string => row.id),
      pieces,
      scenes: sections?.has(SCENES) === true,
      references: shard.creatures.spawns.flatMap(
        (row: {
          readonly id: string
          readonly place?: string
        }): PlaceReference[] =>
          row.place === undefined
            ? []
            : [{ where: `creature spawn ${row.id}`, place: row.place }],
      ),
    },
  )
}

export { shardPlaceTagRules }
