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
- Codex round 1 (read-only) found six problems. Fixed four: a clock's
  own `mode` was dropped when the look did not hold it; the
  `look.toon-day` detector missed a look naming only `cycleSeconds`;
  the docs offered the kit glyphs to declared UI, which refuses them;
  the test used a zone noun. The format gate's review entry for
  `sky.day` is 80eb3111. Left as it is: a held painted clock repaired
  at 0.109 stays a running row (the repair skips a filled
  `world/days`), under the same chain id as the fixed one written now.
  Today's products have an empty `world/days`, and a look keeping its
  clock reads its own. A shard that drops its clock rebuilds and gets
  the fixed row. Jake can decide whether that wants a new step id.
- Codex round 2: admission let through a look the engine then refuses
  at load. The toon rule now holds the row to what the toon dome
  draws (a running phase clock, a sun and moon path, one placed lit
  mesh of seven-number puffs, its curves), as `toonSkyOf` does.
  Driftwood's repaired row passes. The painted rule wants the preset's
  params to be the whole light (bounce, bounceLift, rim, floor). The
  docs name `ui/ui` widgets as taking the kit glyphs too.
- The push's src/format ratchet refused the two rules written inside
  paintedLook.ts and toonLook.ts (curly, magic numbers, exports order).
  They moved to look-day-rules.ts, written to the lint; the schema
  files keep only the optional fields.
- Codex round 3, the last, left open: the toon rule checks the row's
  shape, not every fit `toonSkyOf` and the engine's toon parse check
  (a single key, missing key channels, metered exposure, graph ids
  that differ from the look's, a zero puff size, a day share under
  0.001). Each is refused at load, by name. A row `ha6-day-sky` writes
  from the look always fits. Full admission would mean the format
  builds the toon sky from the row and parses it; that belongs with
  the D step, when the look's own day goes.
