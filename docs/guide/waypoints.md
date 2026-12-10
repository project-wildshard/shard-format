# Respawn, checkpoints, travel and saves (G21, G26)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA29, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#respawn-checkpoints-travel-and-the-saved-place-worldwaypoints-host-audit-ha29-g26-and-g21).

## What it is for

Where a player comes back: where they stand up after a fall, which
checkpoint they reached, which posts they may travel between, and
what their save keeps. A save names posts by id, so a shard can move
or rename them and an old save still lands somewhere sensible.
Placement and saves are the engine's, never shard code.

## Its rows

Section `world/waypoints` (`waypoints.ts`,
`@wildshard/format/waypoints`):

- `posts` (at most 512): `id`, `kind`, and where it stands, either
  `at` with `yaw` (radians) or `place` (a `world/tags` point),
  exactly one.
  - `respawn`: a fallen player stands up here. Exactly one respawn
    post is the `start`, and it is open. With `encounter`, it serves
    only that fight's retry.
  - `checkpoint`: reached within its `radius`, it becomes that
    player's respawn.
  - `travel`: free travel within its `network` once open.
  - `unlock`: `reach` (default for checkpoints and travel posts, so
    they need a `radius`), `flag` (a declared `bool` field and its
    `scope`) or `open` (default for respawn posts).
  - `label`: a `ui/strings` key the travel and map UI shows.
- `save.place`: `post` keeps the respawn post; `position` keeps where
  they stood too.

A save is `SavedPlaceSchema` (`version`, the respawn `post`, `at`,
`yaw`, world `stamp`, posts `reached`); `restoreSavedPlace` reads an
old save against the shard, through each `state/migrations` step's
`places` renames.

Refusals: posts but no `start`, two starts, a start that is not an
open respawn post, a post with both `at` and `place` (or neither), a
checkpoint with no `radius`, a `network` on a post that is not travel.
Admission adds: a `place` is a declared `world/tags` point, a flag a
declared `bool` in its scope.

## SDK example

`world.waypoint(id, object, options)` stands a post at the object's
position and heading; `world.spawn` is always the start post.

```ts
world.spawn(0, 1, 10, 0);
world.waypoint('bridge', bridgeEnd, { kind: 'checkpoint', radius: 4 });
world.waypoint('dock', pier, { kind: 'travel', network: 'boats', radius: 3, label: 'post.dock' });
world.waypoint('tower', towerTop, { kind: 'travel', network: 'boats',
  unlock: { by: 'flag', flag: 'towerOpen', scope: 'shared' } });
```

## JSON example

```json
{
  "posts": [
    { "id": "start", "kind": "respawn", "at": [0, 1, 10], "yaw": 0, "start": true },
    { "id": "bridge", "kind": "checkpoint", "at": [40, 2, -10], "radius": 4 },
    { "id": "dock", "kind": "travel", "at": [-20, 0, 60], "network": "boats", "radius": 3, "label": "post.dock" },
    {
      "id": "tower", "kind": "travel", "at": [-60, 12, 30], "network": "boats",
      "unlock": { "by": "flag", "flag": "towerOpen", "scope": "shared" }
    }
  ],
  "save": { "place": "position" }
}
```

## Live user

None yet: no pin declares `world/waypoints`. Migration
`ha29-spawn-posts` writes it from `world/spawn` (the start post) and
each encounter's inline `respawn` when a shard re-migrates, and a
sharddev build writes the start post from `world.spawn`; both keep a
`world/waypoints` section the shard already writes. Since 0.110
an encounter may name no `respawn`: its fight retries at the respawn
post whose `encounter` names it. A file that ships such an encounter
with no such post, two of them, or one outside `respawn`'s bounds is
refused.
