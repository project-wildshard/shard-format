# Creatures, camps and population (G8, G15's creature half)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA15, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#creatures-and-spawns-actorscreatures-host-audit-ha15-g8).
> The species row itself: [CREATURE-LAYERS.md](../CREATURE-LAYERS.md).

## What it is for

Who lives where, when they come out, how many attack at once and how
far they chase. A spawn row places one creature; a camp spreads a
seeded group of one species over an area; the population caps them
all and makes every attack wait a fixed least wind-up, so no fight is
timed off one viewer's camera.

## Its rows

Section `actors/creatures`, `{ creatures: {...} }` (`population.ts`,
`@wildshard/format/population`). Metres, seconds.

- `spawns`: one creature each (`species`, `variant`, `brain`,
  `strike`, `seed`, `scale`, `at`, `yaw`).
- `when` (spawn or camp): `night` or `phase`s (never both),
  `weather` bands on a channel, `water` depth, `indoor`, `height`,
  `flags` (`set`, `clear`), a `quest` stage.
- `population` (one): `seed`, `slots`, `windup.min` (required, over
  0 and at most 3 s), a default `leash`, and the attack `budget`
  (`attackers` 1 to 16, `bands`, `counts`, `kinds`, a waiting `ring`,
  `rouse`).
- `leash`: `radius` 1 to 500 and a `mode`, `return`, `guard` or
  `reset`, with `stretch` and `stall`.
- `camps` (up to 1,024): `species`, `variants`, `rare`, `count`
  (up to 256), `area` (a disc, a ring or a `world/tags` volume),
  `level`, `group` (`pack`, `herd`, `flock`), `shelter`, `respawn`,
  `leash`, `seed`, `tags`.
- `moves` (G15, the creature half): `walk`, `fly` (needs `flight`),
  `swim`, `burrow`, `breach`.

Refusals: an undeclared species, variant, brain, strike, mover,
volume, channel or flag; `night` beside `phase`; a weather band
outside its channel's range; a `water` band with no water body; a
camp without a `population`; rare chances over 1; camps whose least
bodies with no `when` overflow the `slots`.

## SDK example

`world.creature` makes the species, `world.spawnAt` places one,
`world.camp` and `world.population` spread and cap them.

```ts
world.creature('wolf', wolfBody(), { species: wolfSpecies, strikes: [bite.strike],
  size: 'medium', clips, loops: ['idle', 'walk'], material: { family: 'pbr', vertexColours: true } });
world.population({ seed: 42, slots: 64, windup: { min: 0.65 },
  budget: { attackers: 2, counts: ['melee', 'ranged'], ring: { inner: 6, outer: 10 } } });
world.camp({ id: 'ridge-wolves', species: 'wolf', variants: ['grey'],
  count: { min: 3, max: 5 }, area: { kind: 'ring', at: [10, -20], inner: 4, outer: 18 },
  group: 'pack', brain: null, strike: null, when: { night: true },
  leash: { radius: 30, mode: 'return', mend: 0.1 }, seed: 7, moves: ['walk', 'swim'] });
```

## JSON example

```json
{
  "creatures": {
    "brains": [],
    "groups": [],
    "spawns": [
      {
        "id": "owl", "species": "owl", "variant": "plain", "brain": null, "strike": null,
        "seed": 1, "scale": 1, "at": [0, 0, 0], "yaw": 0,
        "when": { "night": true }
      }
    ],
    "population": {
      "seed": 42,
      "slots": 64,
      "windup": { "min": 0.65 },
      "leash": { "radius": 25, "mode": "return", "mend": 0.1 },
      "budget": {
        "attackers": 2,
        "counts": ["melee", "ranged"],
        "ring": { "inner": 6, "outer": 10 }
      }
    },
    "camps": [
      {
        "id": "ridge-wolves",
        "species": "wolf",
        "variants": ["grey"],
        "count": { "min": 3, "max": 5 },
        "area": { "kind": "ring", "at": [10, -20], "inner": 4, "outer": 18 },
        "group": "pack",
        "brain": null,
        "strike": null,
        "when": { "night": true, "weather": [{ "channel": "fog", "min": 0.4 }] },
        "leash": { "radius": 30, "mode": "return", "mend": 0.1 },
        "seed": 7,
        "moves": ["walk", "swim"]
      }
    ]
  }
}
```

## Live user

Every pinned shard declares `actors/creatures` and `actors/species`
(engine pins). Brasscap's tin bandits are spawn rows with brains; the
sharddev starter Mossgate places its creatures with `world.creature`
and `world.spawnAt` (`generators/creatures.ts`). No shard
uses `population` or `camps` yet.
