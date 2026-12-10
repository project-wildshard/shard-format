# HOST-AUDIT HA16: the format halves of the forest zone's blockers (lane ha-engine2)

The forest zone's port map (meta `support/host-audit/HA16-PINE-PORT-MAP.md`) ranks what keeps its
page life and quest views from leaving their engine hosts. Three of the top four need the format.
All three are additive and generic, with no migration.

## A trigger's toast (secret parity)

The page's quest views asked a chapter program every half second whether the player stood in a
hidden spot, and the server asked the same for every seat (engine `nativeSecret.ts`). A region
trigger with a `world.height` band already says that: its `when` takes the world part like every
quest condition. What it could not say was the line the finder sees. So every trigger kind now
takes `toast`, shown to the player whose flag it raises, the moment it rises. The flag stays the
server's; the toast is the page's. The achievement already counts the flags by prefix.

## Water a flag moves (the pool's level)

The forest zone lowers its beaver pool when a flag rises, client-only, through a drawn surface's
transition and a machine-wide live level the creek's points read. Nothing in the format could say
"this level follows that flag". Two small parts now do:

- A `states` driver's state may name the quest flags it stands on (`when`). Such a driver moves
  itself: to the last listed state whose flags hold, else back to `start` (`statesHeading`, one
  reading for every reader). The page reads its player's flags and the world's; the server only
  the world's, since its body is shared. So a per-player flag keeps the level a page view, as it
  was; a world flag moves it for everyone.
- A stream may give its live levels drivers (`drivers`), so the creek's pond moves on the
  same driver law instead of a page write. Entry clearance reads the highest such a driver lifts
  a level, as it already did for a body's driver.

The flags a water state names must be declared quest flags (a whole-file rule beside the quest
table's).

## A posed draw a view module can reach, with both its pose attributes

The forest zone's birds and hares draw through one posed library draw: one instanced mesh, two
four-wide pose attributes (`aAnim`, and a second carrying the model kind and two more lanes). A
view program could only reach a draw an owner lent or a world-assembly flock's, and a batch wrote
one attribute. So:

- `view.program` takes `draws`: posed libraries (a named product file, as a page draw names one)
  the program owns, `capacity` copies each, added to the scene and lent to its own batches by id.
- A batch takes `attributes` (one or two, not beside `attribute`). The lane record is unchanged
  in shape: per copy, the attributes' components in order, so its `itemSize` is their sum (at
  most 8), and the host splits them.

Not checked: that `library` names a file the product ships (the page draw's never was either);
the engine fails the program at build if it is missing.

The format gate counted 17 paths as breaking or for review. Two kinds are real but harmless: the
stream check and the batch checks now bound fields that are new here, so no existing file meets
them. The rest are the lock's dedupe moving the shared level number's canonical anchor to the new
stream drivers' tide, which reads as renames and new fields on tide and falls rows that did not
change. All are named in `breaks/0.1.0.6.json` with no file change.

## Codex round 1

No MUST. One SHOULD: a batch on one of the program's own draws could ask for more copies a frame
than the draw holds (a draw of 1, a batch of 4,096). The program now refuses that; a batch on a
draw an owner lends is still bounded by the engine at build, as before.

## Codex round 2, the release

Round 2 (over 6bbada4a..a476cbac, with the gate entries) found nothing: the breaks reasons hold,
the capacity fix is right. Two rounds, nothing open. Released as v0.105.0 from a476cbac. Not
pinned in engine: that is the release lane's.

## Seventh session: a timed harvest and attached scene steps (lane ha-engine2)

The forest zone's last two HA16 gaps with a format half.

- **A timed harvest.** The skinning beat was one zone's page hook. What any zone would want of it is a harvest that
  takes time: a species' `harvestTime` (`seconds`, `tool`, `keep`) makes the page hold the player that long before it
  asks for the drops, weapon stowed, the held tool shown, the body kept or faded after. A time needs drops, and a tool
  needs the held equipment. The page lends its view programs the hold (`harvest`: active, elapsed, seconds, the
  body's place, count), so the camera, the cuts and their sounds are the shard's own module.
- **An attached scene step.** The beaver pool's two meshes were published by a scene step that "the world never adds",
  then drawn by the quest views in their looks. `attach: true` makes a step a plain piece of the world: its root goes in
  the scene in its materials' looks, and each part it publishes is lent to the page's view programs as an `object`, so a
  `visible` channel reaches it. An explorer-only step can't be attached.

Both are additive. The gate named one review path, the scene section's pipe (a new check over the new field; the old
checks shift position): `breaks/0.1.0.6.json`, no file change.

Codex round 1: a MUST that the tool leaned on the deprecated one-shard `held/equipment` (it no longer requires it: the
page shows its held tool where the shard has one, and the engine holds with no tool otherwise; the tool's source moves
with the item templates), the published id of a repeated step's copy in the docs, and a product-admission test (the
rows, the older species contract, the drops rule, a refused time), which also put `harvestTime` on that contract.

Codex round 2: round 1 resolved; the species lookbook's metadata now omits `harvestTime` as it omits `harvest`. Then one
more: a view program lands up to 512 channels (was 256). The forest's ravens dim and fade a skinned carcass through two
visual fields on each slot of four 32-slot pools, 256 channels before the draw's glow.

Codex round 3 (the last): round 2 resolved but for the admission test, which now assembles an output whose
`actors/species` section carries a timed harvest with a tool and no held equipment (and refuses zero seconds). Its MUST
was on the channel cap: a reader before this one refuses 257 to 512 channels. That is every additive field's story (a
pinned engine reads its own format and refuses what it does not know), so a shard uses them once its engine pins this
format: the forest's rows stay held until then.

The push gate's lint ratchet refused the series as first written (a namespace import, untyped arrows, a function past
ten statements, unformatted files): the tests are split in two (timed harvest; attach and channels) and typed, the
"needs drops" rule is its own function, and the attach rule is one more clause of the step check (no new function,
the same breaks entry).
