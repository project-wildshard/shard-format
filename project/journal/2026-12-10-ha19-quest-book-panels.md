# HA19/HA28: panels over the quest book (lane w2-nalati, sixth session)

Nalati's finds book (`bag.finds`, `quests/finds.json`) is the last thing keeping a quest-only finds file: as
`collections` the finds lost their drawn book (sections, icons, prize lines). The gap was never a widget kind: panels
already repeat over values. Three additive pieces close it: a `panel` row's `source: quests` (the engine serves the
table's collections and chapters to it), an `icon` on a template node (the engine's own icon, as its panels draw
theirs; a template had no way to put an SVG in), and a collection that pays nothing (Nalati's finds pay no reward, and
inventing one would change play). The engine draws a `quests` panel in the Bag: on its own tab when a tab row opens it,
else on the Finds tab, where a shard's finds were.
