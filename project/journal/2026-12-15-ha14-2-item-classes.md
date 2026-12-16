# HA14-2: homes for Pine's held rows and Nine's grapple

Lane ha14-2 (Claude). Pine still ships `held/equipment`, `held/gear` and
`held/loadout` because their rows had no generic home. Now they do:

- a `launcher` held class (`items/held/launcher/<id>.json`): the crossbow's
  launcher rows and tuning, and optionally the held rig (hands, coat, the
  posing programs, the hand tool) that every held item is posed by;
- the `firearm` class takes a second form, a cartridge firearm's rows and
  tuning (the lever), beside Nalati's firearm page;
- the `grapple` class owns its schema (`heldGrappleDocument.ts`);
  `weapons/jian-row.json` now borrows it, not the other way round;
- the Explorer catalogue's `equipment` row may carry the gear cards;
- `combat/items` `loadout.ranged` carries the ranged loadout.

Each held class is checked by its own contract. All additive (0.118);
the old names stay until the HA14 delete. `held/equipment` and
`held/loadout` now project to JSON Schema, so they leave FP9's list.

The `lint:format` ratchet rises on the new files and by one
`max-dependencies` in items.ts; left for the cut, as ha19's were.

The two new modules have lock files of their own.
