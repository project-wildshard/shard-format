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
- HA6 toon: `look/toon` `sky.day` and `sky.cycleSeconds` are optional
  when the first `world/days` row carries a toon sky with its curves
  (`toonDayRules`). The page's toon sky already draws the row over the
  look's day (`toonSkyOf`), so the two fields were only read where the
  row was missing; the engine half reads them loosely first. Lock
  refreshed here for the icons commit too (it missed `lock:write`).
- HA6/HA7 painted: `look/painted` `look.clock` and `look.light` are
  optional when `world/days` has a row and `look/look`
  `style.lighting` is the painted preset (`paintedLookRules`). The
  engine fills the section's numbers from those (`paintedRows.ts`); the
  light's GLSL names become the engine's own, since the preset carries
  none. `ha6-day-sky` now writes a held painted clock (`hold: true`,
  Dunes) as `mode: 'fixed'`: the row was a running clock before, so a
  server reading it would have run a day the look never did.
