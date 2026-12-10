# HOST-AUDIT Wave 2, lane w2-generic (format)

Branch `plan/w2-format-generic`, a scratch clone (the worktree cap is
full), additive only, for the one Wave 2 cut (0.110). HA29's optional
encounter `respawn` is w2-driftwood's (`plan/w2-format-driftwood`);
this lane's copy of it was dropped.

- HA28 icons: `sword`, `meat`, `hide`, `lever` and `glyph` join
  `ENGINE_GLYPHS`. Every built shard names one of them (Z-OTHERS: all
  nine), the engine already draws each for every shard (its kit icons
  install unconditionally), and none is a zone's noun, so a stock atlas
  would have been every shard baking the same sword. An atlas cell
  would also not have been pixel-equal: a cell draws through `<image>`,
  which loses the kit glyphs' `currentColor` tint. The zone nouns
  (tusk, seaglass, leopard, ...) stay deprecated for atlas cells.
