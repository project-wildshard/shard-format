// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA17 (G9, G16): the cross-section half of the `follow` mover driver (`mover-follow.ts`). A follow driver
 * names one declared body: a creature spawn that places one body (no `count`) or a runtime actor. A huge mount's deck
 * rides a native follow mover on one spawn of its own species, with the deck's carry and clearance.
 */
import type { Shardfile } from './shardSchema.ts'

/** What a deck reads of a follow mover. */
type FollowDriver = Readonly<{
  body: string
  carry: boolean
  clearance: number
}>
/** The native follow movers by id, with the bodies they may name (a spawn's species, a runtime actor's none). */
type Follows = Readonly<{
  drivers: ReadonlyMap<string, FollowDriver>
  bodies: ReadonlyMap<string, string | undefined>
}>
type FollowShard = Readonly<
  Pick<Shardfile, 'movers' | 'creatures'> & Partial<Pick<Shardfile, 'runtime'>>
>
type Mover = Readonly<Shardfile['movers'][number]>
type Spawn = Readonly<Shardfile['creatures']['spawns'][number]>

/** A follow mover's driver as its pair, when it is one. */
function followOf(mover: Mover): [string, FollowDriver][] {
  return mover.execution === 'native' && mover.driver?.kind === 'follow'
    ? [[mover.id, mover.driver]]
    : []
}

/** The ids of rows. */
function idsOf(rows: readonly Readonly<{ id: string }>[]): string[] {
  return rows.map((row: Readonly<{ id: string }>): string => row.id)
}

/** The file's follow movers and the bodies they may name. */
function followsOf(shard: FollowShard): Follows {
  const runtime = shard.runtime?.spawns
  const single = shard.creatures.spawns.filter(
    (spawn: Spawn): boolean => spawn.count === undefined,
  )
  const actors = idsOf([
    ...(runtime?.homes ?? []),
    ...(runtime?.bosses ?? []),
    ...(runtime?.actors ?? []),
  ])
  return {
    drivers: new Map(shard.movers.flatMap(followOf)),
    bodies: new Map<string, string | undefined>([
      ...single.map((spawn: Spawn): [string, string] => [
        spawn.id,
        spawn.species,
      ]),
      ...actors.map((id: string): [string, undefined] => [id, undefined]),
    ]),
  }
}

/** A deck rides a follow mover on one body of its own species, with the deck's carry and clearance. A deck on an
 *  undeclared or guest mover is the native mover check's error, not this one's. */
function deckErrors(
  species: string,
  deck: Readonly<{ mover: string; carry: boolean; clearance: number }>,
  file: Readonly<{ movers: ReadonlySet<string>; follows: Follows }>,
): string[] {
  const { movers, follows } = file
  const follow = follows.drivers.get(deck.mover)
  if (!movers.has(deck.mover)) {
    return []
  }
  return follow !== undefined &&
    follows.bodies.get(follow.body) === species &&
    follow.carry === deck.carry &&
    follow.clearance === deck.clearance
    ? []
    : [
        `species ${species} mount: deck mover ${deck.mover} follows one ${species} spawn with the deck's carry and clearance`,
      ]
}

/** A follow driver names one declared body. */
function followErrors(follows: Follows): string[] {
  return [...follows.drivers]
    .filter(
      ([, follow]: readonly [string, FollowDriver]): boolean =>
        !follows.bodies.has(follow.body),
    )
    .map(
      ([id, follow]: readonly [string, FollowDriver]): string =>
        `mover ${id}: follow body ${follow.body} is not a declared single body`,
    )
}

export { deckErrors, followErrors, followsOf }
export type { Follows }
