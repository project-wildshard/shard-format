# Movers, rides and vehicles (G16)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA23). Fields:
> [SHARDFILE.md vehicles](../SHARDFILE.md#vehicles-worldvehicles-mirror-salt-zone-msz1),
> [mover rows](../SHARDFILE.md#clip-authored-fixed-mover-rows),
> [`portal.ride`](../SHARDFILE.md#platform-services-not-zone-content-host-audit-ha21).

## What it is for

Things that move and carry players: a door that slides, a lift, a
ferry, a buggy a player drives. Motion is native: the engine and its
physics move them, never shard WASM, so every player sees the same
deck under their feet. A huge mount's deck (G9) rides a mover row.

## Its rows

- `world/vehicles` (`vehicles.ts`, `parseVehicles`): `kinds` and
  `docks`. A kind: `id`, `panel` (a `props.panels` GLB), `labels`,
  1 to 4 `seats` (exactly one `driver`), up to 16 `hull` boxes,
  `handling` (`speed` up to 60 m/s, `reverse`, `accel`, `brake`,
  `turn`, `grip`, `drift`, `boost`, `mass`, `ground`, `wind`),
  `health`, `sounds`. A dock: `id`, `kind`, `at`, `yaw`, `per`
  (`player` or `shared`), `respawn`. At most 8 kinds, 32 docks.
- `world/movers` (`movers.ts`, `WorldMoversSchema`): up to 32 native
  rows, each a `kind` (`platform`, `chain`, `static`, `channel`), its
  `at`, `euler`, collision `boxes`, and a `track`, `trigger`,
  `driver` or `carry`, plus `tags`. A `follow` driver (HA17) poses a
  native platform from a named body each tick: `body`, `offset`,
  `yaw`, `carry` (riders keep its momentum) and `clearance`; a huge
  mount's deck is one.
- `portal.ride` (an entry link's travel: trigger, fade, veil and
  landings) stays as it is (HA21).

Refusals: a seat set without exactly one driver, a hull box past 8 m,
`reverse` faster than `speed`, a dock naming an undeclared kind or
sharing a mover's id, a panel `props.panels` lacks, a sound
`audio.cues` lacks, more than 32 movers.

## SDK example

`world.vehicle` builds a kind; `world.dock` stands one. The GUIDE has
no call for a plain mover row yet.

```ts
world.vehicle('salt.buggy', buggy, { speed: 22, reverse: 6, accel: 9, grip: 0.8,
  labels: { drive: 'Drive the buggy' } });
const yard = new THREE.Object3D();
yard.position.set(-6, 0, 20);
world.scene.add(yard);
world.dock('yard.buggy', yard, { kind: 'salt.buggy' });
```

## JSON example

A vehicle kind and its dock (`world/vehicles`):

```json
{
  "kinds": [
    {
      "id": "salt.buggy",
      "panel": "salt.buggy",
      "labels": { "drive": "Drive the buggy", "ride": "Ride in the buggy", "leave": "Get out" },
      "seats": [
        { "role": "driver", "at": [-0.4, 0.6, 0.2], "pose": "sit", "leave": [-1.8, 0, 0.2] },
        { "role": "passenger", "at": [0.4, 0.6, 0.2], "pose": "sit", "leave": [1.8, 0, 0.2] }
      ],
      "hull": [{ "at": [0, 0.5, 0], "half": [0.9, 0.5, 1.6] }],
      "handling": {
        "speed": 22, "reverse": 6, "accel": 9, "brake": 18, "turn": 1.6,
        "grip": 0.8, "drift": 0.4, "boost": 1.4, "mass": 600, "ground": true
      },
      "health": 300
    }
  ],
  "docks": [
    { "id": "yard.buggy", "kind": "salt.buggy", "at": [-10, 0, 150], "yaw": 0, "per": "player", "respawn": 60 }
  ]
}
```

Brasscap's side door, a native mover (`world/movers`):

```json
{
  "movers": [
    {
      "id": "brasscap.side-door",
      "entity": 9201,
      "module": "871aef47d9b0dd009d46ad41e5cb3c793625bc20325bdaca00134a8677b0c6f1",
      "execution": "native",
      "kind": "platform",
      "at": { "x": -3.3, "y": 1.650941540180793, "z": -62 },
      "euler": { "x": 0, "y": 0, "z": 0 },
      "enabled": true,
      "boxes": [
        { "hx": 1, "hy": 1.7, "hz": 0.12, "rot": { "w": 1, "x": 0, "y": 0, "z": 0 }, "x": 0, "y": 0, "z": 0 }
      ],
      "driver": { "kind": "track" },
      "track": {
        "clip": "open", "duration": 1.5, "loop": "once", "speed": 1, "times": [0, 1.5],
        "position": [[-3.3, 1.650941540180793, -62], [-3.3, 5.250941540180793, -62]]
      },
      "trigger": { "equals": 1, "field": 102, "kind": "shared" },
      "input": [0, 1.5, 1, 0, 3, 0, 0, 0, 1, -3.3, 1.650941540180793, -62, 0, 0, 0, 2, 0,
        -3.3, 1.650941540180793, -62, 0, 0, 0, 1, 1.5, -3.3, 5.250941540180793, -62, 0, 0, 0, 1]
    }
  ]
}
```

## Live user

Every pinned shard declares `world/movers` (engine pins); Brasscap's
side door is the row above. Mirror Salt is the one pin that declares
`world/vehicles`; sharddev's `src/shards/vehicles/` is the worked SDK
example.
