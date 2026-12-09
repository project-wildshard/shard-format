# HOST-AUDIT HA10 and HA29: one water, and where players come back (F step)

Lane ha-format, Phase B, the second pair before the second release.

## HA10, one water (G4)

- `water-motion.ts`: a body's `swell` (Gerstner waves as data) and
  `driver` (a tide, or named states a puzzle moves between), `falls`
  (a body of kind `fall`, kept beside `water` so the swim and draw
  readers stay as they are), and the shared readings: `swellTerms`,
  `swellDisplace`, `swellHeight` (bit for bit the engine's sum today),
  `shoreDamp`, `tideLevel`, `statesLevel` (the old lowered surface's
  fast-then-slow ease, reversible mid-move), `waterDepth`.
- Entry clearance reads the highest a driver lifts a body plus its
  crest, for pools and seas.
- `ha10-sea-swell` writes the lagoon swell on a sea that says
  `waves: true` (Driftwood); `waves` is deprecated, not deleted.
- Codex round 1: "NO — swell parity, dynamic entry clearance, and the
  waterfall body kind are incomplete." Fixed as above.
- Round 2: "NO reversal changes the legacy trajectory, and flooded
  streams pass entry clearance." Fixed: a reversal runs the same move
  backward; a stream point's surface is the higher of its level and
  its live level.
- Round 3: "NO A stream flooded above road height can still pass
  dry-entry clearance" (the segment clip still read the raw levels).
  Fixed, with a test.
- Round 4: "NO A fully admitted stream with `levels: {}` and `under:
  "constructor"` resolves an inherited property as a live level".
  Older than HA10, fixed anyway: `under` must name the stream's own
  level, in the schema and in clearance.

## HA29, placement, saves, respawn and travel (G26, G21)

- `world/waypoints`: respawn, checkpoint and travel posts, each at a
  position or a tagged point, opened by reach, a bool flag in a named
  scope, or always; one open start; encounter-scoped respawns.
- Saves: `SavedPlaceSchema` keeps the respawn, the position against a
  world stamp, and the posts reached, by id. `state/migrations` steps
  may rename post ids, and `restoreSavedPlace` reads an old save to
  the shard's version once (newer saves refused).
- `ha29-spawn-posts` writes `world/waypoints` from `world/spawn` and
  encounter respawns. It is the first chain step to add a section, so
  it adds the index row and the rebuild writes the bytes.
- Codex round 1: "NO — save restore can replay renames and discard
  valid positions, and reachable legacy placement data lacks a
  migration." Fixed as above.
- Round 2: "NO the migration fixture fails, and restore can select
  the wrong checkpoint." Fixed: fixtures carry the index's section
  list; restore keeps each post where it was last reached, falls back
  to checkpoints only, and keeps a position only under a world stamp.
- Round 3: "NO A valid long encounter ID prevents the entire waypoint
  repair." Fixed: each encounter post is admitted on its own.
- Round 4: "NO A fully admitted shard with `world/spawn.yaw = 361`
  still skips the entire repair." Fixed: old yaws fold into one turn
  (radians, the same facing).

## Needs

- E: the engine's pinned format (0.88.3) refuses `swell` and
  `world/waypoints`; it bumps to the release with these rows first.
- E: swim, boats and the drawn surface read `swellTerms` and the
  driver; falls drawn; the placement path reads posts and restores
  saves through `restoreSavedPlace`.
- Z: Pine's lowered pool (`transition` in its page blob) moves to a
  states driver when it rebuilds; boss and arena respawn poses (named
  files) become posts; S45's per-zone save lists go at D.
