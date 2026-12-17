# Mounts (G9)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA17, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#mounts-the-species-mount-host-audit-ha17-g9).

## What it is for

Riding is a movement mode any creature switches on: a species row's
`mount` makes it rideable, with taming joined in. The motion is
native; what a shard's hunt, herd or elite rules do around a ride is
its own WASM.

## Its rows

A field on a species row in section `actors/species`
(`rows.species[].mount`; `creature-mount.ts` and
`creature-mount-ride.ts`). It already held the `seat` socket, the
`gaits` (`walk` to `gallop`) and `fly`. HA17 adds, all optional:

- `riders` (1 to 8), `turn` (degrees a second, up to 720), `jump`
  (metres, up to 20);
- `stamina`: `most`, `drain` and `regen` a second;
- `tame`: `hold` seconds and an `item` to offer (the taming steps are
  the shard's WASM);
- `release`: `on` (`hit`, `fall`, `water`) beside dismount, death and
  a forced move, which always end a ride, and the `hook` event the
  shard hears;
- `indoors`; `deck`: a huge mount others stand on rides a native
  `world/movers` row (`mover`, `carry`, `clearance` 0.5 to 20 m)
  whose `follow` driver names one spawn of the species, with the same
  `carry` and `clearance`;
- `saddles`: items that fit it, each adding `speed` (up to 2).

Refusals: an unknown gait or field, a seat the body lacks, `fly`
without a `flight` row, a release event twice, a saddle item twice.
Admission also checks that the taming item and saddles are declared
items and the deck's mover is declared, native and follows one of
the species' spawns with the deck's carry and clearance.

## SDK example

The mount is a field of the species row `world.creature` writes.

```ts
world.creature('horse', horseBody(), {
  species: {
    kind: 'horse', label: 'Horse', type: 'beast', aggressive: false, lockable: true,
    dims: horseDims, variants: [bay],
    mount: {
      gaits: { walk: 1.8, trot: 4.5, canter: 8.5, gallop: 13 },
      riders: 1, turn: 180, jump: 1.2,
      stamina: { most: 100, drain: 8, regen: 12 },
      tame: { hold: 3, item: 'apple' },
      release: { on: ['hit', 'water'], hook: 'horse.thrown' },
      saddles: [{ item: 'saddle.racing', speed: 0.15 }],
    },
  },
  size: 'large', clips, loops: ['idle', 'walk'], material: { family: 'pbr', vertexColours: true },
});
```

## JSON example

The body's look row (`horse.look`) lives in `look/materials`
(`rows.looks`); `world.creature` writes both.

```json
{
  "rows": {
    "species": [
      {
        "id": "horse", "kind": "horse", "label": "Horse",
        "aggressive": false, "lockable": true,
        "dims": { "bodyY": 1.4, "bodyHalfLen": 1, "bodyRadius": 0.4, "headRadius": 0.25, "legLen": 0.9, "feet": [], "halfWidth": 0.4 },
        "variants": [
          {
            "id": "bay", "label": "Bay", "rarity": "common", "weight": 1, "scale": [1, 1], "hp": 60,
            "mods": { "speed": 1, "chargeDist": 1, "damageTaken": 1, "chargeDamage": 0, "relentless": false }
          }
        ],
        "body": { "skeleton": "quadruped", "size": "large", "scale": 1, "look": "horse.look" },
        "mount": {
          "gaits": { "walk": 1.8, "trot": 4.5, "canter": 8.5, "gallop": 13 },
          "riders": 1,
          "turn": 180,
          "jump": 1.2,
          "stamina": { "most": 100, "drain": 8, "regen": 12 },
          "tame": { "hold": 3, "item": "apple" },
          "release": { "on": ["hit", "water"], "hook": "horse.thrown" },
          "indoors": false,
          "saddles": [{ "item": "saddle.racing", "speed": 0.15 }]
        }
      }
    ]
  }
}
```

## Live user

None of the pinned shards rides yet on this row: a grassland shard still rides
on its old `server/riding` hosts until HA17's engine step.
`shard-stranger` (not pinned) has a skeleton horse with a species
`mount`.
