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
- camp parts: `rank`, `scale` (or a `[min, max]` range), fixed
  `points` (one body each, with its own `yaw`, `variant`, `scale`,
  `seed`, `id`), a `brain` naming a `groups` controller whose
  `members` roster names the points' bodies, and `shelter.models` (library rows that shelter as a `roof` or
  `crown`) with `spread` (with models alone, `tags: []`).
- `limbPoses`: the limb pose service for the species it names.
- `schedule` (`{ states, scripted? }`): the body scheduler. Bodies
  think on the distance bands; a driven or scripted body (when
  `scripted`) or one in a listed state thinks every frame. It replaces
  a roster file's `hunt.bands`.
- a decision row bound `{camp: id}` runs once per body of the camp;
  one row per camp, and that camp has `brain: null`.

Refusals: an undeclared species, variant, brain, strike, mover,
volume, channel or flag; `night` beside `phase`; a weather band
outside its channel's range; a `water` band with no water body; a
camp without a `population`; rare chances over 1; camps whose least
bodies with no `when` overflow the `slots`; points that don't match
the count, leave the area, sit in a volume camp or overflow the
slots the earlier camps leave; a fixed body id taken twice; a camp's
`group` word against its controller's kind; a camp without points
joining a controller; two rows or a brain owning one camp; a limb
pose row whose bake or clips the pose service can't read.

An old roster moves onto camps without moving a body: each herd is a
camp with `points` (the old rows' places, yaws, variants and ids) and
a `brain` naming its herd controller, whose `members` keep the ids; an elite is a one-point camp
with a `rank`, `when` and `leash`, its program bound `{camp: id}`.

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
