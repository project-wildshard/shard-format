# HA19/HA28: panels over the quest book (lane w2-nalati, sixth session)

Nalati's finds book (`bag.finds`, `quests/finds.json`) is the last thing keeping a quest-only finds file: as
`collections` the finds lost their drawn book (sections, icons, prize lines). The gap was never a widget kind: panels
already repeat over values. Three additive pieces close it: a `panel` row's `source: quests` (the engine serves the
table's collections and chapters to it), an `icon` on a template node (the engine's own icon, as its panels draw
theirs; a template had no way to put an SVG in), and a collection that pays nothing (Nalati's finds pay no reward, and
inventing one would change play). The engine draws a `quests` panel in the Bag: on its own tab when a tab row opens it,
else on the Finds tab, where a shard's finds were.

Codex round 1 found five things, four fixed here. The lock was stale and the gate wanted a reason for the template's
lazy getter moving (a node gained `icon`; every old template reads the same), now named. An `icon` took any value, so
`true` or `<svg/>` passed and an undeclared atlas cell slipped the `ui/ui` check: it now takes an icon name, a cell or
empty, and the names a panel's own data holds join the atlas check. Game glyphs (Nalati's wolf, eagle) stay names, as
the old finds file had them. The docs now say what a `quests` panel reads, and that `rewards: []` is allowed but still
required. The fifth, a deep expression overflowing a direct `safeParse`, is as old as `text` and `cls`: the section
reader's depth limit stops it first, so it is left.

Codex round 2: a `concat` icon could still spell an undeclared cell or markup from constant parts, so an icon takes no
`concat` now (Nalati's needs a lookup and a literal, nothing more). The walker moved beside the atlas check in
ui-widgets.ts, and the new lines keep to the lint ratchet and oxfmt.

Codex round 3, the last: the schema refused a `concat` icon but the `PanelTemplate` type still took one; the icon's
type is now its own (a name, a read, a choice or a lookup of names). The sky clock (b8ac53e) it read as additive, with
nothing in the format assuming the clock is there.
