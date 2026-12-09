# Levels and XP (G19)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA30, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#levels-and-xp-playerlevels-host-audit-ha30-g19).

## What it is for

How far a player levels in this shard, how much XP each level costs,
what earns it, and how a foe's level reads against the player's (the
con colours on a name plate). Perks, respec and tiers are the saga's
later design, not this row's.

## Its rows

Section `player/levels`, one row (`player-levels.ts`,
`@wildshard/format/playerLevels`):

- `version: 1` and `top`, the highest level (2 to 100);
- `xp`: the XP to reach each level from 2 to `top`, counted from
  level 1, rising, one entry a level;
- `bands`: from `from` (the first at 1, rising) with a `label` and an
  optional `colour`;
- `con`: `diff` (the foe's level minus the player's, rising),
  `colour`, `label`;
- `sources`: `kind` (`kill`, `quest`, `find`, `gather`, `craft`,
  `daily`), `xp`, and optionally `scale: 'level'`.

Refusals: an `xp` list of the wrong length or not rising, bands that
do not start at 1, do not rise or pass `top`, con rows out of order.
Admission adds: a camp's level band and the attack budget's level
bands stay at or below `top`. HA30 also lets a catalogue good's and a
bag cosmetic's icon name a declared `ui/ui` atlas cell
(`<atlas>:<cell>`).

## SDK example

`world.levels(section)`, once.

```ts
world.levels({
  version: 1, top: 5, xp: [100, 250, 500, 900],
  bands: [{ id: 'novice', from: 1, label: 'Novice' }, { id: 'veteran', from: 4, label: 'Veteran' }],
  con: [{ diff: -3, colour: 0x808080, label: 'trivial' }, { diff: 0, colour: 0xffffff, label: 'even' },
    { diff: 3, colour: 0xff0000, label: 'deadly' }],
  sources: [{ kind: 'kill', xp: 10, scale: 'level' }, { kind: 'quest', xp: 100 }],
});
```

## JSON example

```json
{
  "version": 1,
  "top": 5,
  "xp": [100, 250, 500, 900],
  "bands": [
    { "id": "novice", "from": 1, "label": "Novice" },
    { "id": "veteran", "from": 4, "label": "Veteran", "colour": 16755200 }
  ],
  "con": [
    { "diff": -3, "colour": 8421504, "label": "trivial" },
    { "diff": 0, "colour": 16777215, "label": "even" },
    { "diff": 3, "colour": 16711680, "label": "deadly" }
  ],
  "sources": [
    { "kind": "kill", "xp": 10, "scale": "level" },
    { "kind": "quest", "xp": 100 }
  ]
}
```

## Live user

None yet: no pin declares `player/levels`, and no shard source calls
`world.levels`.
