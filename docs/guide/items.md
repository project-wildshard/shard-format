# Item templates and combat rules (G7, G31)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA14, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#item-templates-combatitems-host-audit-ha14-g7).

## What it is for

Every weapon and tool is one row in one template: which slot it
equips to, how it loads, which buttons it puts under the thumb, what
its hits do, and how it upgrades. A bow, a whip and a saddle differ
in their data, never in a section of their own.

## Its rows

Section `combat/items`, `{ items: {...} }`. What a row may say past
its base fields is `item-template.ts`
(`@wildshard/format/itemTemplate`).

- `slots` (section, 1 to 32): the shard's equip-slot table: `id`,
  `label`, `kind` (`hand`, `worn`, `charm`, `tool`, `ammo`, `mount`),
  `max` (1 to 16), `icon`. A row's `equip` names one.
- `held` (row): its held document, `items/held/<class>/<id>.json`,
  checked as a `bow`, `firearm`, `blade`, `polearm` or `grapple`.
- `upgrades` (row): tiers 1, 2, 3 ... in order, each a `label`,
  `needs` and stat `modifiers` (`attr`, `op`, `value`).
- `arms` (section): the held arms from the rows: a stable `id`,
  `slots` (a stable slot id per held item row), `registration`,
  `bindAt`, `pause`, the hands (`primary`, `rifle`, `secondary`,
  `extras`, `order`), `unlock` and `initial`, `mount`, `refills` and
  `upgrades`, what `held/slots.json` said.
- `equipment.ui.ammo.kind`: `draw`, `single` or `magazine`.
- `equipment.ui.verbs` (1 to 7): touch buttons, primary first, each
  an input `action` and a `press` (`tap`, `hold`, `toggle`, `draw`,
  `charge`).
- `credit` (section): a hit's causer keeps the kill for `seconds`,
  and with `environment` a fall or hazard death too.
- Every strike (an item's `light` and `heavy`, a `rows.strikes` row)
  takes `effects` (1 to 8 timed economy effects), `pull` (moves the
  `target`, `self`, the `lighter` or `both`), `reflects` and
  `reflectable`.
- G31, reserved for the combat engine (admitted and checked, not read
  yet): a strike's `rules` (`poise`, `dodge`, `opening`, `finisher`)
  and a species row's `rules` (`poise`, `weakPoints`, `damageCap`,
  `armour`).

Refusals: an `equip` naming no slot, a `held` path with no file in
the folder, upgrade tiers out of order, more than 7 verbs, an ammo
kind that disagrees with the legacy `touch`, an effect that is not a
declared `timed` effect, a dodge `perfect` window wider than its
`window`.

## SDK example

Item rows go in through `defineShard`'s `extend`; a held document
through `world.held(class, id, document)`.

```ts
export default defineShard({ slug: 'forge', name: 'Forge' }, (world) => {
  world.held('blade', 'cutlass', cutlassDocument);
}, {
  extend: (shard) => ({
    ...shard,
    items: { ...shard.items, rows: [cutlass],
      slots: [{ id: 'primary', label: 'Main hand', kind: 'hand', max: 1 }],
      credit: { seconds: 5, environment: true } },
  }),
});
```

## JSON example

```json
{
  "items": {
    "version": 1,
    "contexts": [],
    "rows": [
      {
        "id": "weapon.cutlass", "kind": "weapon", "family": "blade",
        "slot": "declared.weapon.cutlass", "context": "weapon.melee",
        "ui": { "name": "Cutlass", "icon": "sword", "swapIcon": "", "blurb": "A short curved blade." },
        "view": { "recipe": "r", "colour": "#aabbcc", "position": [0, 0, 0], "rotation": [0, 0, 0] },
        "hook": null,
        "equipment": {
          "id": "weapon.cutlass",
          "ui": {
            "name": "Cutlass", "icon": "sword", "swapIcon": "", "lockOn": true,
            "melee": true, "tracers": false, "touch": "melee",
            "verbs": [
              { "action": "attack", "press": "tap" },
              { "action": "heavy", "press": "charge" },
              { "action": "lock", "press": "toggle" }
            ]
          },
          "meta": { "name": "Cutlass", "icon": "sword", "blurb": "A short curved blade.", "category": "melee" }
        },
        "light": { "id": "cutlass.light", "damage": 10, "cooldown": 0.5, "range": 2, "width": 1, "tags": [], "effect": null },
        "heavy": {
          "id": "cutlass.heavy", "damage": 18, "cooldown": 0.9, "range": 2, "width": 1, "tags": [], "effect": null,
          "pull": { "moves": "lighter", "speed": 12, "stop": 1.5, "seconds": 0.6, "mass": 400 },
          "rules": { "poise": 30, "dodge": { "window": 0.3, "perfect": 0.1 }, "finisher": { "below": 0.2 } }
        },
        "charge": 0.5,
        "equip": "primary",
        "upgrades": [
          { "tier": 1, "label": "upgrade.cutlass.1", "modifiers": [{ "attr": "damage", "op": "mul", "value": 1.1 }] }
        ]
      }
    ],
    "loadout": { "primary": "weapon.cutlass", "secondary": null, "tools": [] },
    "slots": [{ "id": "primary", "label": "Main hand", "kind": "hand", "max": 1 }],
    "credit": { "seconds": 5, "environment": true }
  }
}
```

## Live user

Every pinned shard declares `combat/items` (engine pins). The mesa shard's
lever-action rifle (`weapon.<shard>-lever`) is a live row, but uses
none of the HA14 fields yet: migration `ha14-item-templates` fills
`slots`, `equip`, ammo `kind` and `verbs` when a shard re-migrates.
The G31 `rules` have no user yet.
