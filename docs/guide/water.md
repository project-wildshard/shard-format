# Water (G4)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA10, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#one-water-worldwater-host-audit-ha10-g4).

## What it is for

Every pool, sea, stream and waterfall a shard has, and how each one
moves: a swell of waves, a tide, or levels a puzzle drains and fills.
The drawn surface, a swimmer and a boat all read the same water, so
what a player sees is what they float on.

## Its rows

Section `world/water`: `water` (the bodies, `water.ts`) and `falls`.
How a body moves is `water-motion.ts`
(`@wildshard/format/waterMotion`).

- A body: `id`, `kind` (`pool`, `sea`, `stream`), its `level` and
  `shape`; at most 64, ids unique, the sea last.
- `swell` (pool or sea): 1 to 8 Gerstner waves (`direction`, a unit
  vector; `amplitude`, `wavelength`, `speed`, `steepness` 0 to 1),
  plus `shoreDepth` and `shoreFloor`. Absent: flat water.
- `driver` (pool or sea): `tide` (`low` to `high` once a `period`,
  `per` seconds or days of the day clock, from `phase`) or `states`
  (2 to 16 named levels a script moves between, from `start`, over
  `ease` seconds). Absent: the level stands.
- `falls`: `kind: 'fall'`, a sheet from `from` (the lip) to `to` (a
  lower foot), its `width` and `speed`, and the body it `feeds`. It
  draws and sounds; nobody swims in it.

Refusals: a direction that is not a unit vector, a tide whose `low`
is above its `high`, a `start` that names no state, a fall whose foot
is not below its lip, or one that feeds an undeclared body.

## SDK example

A `Water` mesh is a body; `world.falls` adds a fall.

```ts
const pond = new Water(new THREE.Shape().absarc(0, 0, 6, 0, Math.PI * 2, false), {
  id: 'pond',
  driver: { kind: 'states', states: [{ id: 'full', level: 0 }, { id: 'low', level: -1 }],
    start: 'full', ease: 4 },
});
world.part('pond', (part) => { part.add(pond); });
const lip = new THREE.Object3D(); lip.position.set(0, 8, -7);
const foot = new THREE.Object3D(); foot.position.set(0, 0, -6);
world.scene.add(lip, foot);
world.falls('spout', lip, foot, { width: 2, speed: 3, feeds: 'pond' });
```

## JSON example

```json
{
  "water": [
    {
      "id": "pond",
      "kind": "pool",
      "level": 0,
      "shape": { "kind": "circle", "x": 0, "z": 0, "radius": 6 },
      "driver": {
        "kind": "states",
        "states": [{ "id": "full", "level": 0 }, { "id": "low", "level": -1 }],
        "start": "full",
        "ease": 4
      }
    },
    {
      "id": "sea",
      "kind": "sea",
      "level": -0.5,
      "waves": false,
      "swell": {
        "waves": [
          { "direction": [1, 0], "amplitude": 0.3, "wavelength": 20, "speed": 3, "steepness": 0.5 }
        ],
        "shoreDepth": 2
      },
      "driver": { "kind": "tide", "low": -0.5, "high": 0.5, "period": 2, "per": "days", "phase": 0.25 }
    }
  ],
  "falls": [
    { "id": "spout", "kind": "fall", "from": [0, 8, -7], "to": [0, 0, -6], "width": 2, "speed": 3, "feeds": "pond" }
  ]
}
```

## Live user

Every pinned shard declares `world/water` (engine pins). The sharddev
starter, Mossgate, draws two bodies with `Water` (the garden pond and
the bog pool, `generators/garden.ts` and `bog.ts`), with no swell or
driver. A sea that still says `waves: true` gets its `swell` from
migration `ha10-sea-swell`. No shard has a fall or a driver yet.
