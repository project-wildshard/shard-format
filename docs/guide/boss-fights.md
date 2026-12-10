# Boss fights, arenas and tells (G10)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA18, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#boss-arena-tells-combatencounters-host-audit-ha18-g10).

## What it is for

Every fight is one encounter row: where its arena is, when it resets,
what a wipe keeps, its phases, hazards and rule modifiers. What the
boss decides (when to burrow, which tell to show, how the world bends
the fight) is the shard's own WASM on a decision row bound to the
encounter.

## Its rows

Section `combat/encounters`, `{ encounters: [...] }`; HA18's fields
are `boss-arena.ts` (`@wildshard/format/bossArena`). Metres, seconds.

- `arena.kind`: `volume` (a sphere at `at`, or a `world/tags` volume
  by `tags`), `interior` (a `world/pages` interior or cave `page`),
  `mover` (a native `world/movers` row; `at` in its frame) or `route`
  (2 to 64 tag points at `speed`, maybe a `loop`).
- `arena.reset`: `left` (every contender left) or `drawn` (the boss
  pulled past `leash`).
- `resume` after a wipe: `full`, `phase` or `keep` (for `keep` s);
  `persist`: `wounds` and `place`, kept in the world's save.
- `grace` (no damage during an intro), `windup` (at or above the
  population's least), `hazards` (`disc`, `ring` or tag `volume`
  striking `every` few seconds; a phase switches them on).
- A phase's `moves`: the declared strikes the boss uses from then on.
- `modifiers`: `rows` scaling `hp`, `damage`, `speed`, `windup`;
  `pick` of them per `key` (`daily`, `weekly`, `run`).
- `scripted: true`: the fight waits dormant until its own decision
  row begins it, never on a player entering or striking. A timed
  fight keeps its clock in that row's WASM. Format only so far: the
  engine's begin verb is HA18's engine step.

The decision row is a `sim/scripts` row: its ABI, events, reads and
commands are in
[SCRIPT-ABI.md](../SCRIPT-ABI.md#decision-rows-simscripts).

Refusals: an arena carrying another kind's field, a hazard strike or
phase move that is not declared, a wind-up below the population's,
`bounds` and `reset` that disagree, a scripted fight that is
`resident` or has no decision row naming its actor, an encounter that
names no `respawn` and not exactly one `world/waypoints` respawn post
(inside the respawn bounds) names it.

## SDK example

The encounter goes in through `extend`, its decision row through
`decisions`, its moves and spots beside them.

```ts
export default defineShard({ slug: 'barrow', name: 'Barrow' }, (world) => {
  world.spawnAt('warden-body', mound, { species: 'warden', variant: 'stone',
    brain: null, strike: null, seed: 1, scale: 1, rank: 'boss' });
}, {
  extend: (shard) => ({ ...shard, encounters: [warden] }),
  decisions: [{
    id: 'warden.decision', abi: '2.0', side: 'sim', source: 'behaviour/warden.as',
    binding: { encounter: 'warden' }, actors: { boss: 'warden-body' },
    strikes: { slam: 'warden.slam' }, on: ['start', 'timer', 'threshold', 'death'],
    reads: ['nearestPlayer', 'hpShare'], commands: ['strike', 'timer', 'encounter'],
    onFail: 'reset', timers: ['beat'], state: [], stateVersion: 1, params: { windup: 1.2 },
  }],
});
```

## JSON example

The encounter:

```json
{
  "encounters": [
    {
      "id": "warden",
      "entity": "warden-body",
      "kind": "boss",
      "panel": null,
      "name": "Warden",
      "title": "The Barrow Warden",
      "retry": "Try the Warden again",
      "arena": { "at": [0, 0, 0], "radius": 30, "kind": "volume", "reset": "left" },
      "intro": 2,
      "introShort": 1,
      "respawn": { "at": [0, 0, 20], "yaw": 0 },
      "phases": [
        { "at": 1, "name": "one", "caption": "It wakes", "speed": 3, "stopDistance": 2, "turnRate": 4 },
        {
          "at": 0.5, "name": "two", "caption": "It burns", "speed": 4, "stopDistance": 2, "turnRate": 4,
          "moves": ["warden.slam"], "hazards": ["fire"]
        }
      ],
      "resume": { "mode": "phase" },
      "persist": ["wounds"],
      "grace": 2,
      "windup": 0.6,
      "hazards": [
        { "id": "fire", "shape": "ring", "at": [0, 0, 0], "radius": 20, "inner": 15, "strike": "warden.burn", "every": 3 }
      ],
      "modifiers": {
        "rows": [{ "id": "thick-hide", "label": "Thick Hide", "hp": 1.33 }],
        "pick": 1,
        "key": "daily"
      },
      "scripted": true
    }
  ]
}
```

Its decision row, as the build writes it into `sim/scripts`:

```json
[
  {
    "id": "warden.decision",
    "abi": "2.0",
    "side": "sim",
    "module": "blobs/wasm/cd7cec8e6f0af1da47cc0daa3b47ffaad1803a4b5abd5159cfb812dd27759386.wasm",
    "source": "behaviour/warden.as",
    "binding": { "encounter": "warden" },
    "actors": { "boss": "warden-body" },
    "strikes": { "slam": "warden.slam" },
    "on": ["start", "timer", "threshold", "death"],
    "reads": ["nearestPlayer", "hpShare"],
    "commands": ["strike", "timer", "encounter"],
    "onFail": "reset",
    "timers": ["beat"],
    "state": [],
    "stateVersion": 1,
    "params": { "windup": 1.2 }
  }
]
```

## Live user

Every pinned shard declares `combat/encounters` (engine pins).
Brasscap's Dust Wyrm (`brasscap.wyrm`) is a live boss on a decision
row (`brasscap.wyrm.decision`, `behaviour/wyrm.as`) that burrows,
leaps and surfaces through `actors/moves` rows and `world/targets`
spots; it uses none of HA18's fields yet. The sharddev starter
Mossgate's Barrow Warden (`generators/fights.ts`,
`behaviour/warden.as`) is the worked SDK example. No shard has a
`scripted` fight yet.
