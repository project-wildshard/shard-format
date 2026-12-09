# HOST-AUDIT: the byte-cap fix, HA15 creatures, HA12/HA13 pages, HA30 levels

Lane ha-format, Phase B, fifth session. Four pieces in one commit.
They share `shardSchema.ts`, the deprecation table, the section
registry, the chain, the locks and the goldens, and this checkout has
no hunk staging.

## The byte-cap fix (the coordinator's call, not Jake's)

Codex measured an index of 2,000,003 bytes, over the 2,000,000 cap.
The fit check read each section row and pack at its old size. It also
ran before the old-field cleanup, so a shard near the cap could need
two passes. Three Codex rounds later:

- The step-side `fitsSourceBytes` is a lower bound:
  - every section row at a distinct stand-in hash and its real bytes;
  - new and dropped rows;
  - packs rebuilt with summed offsets;
  - the cook row at its least width;
  - deleted fields mended on a copy;
  - the assembled source measured raw and parsed, the larger counting.

  A lower bound never refuses in pass one what pass two would admit.
- The runner (`format-migrate-chain.ts`, `RUNNER = 2`) checks each
  repair on the shard as the earlier steps left it. It then sweeps the
  repairs again at the reached version until none runs, so a step that
  frees bytes lets an earlier-listed repair land in the same pass.
