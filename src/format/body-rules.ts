// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA20 (G14) and HA17 (G9): the cross-section half of the senses rows and the mount fields on a species row,
 * and the one-zone words they replace. Cover and safe volumes name declared `world/tags` tags (a volume kind, a tag
 * some declared volume carries) and safe volumes `world/pages` layers. A mount's taming item and saddles are declared
 * items (rows or the catalogue), and a huge mount's deck rides a declared native mover: a `follow` mover on one body
 * of its species, with the deck's carry and clearance. A follow driver names one declared body. A mount's roads tag is
 * carried by some declared `world/tags` link that runs across the ground.
 */
import { safeParse } from 'valibot'

import { deckErrors, followErrors, followsOf } from './follow-rules.ts'
import { PlaceTagsSchema } from './place-tags.ts'
import { tagsOf } from './population-rules.ts'
import { pageWord } from './scene-page-deprecations.ts'
import { SensesSchema, fieldCoverErrors } from './senses.ts'

import type { Follows } from './follow-rules.ts'
import type { CoverRow, SafeRow, Senses } from './senses.ts'
import type { Shardfile } from './shardSchema.ts'

type Known = Readonly<{ what: string; ids: ReadonlySet<string> | undefined }>
type Check = readonly [readonly string[], Known]

/** What these rules read of the file; a set is undefined when this check holds no sections. */
interface BodyContext {
  readonly items: ReadonlySet<string>
  readonly movers: ReadonlySet<string>
  /** HA17: each native follow mover's driver, by mover id. */
  readonly follows: Follows
  readonly tags: ReadonlySet<string> | undefined
  readonly volumeTags: ReadonlySet<string> | undefined
  /** HA17: the tags whose declared `world/tags` links make a road (`roadTagsOf`). */
  readonly linkTags: ReadonlySet<string> | undefined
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
    ...(mount.deck === undefined
      ? []
      : deckErrors(row.id, mount.deck, context)),
    ...(mount.roads === undefined ||
    context.linkTags === undefined ||
    context.linkTags.has(mount.roads)
      ? []
      : [
          `species ${row.id} mount: no world/tags link carries road tag ${mount.roads}`,
        ]),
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
  const rows = parsed.success ? (parsed.output.volumes ?? []) : []
  return new Set(
    rows.flatMap(
      (row: Readonly<{ tags?: string[] }>): string[] => row.tags ?? [],
    ),
  )
}

/** The shortest road the reins can steer on, in metres: they look 5 m ahead and want 3 m more road beyond
 *  (engine `roadSteer`). */
const LEAST_ROAD = 8
type Link = Readonly<{ from: string; to: string; tags?: string[] }>
/** HA17: the tags whose `world/tags` links make a road a mount can keep to, or undefined when this check holds no
 *  sections. The links carrying a tag, in declared order, chain into lines (a link from the last one's end extends it),
 *  only between world points (a point riding a mover or piece is in that frame, not the world's); a tag is a road when
 *  one of its lines runs `LEAST_ROAD` across the ground. */
function roadTagsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  if (!parsed.success) {
    return new Set()
  }
  const at = new Map(
    (parsed.output.points ?? [])
      .filter(
        (row: Readonly<{ on?: unknown }>): boolean => row.on === undefined,
      )
      .map(
        (row: Readonly<{ id: string; at: number[] }>): [string, number[]] => [
          row.id,
          row.at,
        ],
      ),
  )
  const links = (parsed.output.links ?? []).filter(
    (link: Link): boolean => at.has(link.from) && at.has(link.to),
  )
  const run = (link: Link): number => {
    const [fx = 0, , fz = 0] = at.get(link.from) ?? []
    const [tx = 0, , tz = 0] = at.get(link.to) ?? []
    return Math.hypot(tx - fx, tz - fz)
  }
  const longest = (tag: string): number => {
    let most = 0
    let line = 0
    let end: string | undefined = undefined
    for (const link of links) {
      if ((link.tags ?? []).includes(tag)) {
        line = (link.from === end ? line : 0) + run(link)
        end = link.to
        most = Math.max(most, line)
      }
    }
    return most
  }
  const tags = new Set(links.flatMap((link: Link): string[] => link.tags ?? []))
  return new Set(
    [...tags].filter((tag: string): boolean => longest(tag) >= LEAST_ROAD),
  )
}

/** What the rules read of the file. */
function contextOf(
  shard: Readonly<
    Pick<Shardfile, 'items' | 'movers' | 'creatures'> &
      Partial<Pick<Shardfile, 'runtime'>>
  >,
  sections: ReadonlyMap<string, unknown> | undefined,
): BodyContext {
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
    follows: followsOf(shard),
    tags: tagsOf(sections),
    volumeTags: volumeTagsOf(sections),
    linkTags: roadTagsOf(sections),
    layers: layersOf(sections),
  }
}

/** HA20 and HA17: the senses rows' and the mount fields' errors across the file. */
function shardBodyRules(
  shard: Readonly<
    Pick<Shardfile, 'rows' | 'items' | 'movers' | 'creatures'> &
      Partial<Pick<Shardfile, 'runtime' | 'look'>>
  >,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const context = contextOf(shard, sections)
  const raw = sections?.get('actors/senses')
  const senses = raw === undefined ? undefined : safeParse(SensesSchema, raw)
  const sensed =
    senses?.success === true
      ? [
          ...sensesRules(senses.output, context),
          ...fieldCoverErrors(senses.output, shard.look?.fields ?? []),
        ]
      : []
  return [
    ...(senses?.success === false ? ['actors/senses parses'] : sensed),
    ...shard.rows.species.flatMap((row: SpeciesRow): string[] =>
      mountErrors(row, context),
    ),
    ...followErrors(context.follows),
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
