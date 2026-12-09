# Tags on placed things (G12)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA8, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#tags-on-placed-things-worldtags-host-audit-ha8-g12).

## What it is for

A shard labels the things it places with tags it declares, instead of
a file or section per kind of spot: a rest point, a lift stop, a safe
area, a shelter. Other rows name the tags (a camp shelters at `den`,
a senses row hides in `tall-grass`); the platform never keys on a tag
word of its own.

## Its rows

Section `world/tags` (`place-tags.ts`, `@wildshard/format/placeTags`).

- `tags` (up to 256): `id` (lower-case words joined by `.` or `-`, at
  most 64 characters) and `meaning`, one line of what it marks.
- `points` (up to 1024): `id`, `at`, optional `yaw` and `radius`, 1
  to 8 `tags`, and optional `on` (`{ mover }` or `{ piece }`): a
  riding point moves with that thing.
- `links` (up to 4096): way-graph edges `from` and `to` a point, both
  ways unless `oneWay`, with a `cost` and `tags`.
- `volumes` (up to 512): a `box`, `sphere` or upright `cylinder`
  (no `height`: an endless column), tagged, optionally riding a mover
  or piece.
- Tagged rows elsewhere carry an optional `tags` list (1 to 8):
  prop colliders and bodies, mesh panels, use targets and talks,
  world targets, spawns and camps, movers, scene pieces, vehicle
  docks. A creature spawn may stand on a point (`place`).

Refusals: an undeclared tag anywhere, a point or volume id used twice
(they share one space), a link from a point to itself or two links on
one arc, an extent of zero, a point riding a mover or piece the shard
does not place, a spawn on an undeclared point.

## SDK example

```ts
world.tags({ rest: 'a player wakes here after a fall', 'way.lift': 'a stop on the lift line',
  'no-build': 'open-ground search never lands here' });
world.place('camp', campfire, { tags: ['rest'] });
world.place('lift.low', lowStop, { tags: ['way.lift'] });
world.place('lift.high', highStop, { tags: ['way.lift'] });
world.link('lift.low', 'lift.high', { cost: 3, tags: ['way.lift'] });
world.volume('shaft', shaftBase, { tags: ['no-build'], shape: { kind: 'cylinder', radius: 2, height: 12 } });
```

## JSON example

```json
{
  "tags": [
    { "id": "rest", "meaning": "a player wakes here after a fall" },
    { "id": "way.lift", "meaning": "a stop on the lift line" },
    { "id": "no-build", "meaning": "open-ground search never lands here" }
  ],
  "points": [
    { "id": "camp", "at": [10, 2, -4], "yaw": 1.2, "tags": ["rest"] },
    { "id": "lift.low", "at": [0, 0, 0], "tags": ["way.lift"] },
    { "id": "lift.high", "at": [0, 4, 1], "tags": ["way.lift"] }
  ],
  "links": [{ "from": "lift.low", "to": "lift.high", "cost": 3, "tags": ["way.lift"] }],
  "volumes": [
    {
      "id": "shaft",
      "shape": { "kind": "cylinder", "at": [0, 0, 0], "radius": 2, "height": 12 },
      "tags": ["no-build"]
    }
  ]
}
```

## Live user

None yet: no pin declares `world/tags`, and no shard source calls
`world.tags`.