- The runner measures every copy it writes (`pastCap`): the index,
  the listed section bytes, and for a copy at this reader's version
  the fully assembled source through `preflightShardfile`. Any refusal
  there counts (r3: no "near the cap" shortcut, no message matching
  beyond the rebuild's own two cap errors). If the copy is past the
  cap, it drops the last repair that ran (made inert: the version
  still moves, nothing is filled) and runs again from the original.
  Once a copy fits, each dropped repair but the last is tried back in,
  so an early oversized repair never takes a small later one with it
  (`format-migrate-settle.ts`). A copy past the cap is never returned:
  with no repair left to drop, it throws.
- A dropped repair is not in `applied`, its render flag does not stale
  the preparation, and `onStep` replays only the kept pass.
- `sourceBytes` counts the JSON without the canonical newline, as
  admission does.
- An original already past the cap that no step changes comes back
  as it was: the runner measures only what it writes.
- `ha6-day-sky`, `ha10-sea-swell` and `ha29-spawn-posts` grew without
  a fit check; they have one now.

## HA15 G8 creatures and spawns (`population.ts`)

The `actors/creatures` section gains:

- spawn conditions: `night`, `phase`, weather bands in each channel's
  own units, a `water` depth band, `indoor`, `height` and quest
  `flags`;
- spawn leashes (`return`, `guard`, `reset`);
- `population`:
  - the seed and slots;
  - the HD40 least wind-up, required;
  - the attack budget: the attackers, their level bands, the counted
    kinds, a cap per kind, a ring and rouse. A slot is always held
    from the wind-up to the last beat;
- `camps`: seeded discs, rings or tag volumes inside the cell, holding
  one species. A camp carries variants, rare rolls, levels, a
  pack/herd/flock group, a weather shelter, respawn, a leash, a seed
  and moves. The moves include burrow and breach (the G15 note).
  Shelter has a `reach` and a `back` delay. Camps need a population
  row, and the least bodies of always-on camps fit its slots.
  References to other sections take any short id; the rules check
  that it exists.

Repair `ha15-spawn-night` writes `night` beside `time`, only in a
file with a `world/days` clock. Deprecated: `creatures.spawn-time`
(mended), plus `population.files` and `population.wildlife` (no
migration). The engine keeps its named files as a fallback until a
shard declares camps.

## HA12/HA13 G1 scene pages (`scene-pages.ts`, `world/pages`)

- layers in one column, each a floor band, which can hide other layers
  or the sky;
- pages of four kinds:
  - `ground`;
  - `interior`: its own light, a look, weather muted, exits by portal
    or fade;
  - `cave`: like an interior, with 1 to 4 mouths;
  - `backdrop`: a distance band out to 30 km, drawn and never
    collided.

  Near pages carry a layer and a box inside the 500 m cube, and the
  box sits in the layer's floor band. Exits sit in their box and
  arrive inside another near page; mouths sit in the box, once each.
  A backdrop names its far model and may name a layer.
- every page can be `indoor` (roof cover), set a stream radius, bind a
  terrain material, name its `world/scenes` steps, and set shadow
  flags by tag (cast, receive, proxy; the first matching rule wins);
- scatter (G28: density per 100 m², at `most` N instances) and
  per-layer lamp maps in non-overlapping height bands (G30), both
  designed;
- HD39: `world/collision` plus the pieces that say they collide. The
  collider set is the same on every tier.

The old page words live in named files and plan kinds the chain
cannot read, so there is no repair. They are deprecated with no
migration:

- `pages.biome-page`, `pages.grass-page`, `pages.cave-interior` and
  `pages.page-movers`;
- `pages.dressing` (S12, S13: `world.dressing`, `world.baked`).

`world/physics` is not deprecated (Codex G1 r1): a server world still
points to it. The rope stages (S34) stay in named files until G16.

## HA30 G19 replacement half (`player-levels.ts`, `player/levels`)

One level and XP row: the top level, the XP per level, band labels,
con colours and XP sources. A good's four icon names and a cosmetic's
two now take an atlas cell; those cells, and any others in
`client/plan` and `economy/loot`, must name a declared cell. Camp
levels and budget bands stay at or below the top level. Deprecated:
`progress.cosmetics-kind` (S30).

## Codex

Read-only, up to three rounds each. All findings were fixed with
tests unless listed under "What is left".

- Byte-cap fix: r1 NO (5), r2 NO (4), r3 NO (6). The r3 fixes are
  above: always measure, any preflight refusal counts, try dropped
  repairs back in, buffered `onStep`, the dropped steps out of
  `applied` and the preparation, no trailing newline. Three rounds
  were used, so there is no r4.
- HA15: r1 NO (6), r2 NO (6), r3 NO (3: an empty `when` counted as
  conditional, a conditional camp that can never fit, strict quest
  and flag ids). All are fixed.
- G1: r1 NO (12), r2 NO (5). Fixed: scene step ids to 256, one lamp
  map per layer, the doc's exit limit. Two are left (below).
- HA30: r1 NO (4). Fixed:
  - only goods and bag cosmetics icons are read as atlas cells, so a
    course's `legacy:jump` still passes;
  - the parsed `rows.loot` is checked too;
  - band ids are unique;
  - a budget band `below` runs to 101.

## What is left

- E (ha-engine) reads:
  - the camps, the population row, the leash modes, the new
    conditions, the budget, the least wind-up, burrow and breach;
  - `world/pages`: its layers, interiors, indoor cover, backdrop pages
    and shadow flags;
  - `player/levels`.

  It drops the named population files once shards declare camps.
- Z (ha-sdk) writes:
  - `population` and `camps` for the rooms with rosters, wildlife or
    herds;
  - `world/pages` for the forest-page, meadow, cave and mover rooms;
  - `player/levels` where a room levels.
- Codex G1 r2, left for the next F pass:
  - one owner per `world/scenes` step, and no collider-bearing step
    on a `collide: false` page. This needs the scenes registry's
    collider flags read here;
  - near-page boxes, mouths and exits bounded by the wire cell's
    height, not ±2,000 m.
- For E: a mover's bounds and a camp's size weights are read from
  the movers and species rows. The attack kinds map to the budget's
  counted kinds by the strike's `kind`.
- `world/pages` and `player/levels` do not project to JSON Schema yet,
  because their ids use unicode regexes. They join `world/tags` and
  `models/library` on the FP9 list.
- In this checkout, `script-view-returns.test.ts` fails against a
  stale `engine/out/driftwood-isle` build that other lanes left. The
  clean push copy skips it.
