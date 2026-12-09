# Quest table (G11, G17's races)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA19, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#the-quest-table-questsquests-host-audit-ha19-g11).

## What it is for

Steps, givers, goals and rewards live in one table; the logic a table
cannot say (a photo, a scan, a sabotage) is the shard's WASM on a
quest-bound decision row, which raises the flags the table reads.
Conditions read the world as well as flags: night, the tide, the
weather, whether the player rides.

## Its rows

Section `quests/quests`, `{ quests: {...} }` with `flags`, `quests`,
`triggers` and `dialogue`; HA19 adds the rest (`quest-table.ts`,
`@wildshard/format/questTable`).

- `world` on any condition: `night` or `phase`s, `weather` bands,
  `water` depth, `indoor`, `height`, `tide`, `mounted`, a `level`
  band, `layers`, `fighting`. A `done` may read the world alone.
- A step's `goal`: `need` events of a `kind` (`kill`, `collect`,
  `talk`, `reach`, `interact`, `event`) that `match` an id, maybe
  `where` these tags; it raises its `sets` flag, which `done` reads.
- A step's `fail`: a `when`, an `after` time limit or both, the
  flags it `sets`, and `retry`.
- A quest's `giver` (a `dialogue` row; until the engine reads it,
  pair it with a `startWhen` flag the dialogue raises); `events` (ids
  a WASM row signals, which an `event` goal counts); a `sense`
  trigger; a `weather` trigger (a weather row or its cell turns to a
  state) and a `weather.strike` trigger (a climate strike lands on
  the player).
- `happenings` (scheduled world events with a `beacon`, `won`,
  `lost` and `outcome`; a decision row with `binding: {happening: id}`
  runs while one does), `boards` (daily or weekly offers),
  `chapters`, `collections`.
- G17, in part: `races` (`start` and `stop` flags, a time `fact`, a
  `cap`, `laps`, `checkpoints`, `ride`, a `rival`). Records past the
  time fact and medals are not in the format yet.

Refusals: an undeclared flag anywhere, a `done` or `world` that reads
nothing, `night` beside `phase`, a fail with neither `when` nor
`after`, a goal flag another row also writes, a happening id equal to
a quest id. Admission adds the cross-section half: a declared day
clock, water body, channel, layer, species, item, interaction or
dialogue row for each read.

## SDK example

Quest rows go in through `extend`; the sharddev GUIDE's *An NPC with a
quest and loot* (Wren's Hives) is the full worked example.

```ts
}, {
  extend: (shard) => ({
    ...shard,
    quests: { ...shard.quests, flags, quests: [ford], triggers: [spotted] },
  }),
});
```

## JSON example

```json
{
  "quests": {
    "flags": ["ford.done", "wolves-done", "seen"],
    "quests": [
      {
        "id": "ford",
        "title": "The Ford",
        "completeFlag": "ford.done",
        "startWhen": { "world": { "phase": ["dawn", "day"] } },
        "steps": [
          {
            "id": "wolves",
            "objective": "Thin the wolves at the ford",
            "done": { "all": ["wolves-done"] },
            "goal": { "kind": "kill", "match": "wolf", "need": 3, "sets": "wolves-done" },
            "fail": { "after": 600, "retry": true }
          },
          {
            "id": "cross",
            "objective": "Cross the ford at night",
            "done": { "world": { "night": true, "mounted": true } }
          }
        ]
      }
    ],
    "triggers": [
      { "id": "spotted", "kind": "sense", "sense": "seen", "flag": "seen", "species": "wolf" }
    ],
    "dialogue": []
  }
}
```

## Live user

Every pinned shard declares `quests/quests` (engine pins). Brasscap's
Sheriff Brass chain (`brasscap.sheriff` dialogue, flag-only steps) is
a live table; the sharddev starter Mossgate's main chain and side
quests are its worked example (`generators/quests.ts`). No shard uses
HA19's world conditions, goals, fails or happenings yet: the engine's
quest reader refuses them until HA19's engine step.
