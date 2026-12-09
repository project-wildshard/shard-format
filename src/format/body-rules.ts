// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA20 (G14) and HA17 (G9): the cross-section half of the senses rows and the mount fields on a species row,
 * and the one-zone words they replace. Cover and safe volumes name declared `world/tags` tags (a volume kind, a tag
 * some declared volume carries) and safe volumes `world/pages` layers. A mount's taming item and saddles are declared
 * items (rows or the catalogue), and a huge mount's deck rides a declared native mover: a `follow` mover on one body
 * of its species, with the deck's carry and clearance. A follow driver names one declared body.
 */
import { safeParse } from 'valibot'

import { PlaceTagsSchema } from './place-tags.ts'
import { tagsOf } from './population-rules.ts'
import { pageWord } from './scene-page-deprecations.ts'
import { SensesSchema } from './senses.ts'

import type { CoverRow, SafeRow, Senses } from './senses.ts'
import type { Shardfile } from './shardSchema.ts'

type Known = Readonly<{ what: string; ids: ReadonlySet<string> | undefined }>
type Check = readonly [readonly string[], Known]

/** What these rules read of the file; a set is undefined when this check holds no sections. */
interface BodyContext {
  readonly items: ReadonlySet<string>
  readonly movers: ReadonlySet<string>
  /** HA17: each native follow mover's driver, by mover id. */
  readonly follows: ReadonlyMap<string, FollowDriver>
  /** HA17: the bodies a follow driver may name (creature spawns and runtime actors), with a spawn's species. */
  readonly bodies: ReadonlyMap<string, string | undefined>
  readonly tags: ReadonlySet<string> | undefined
  readonly volumeTags: ReadonlySet<string> | undefined
  readonly layers: ReadonlySet<string> | undefined
}

/** Names `known` lacks, as errors at `where`; nothing when the ids are unknown here. */
function missing(
  where: string,
  names: readonly string[],
  known: Known,
): string[] {
  const { what, ids } = known
  return ids === undefined
    ? []
    : names
        .filter((name: string): boolean => !ids.has(name))
        .map(
          (name: string): string => `${where}: ${what} ${name} is not declared`,
        )
}

/** Every check's missing names, as errors at `where`. */
function allMissing(where: string, checks: readonly Check[]): string[] {
  return checks.flatMap(([names, known]: Check): string[] =>
    missing(where, names, known),
  )
}

/** Codex HA20 r1: a volume's tags match a declared volume, or the row can never apply. */
function volumeErrors(
  where: string,
  tags: readonly string[],
  context: BodyContext,
): string[] {
  const { volumeTags } = context
  return volumeTags === undefined ||
    tags.some((tag: string): boolean => volumeTags.has(tag))
    ? []
    : [`${where}: no world/tags volume carries its tags`]
}

/** Lists of errors, one after another. */
function joined(...lists: readonly (readonly string[])[]): string[] {
  return lists.flat()
}

/** HA20: the senses rows' errors. */
function sensesRules(row: Readonly<Senses>, context: BodyContext): string[] {
  const tag = { what: 'tag', ids: context.tags }
  return [
    ...(row.cover ?? []).flatMap((cover: CoverRow): string[] => {
      const where = `actors/senses cover ${cover.id}`
      const inVolume =
        cover.kind === 'volume' ? volumeErrors(where, cover.tags, context) : []
      return joined(missing(where, cover.tags, tag), inVolume)
    }),
    ...(row.safe ?? []).flatMap((safe: SafeRow): string[] => {
      const where = `actors/senses safe ${safe.id}`
      return joined(
        allMissing(where, [
          [safe.tags, tag],
          [safe.layers ?? [], { what: 'layer', ids: context.layers }],
        ]),
        volumeErrors(where, safe.tags, context),
      )
    }),
  ]
}

type SpeciesRow = Shardfile['rows']['species'][number]
type FollowDriver = Readonly<{ body: string; carry: boolean; clearance: number }>

/** HA17: a deck rides a follow mover on one body of its own species, with the deck's carry and clearance. */
function deckErrors(
  row: Readonly<SpeciesRow>,
  deck: Readonly<{ mover: string; carry: boolean; clearance: number }>,
  context: BodyContext,
): string[] {
  const follow = context.follows.get(deck.mover)
  if (!context.movers.has(deck.mover)) {
    return []
  }
  return follow !== undefined &&
    context.bodies.get(follow.body) === row.id &&
    follow.carry === deck.carry &&
    follow.clearance === deck.clearance
    ? []
    : [
        `species ${row.id} mount: deck mover ${deck.mover} follows one ${row.id} spawn with the deck's carry and clearance`,
      ]
}

/** HA17: a follow driver names one declared body (a spawn placing one body, or a runtime actor). */
function followErrors(context: BodyContext): string[] {
  return [...context.follows]
    .filter(([, follow]: readonly [string, FollowDriver]): boolean => !context.bodies.has(follow.body))
    .map(([id, follow]: readonly [string, FollowDriver]): string => `mover ${id}: follow body ${follow.body} is not a declared single body`)
}

