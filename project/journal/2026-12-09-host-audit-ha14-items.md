# HOST-AUDIT HA14: item templates, the bow out of the engine (F step)

Lane ha-format, Phase B, third session. G7's format half: what an
item said through a weapon's name, a fixed slot union or a section of
one shard, it now says as template data in `combat/items`.

## What landed

- `item-template.ts` (`@wildshard/format/itemTemplate`): a declared
  equip-slot table (`slots`) and each row's `equip`; a row's `held`
  document, a named file `items/held/<class>/<id>.json` checked by its
  class (bow, firearm, blade, polearm, grapple) through the old
  one-shard file's contract; an upgrade track (`upgrades`); an ammo
  `kind` the HUD reads (`draw`, `single`, `magazine`); touch `verbs`
  (action, press, label, icon; at most seven) the engine places.
- Strike parts on every strike (combat strikes, creature strikes, an
  item's light and heavy): timed `effects` on hit (each names a
  declared timed economy effect), `pull` (target, self, lighter or
  both; mass from the species row), `reflects` / `reflectable`, and
  reserved `rules` (HD34: poise, dodge and perfect windows, openings,
  finishers). Species rows take `mass` and reserved `rules` (poise,
  weak points, damage cap, armour).
- Economy effects became a variant on `kind`: `permanent` as before,
  `timed` (HD38: seconds, tick, refresh renew/extend/add).
- `credit` (kill credit and environment kills) and `swept` (the
  `held/melee` policy) on the section.
- `ui-icons.ts`: an icon is an engine glyph or `<atlas>:<cell>`.
- `ha14-item-templates` (0.1.0.6 repair) fills ammo kinds, verbs as
  the old touch layout pressed them, slots and equip from the runtime
  owners, and `swept`; it adds `combat/items` for a lone
  `held/melee`, writes only what admits and fits the byte cap.
  Deprecated: ammo `magazine`, `touch`, owner slots, `held/melee`
  (mended), and the one-shard held sections and weapon files
  (`weapons/*.json`, `held/slots.json`), rebuilt by their shards.
- The economy effect variant reads as 36 field removals to the format
  gate (the permanent option keeps every field); named in
  `breaks/0.1.0.6.json`. FP28's family cap rose by the five held
  classes, falling back at the D step.

## Codex

Three rounds (the cap), all read-only from the shard-format checkout.

- Round 1: "NO — HA14 can skip admitted legacy data or produce a
  shard that fails admission." Eleven findings: a legacy magazine flag
  blocked the step, the byte cap, part-filled slots, a lone
  `held/melee`, verbs that changed gestures, `touch` still required,
  held files and hit effects unresolved, the held dispatcher catching
  binaries, `held/slots.json` uncounted, zone nouns in a comment. All
  fixed with tests.
- Round 2: "NO — Valid held references are rejected, and the
  migration can throw on an admitted shard." Nine: the held and effect
  checks moved to folder validation (`item-templates`, which sees file
  names and every section), the fit check measures the assembled file,
  verbs-only ammo says its kind, an empty envelope takes `swept`, each
  fill is kept on its own, three more legacy names counted, `add`
  stacking needs a max. One left by design: a non-JSON blob under a
  registered held name is refused like any registered name.
- Round 3 (final): "NO — HA14 can throw on an admitted legacy shard
  and accept strikes whose timed effects were never declared." Fixed
  before landing: the fit check holds the 100,000-node bound and
  checks each fill on its own; hit effects are read from strike
  sections and declarations only from economies; throwing keeps its
  tap and its charged throw; standalone equipment carries the verbs
  and ammo-kind check; hit effect ids take any economy id. Remaining,
  listed: strikes inside registered JSON blobs (`combat/room-entry`
  cuts) are not checked against economies (the blob validator sees no
  sections); item icons may name undeclared atlas cells until HA28's
  atlas rows land (next commit).

## The push gate said no twice

First the FE11 goldens lacked the new step (written from a clean copy
of the commit). Then engine main stopped typechecking: making `touch`
optional breaks its `EquipmentRow`. Lanes don't edit engine and
SKIP_ENGINE_TYPECHECK is off the table, so `touch` stays required
(deprecated) until the D step; `verbs` and `ammo.kind` are filled
beside it. A verbs-only row waits for engine to read verbs.

## Needs

- E: read `equipment.ui.ammo.kind` and `verbs` (and accept a row
  with no `touch`: the D step makes it optional), `slots`/`equip`, `items/held/`
  documents by class, strike `effects` (timed effects), `pull`,
  `reflects`, `credit`; the HD34 `rules` stay unread.
- Z: rebuild the weapon files as `items/held/<class>/` documents and
  the one-shard held sections as slots and equip.
- Jake: `script-view-returns.test.ts` fails locally only because
  `engine/out/driftwood-isle` predates 948b246; a fresh engine build
  clears it (the push gate's clean copy skips it).
