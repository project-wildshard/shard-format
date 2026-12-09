# HOST-AUDIT HA28: HUD widgets as rows, the engine draws them (F step)

Lane ha-format, Phase B, third session. G25's replacement half
(S65, S66 HUD parts, S72-S83; HUD.md sections 5-6): what a shard's HUD
said through fixed kinds, manifest words and zone-named actions, it
now says as `widgets` rows the engine draws in its own look.

## What landed

- `ui-widgets.ts` (`@wildshard/format/uiWidgets`): `widgets` beside
  `ui` in `ui/ui` (up to 256). Kinds: meter, readout, chip, badge,
  purse, slotbar, plate, banner (the HUD); tab, panel (S83, the
  quest-panel language under a generic name), mapLayer, setting (the
  screens); theme, icons (the look: palette, fonts, frame, atlases
  whose cells are `<atlas>:<cell>`); verbs (a movement mode's touch
  verbs, S78/S79). Bindings read a declared state field the client
  may see, of the right type, or a closed list of engine reads.
- The old five `ui` kinds stay; a marker gains `mark` and `when`, a
  boss panel `phases` and a `sub` line.
- Core actions `ammo.next` and `mode.toggle` (S82).
- Migration at 0.1.0.6: `ha28-hud-rows` (manifest `hud.dayBadge` and
  `bag.tabs` as widget rows; `bag.tabs` was a filter on the engine's
  own tabs, so the rows keep the engine's set and order).
  `ha28-action-names` (`bolt.cycle` and `hover` renamed wherever an
  action goes) is written and tested but held out of the chain: engine
  main still listens for the old names, so renaming data now would
  unbind them. It joins once engine binds both. Deprecated:
  `hud.day-badge`, `bag.tabs`, `input.bolt-cycle`, `input.hover`,
  `ui.quest-panels`, `items.hunters-eye`, `items.icon-names`.

## Why widgets are their own list

The first cut put the new kinds in `ui`. The push gate's engine
typecheck said no: engine's `mountDeclaredUi` takes the format's
`ShardUi` and hands every non-bag row to its HUD, so a widened union
breaks its types and would put unknown kinds in front of its runtime.
A separate `widgets` field leaves engine main untouched until E reads
it. The same gate also made HA14 keep `touch` required, and it keeps
S81 (item icons as atlas cells) out: engine's icon maps are typed by
the fixed names. That one is an E-then-F row.

## Codex

Round 1: NO, eleven findings (duplicate and alias tabs, a tool's
action left behind by the rename, collisions, text reads in meters,
private state, panel parser bypass, unbound verbs and slots, the
badge's bindings, the icon deprecation's aim). All fixed but the item
icon widening (engine types), atlas image checks and banner string
keys.

Round 2: NO, nine. The rename could burst the byte cap across
sections, made the chain non-idempotent, rewrote panel text, and,
worst, would unbind a live input on engine main; so it left the
chain. Bag tabs were a filter, not a list: fixed. Banner keys follow
`ui/strings`' grammar.

Round 3 (the cap), final verdict, quoted:

> NO — The HUD migration can change which bag tabs appear, and
> admission accepts widget references that cannot resolve.

Fixed from round 3: an empty pack gets no tab; an authored tab no
longer stops the fill; the day readout lands alone when the tabs
burst the cap; reserved string keys refused; slot ids as long as
`items.slots` allows.

Still open, listed for the next rows:

- Item, find and quest icons as atlas cells (S81): engine's icon maps
  first (E), then F widens the list.
- A banner's key and a `when` mode on a verb's input declaration are
  not cross-checked (ui/strings sits outside the Shardfile).
- Atlas image presence and cell bounds are not checked (compendium
  sketch hashes set that precedent).
- `below` on a text readout is admitted and meaningless.
- `quests/finds.json` is a blob `deprecationsUsed` cannot see, so its
  fixed icon names go unwarned.
- Before the rename joins the chain: one byte-cap check across all
  renamed sections, and the chain's idempotence with the day readout.

## Needs

- E: read `ui/ui` `widgets` (draw each kind; settings write their
  field), marker `mark`/`when`, boss `phases`/`sub`; bind `ammo.next`
  and `mode.toggle` (keep the old names until D); widen the icon maps
  to atlas cells so F can widen the item icon list (S81).
- Z: move `quests/panels.json` panels to `panel` rows, hunter's eye to
  a `setting`, zone icons to an `icons` atlas; rerun the migrations.