/** HA17: a species' mount fields name declared items and a native mover. */
function mountErrors(
  row: Readonly<SpeciesRow>,
  context: BodyContext,
): string[] {
  const { mount } = row
  if (mount === undefined) {
    return []
  }
  const items = [
    ...(mount.tame?.item === undefined ? [] : [mount.tame.item]),
    ...(mount.saddles ?? []).map(
      (saddle: Readonly<{ item: string }>): string => saddle.item,
    ),
  ]
  return [
    ...allMissing(`species ${row.id} mount`, [
      [items, { what: 'item', ids: context.items }],
      [
        mount.deck === undefined ? [] : [mount.deck.mover],
        { what: 'native mover', ids: context.movers },
      ],
    ]),
    ...(mount.deck === undefined ? [] : deckErrors(row, mount.deck, context)),
  ]
}

/** The ids a value's rows carry. */
function rowIds(rows: unknown): string[] {
  return Array.isArray(rows)
    ? rows.flatMap((row: unknown): string[] =>
        typeof row === 'object' &&
        row !== null &&
        'id' in row &&
        typeof row.id === 'string'
          ? [row.id]
          : [],
      )
    : []
}

/** The `world/pages` layer ids, or undefined when this check holds no sections. */
function layersOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const pages = sections.get('world/pages')
  return new Set(
    rowIds(
      typeof pages === 'object' && pages !== null && 'layers' in pages
        ? pages.layers
        : [],
    ),
  )
}

/** The tags the declared `world/tags` volumes carry, or undefined when this check holds no sections. */
function volumeTagsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  const volumes = parsed.success ? (parsed.output.volumes ?? []) : []
  return new Set(
    volumes.flatMap(
      (volume: Readonly<{ tags: string[] }>): string[] => volume.tags,
    ),
  )
}

/** What the rules read of the file. */
function contextOf(
  shard: Readonly<Pick<Shardfile, 'items' | 'movers' | 'creatures'> & Partial<Pick<Shardfile, 'runtime'>>>,
  sections: ReadonlyMap<string, unknown> | undefined,
): BodyContext {
  const runtime = shard.runtime?.spawns
  return {
    // Codex HA17 r1: a catalogue item is an item too
    items: new Set([
      ...rowIds(shard.items.rows),
      ...rowIds(shard.items.catalogue ?? []),
    ]),
    // Codex HA17 r1: a deck rides a native mover
    movers: new Set(
      rowIds(
        shard.movers.filter(
          (mover: Readonly<{ execution?: string }>): boolean =>
            mover.execution === 'native',
        ),
      ),
    ),
    follows: new Map(
      shard.movers.flatMap(
        (mover: Readonly<Shardfile['movers'][number]>): [string, FollowDriver][] =>
          mover.execution === 'native' && mover.driver?.kind === 'follow' ? [[mover.id, mover.driver]] : [],
      ),
    ),
    // a spawn with a `count` places many bodies, so it is no one body to follow
    bodies: new Map<string, string | undefined>([
      ...shard.creatures.spawns
        .filter((spawn: Readonly<{ count?: unknown }>): boolean => spawn.count === undefined)
        .map((spawn: Readonly<{ id: string; species: string }>): [string, string] => [spawn.id, spawn.species]),
      ...rowIds([...(runtime?.homes ?? []), ...(runtime?.bosses ?? []), ...(runtime?.actors ?? [])]).map(
        (id: string): [string, undefined] => [id, undefined],
      ),
    ]),
    tags: tagsOf(sections),
    volumeTags: volumeTagsOf(sections),
    layers: layersOf(sections),
  }
}

/** HA20 and HA17: the senses rows' and the mount fields' errors across the file. */
function shardBodyRules(
  shard: Readonly<Pick<Shardfile, 'rows' | 'items' | 'movers' | 'creatures'> & Partial<Pick<Shardfile, 'runtime'>>>,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const context = contextOf(shard, sections)
  const raw = sections?.get('actors/senses')
  const senses = raw === undefined ? undefined : safeParse(SensesSchema, raw)
  const sensed =
    senses?.success === true ? sensesRules(senses.output, context) : []
  return [
    ...(senses?.success === false ? ['actors/senses parses'] : sensed),
    ...shard.rows.species.flatMap((row: SpeciesRow): string[] =>
      mountErrors(row, context),
    ),
    ...followErrors(context),
  ]
}

/** HA20 and HA17 (S33, S1): the one-zone stealth and riding words (deleted at their D steps). The old rows hold one
 *  zone's tuning and programs, which the chain cannot map onto generic rows, so there is no migration. */
const BODY_DEPRECATIONS: readonly ReturnType<typeof pageWord>[] = [
  pageWord('senses.stealth', {
    kinds: ['stealth.entry'],
    files: [],
    sections: ['player/stealth'],
    row: 'HA20, G14, S33',
    replacement:
      'senses on the species row, and actors/senses: cover, stance, noise, ambush, safe volumes, talk grace',
  }),
  pageWord('mounts.riding', {
    kinds: ['riding.session', 'taming.entry'],
    files: [
      'riding/session.json',
      'riding/mounted-figure.json',
      'sim/taming-poses.json',
    ],
    sections: ['server/riding'],
    row: 'HA17, G9, S1',
    replacement:
      "the mount on the species row (seat, gaits, riders, stamina, taming, release, deck, saddles); the zone's hunt and herd rules in its WASM",
  }),
]

export { BODY_DEPRECATIONS, shardBodyRules, volumeTagsOf }
