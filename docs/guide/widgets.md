# HUD widgets (G25)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA28, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#hud-widgets-uiui-widgets-host-audit-ha28-g25).

## What it is for

A shard says which HUD widgets it has and what each shows; the engine
draws them all, with one look, layout and input on every screen. No
shard draws DOM: a shard's HUD logic runs in its scripts and writes
declared state fields, and widgets read them.

## Its rows

Section `ui/ui`, key `widgets` (up to 256 rows, beside the old `ui`
rows; `ui-widgets.ts`, `@wildshard/format/uiWidgets`).

- A binding is `{ state, scope }` (a declared `state/state` field the
  client can see) or `{ read }` (an engine value: `player.*`,
  `progress.*`, `clock.*`, `weather.*`, `quest.*`, `boss.*` ...;
  the list is `ENGINE_READS`).
- Widgets sit in a named `slot` (`HUD_SLOTS`: status, xp, mini,
  tracker, chip, banner, prompt ...): `meter` (a `value` against a
  `max`, a `tone`, a `show` rule), `readout` (`number`, `percent`,
  `time`, `clock`, `text`), `chip`, `badge` (one a shard), `purse`,
  `slotbar` (`items.slots` ids), `plate` (name plates for a `rank`),
  `banner` (an engine moment worded by a `ui/strings` key).
- Screens: `tab`, `panel` (HA19/HA28: `source: 'quests'` draws it
  over the quest book's collections and chapters), `mapLayer`, `setting` (its chosen id
  to a string field; optionally its `index` to a numeric `player`
  field and an option's `flag` to a quest flag, HA28).
- Look: `theme` (one: fonts, a palette, a panel `frame`) and `icons`
  (an atlas; any icon field names an engine glyph or
  `<atlas>:<cell>`, and a cell named in the row's own data must be
  one the atlas declares; a panel node's `icon` may also name a game
  library's glyph, and one it reads at draw time the engine draws
  empty when it knows no such icon).
- Touch: `verbs`, one row per movement mode.

Refusals: a binding to an undeclared field, a field of the wrong type
(a number for a meter, a bool for a `when`), a field the client cannot
see (a shared field not `public`, a player field `host`), an id shared
with a `ui` row, two badges or themes, an icon naming an undeclared
atlas cell, a banner key `ui/strings` does not admit.

## SDK example

`world.widget(row)`, in the order declared.

```ts
world.widget({ kind: 'meter', id: 'hud.heat', label: 'Heat', slot: 'status',
  value: { state: 'heat', scope: 'player' }, max: 100, tone: 'warn', show: 'change' });
world.widget({ kind: 'readout', id: 'hud.day', slot: 'mini', value: { read: 'clock.phase' },
  format: 'clock' });
world.widget({ kind: 'badge', id: 'hud.level', slot: 'xp' });
```

## JSON example

```json
{
  "widgets": [
    {
      "kind": "meter",
      "id": "hud.health",
      "label": "Health",
      "slot": "status",
      "value": { "read": "player.health" },
      "max": { "read": "player.health.max" }
    },
    {
      "kind": "readout",
      "id": "hud.day",
      "slot": "mini",
      "value": { "read": "clock.phase" },
      "format": "clock"
    },
    { "kind": "badge", "id": "hud.level", "slot": "xp" },
    { "kind": "purse", "id": "hud.purse", "currencies": ["coins"] }
  ]
}
```

## Live user

Every pinned shard declares `ui/ui` (engine pins); none carries
`widgets` yet. Migration `ha28-hud-rows` writes the day readout and
the menu tabs as widget rows from the old `hud.dayBadge` and
`bag.tabs` when a shard re-migrates.
