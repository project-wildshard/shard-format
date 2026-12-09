# HOST-AUDIT HA8: tags on placed things (F step)

Lane ha-format, Phase B. G12 says a shard should say "this is a dock",
"this is a hiding spot", "this link is a ladder" once, in data, and let
every system query the tag instead of the zone's own nouns. HA9, HA12,
HA13 and HA15 all wait on that query, so this goes first.

## What landed

- `world/tags` (`src/format/place-tags.ts`): the tag list (id plus a
  one-line meaning), tagged points, links between points (both ways
  unless `oneWay`, with a cost) and volumes (box, sphere, cylinder; a
  cylinder with no height is an endless column). Points and volumes can
  ride a mover or a placed piece.
- `tags` (1 to 8, declared) on the rows already placed in a file: prop
  colliders and bodies, mesh panels, use targets and talks, homes,
  bosses, actors, creature spawns, movers, world targets and spots,
  scene registry rows, vehicle docks. Creature spawns also gain `place`,
  a point to stand on.
- `place-tag-rules.ts` checks it all against the whole file: undeclared
  tags, missing movers, a piece id that no row or more than one row
  carries (scene rows count once per repeat instance, as the engine
  installs them: `<row>.<instance>`), spawns on undeclared points.
- `world/tags` rides into the headless worker with the other context
  sections, since the worker re-admits tagged rows.
- No zone nouns in the format. A test refuses any literal comparison in
  the `place-*` modules, so the format never special-cases a tag.

Additive, no users, so no migration and nothing deprecated. Lowering
waits for the D step.

## Codex (HD12)

- Round 1: "NO". Row coverage was short (mesh panels, talks, targets),
  piece anchors could resolve to the wrong row, links were checked as
  undirected pairs, meanings could span lines. All fixed; scene blobs,
  the player start and walk grids are left to HA12, HA13 and HA29 and
  documented so.
- Round 2: "NO (tagged content fails build and headless admission, and
  repeated scene anchors can name a nonexistent instance)". Fixed: the
  headless list carries `world/tags`, and a worker without the scenes
  leaves scene anchors to the full check. Scene pieces are now the
  instance ids. Spawns' `place` shares the point id rule. Meanings
  refuse U+2028 and U+2029. The literal test catches `.has('x')` and
  multi-line comparisons. The docs paragraph on mesh entry admission
  that the first edit dropped is back.

## For the E step

The engine needs a tag reader and query over `world/tags` (points,
volumes, arcs by tag; anchors resolved to the mover or piece), the
tag-literal lint on engine code, and `world/tags` in its own headless
section list (`shared/host/headlessSections.ts`), then the small-laws
golden regenerated.
