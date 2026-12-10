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

## Second session: HA22 scenes and directors by id

- `registeredJson` admits `scenes/<id>.json` (not a placement) as a
  world scene and `directors/<id>.json` as a director document under
  one bounded id, as `world/scenes/` already was (w2-driftwood's
  5150396f, reverted in 982502d9, applied again). The platform family
  takes `directors/<id>.json` too; its `scenes/<id>` pattern was
  already there. The exact names stay until the D step deletes them.
- Codex's round 3 there reverted it because a director under a fresh
  id would admit and never run: the engine opened only
  `directors/main.json`. Now a row names it. `quest.composition`'s
  `director` is `true` (the default) or a `directors/<id>.json` name,
  in both the native plan and `server/quest`; a chapter's rows
  (`ChapterDirectorSchema`) take an optional `director`. The engine
  reads both loosely (engine main, `namedDirectorFile`), landed
  first so this branch's push typechecks it.
- The one break the gate names, `director` widening from a boolean,
  is a `noFileChange`: every old `true` or `false` still admits and
  still reads `directors/main.json`.
- The sdk's three tests that hold `scenes/cabins-phone-shadow-false.json`
  and `scenes/new-private.json` unregistered see them as scenes under
  this pattern; they change with the sdk's move to 0.110
  (`plan/w2-sdk-generic`). No built product ships either name.
- Proof (engine, format linked): both director users run with the
  director moved to `directors/finale.json` and named by the row,
  the default name refused; 1800 ticks equal every tick.
- Codex round 1 (read-only): a `server/quest` row could name a director
  the folder does not carry; folder admission now refuses it
  (`director-file`, beside `item-templates`, which is folder-only too).
  The fresh-name tests now admit a whole scene and director, not only
  refuse `{}`. Left as it is: a director document's own fit to the
  engine's loader (a named `module.file`, empty inline bytes, hashes
  that agree) is not checked here, under the old name or a new one;
  the engine refuses at load, by name. A chapter's rows name their
  director inside a named file, which folder admission does not read.
- Codex round 2: the streaming validator (the upload path) skipped the
  director check, and a native assembly feature or an inline chapter
  row could name a missing director too. One check now serves both
  validators through `checkWorldTargets`' product argument, and reads
  every `director` key that holds a `directors/<id>.json` file in
  `server/quest` and `server/native-assembly` (a director that is a key
  is no file). A new test runs the same product through both
  validators. Engine 344502ac9 (the reader) landed on main first.
- Codex round 3 (the last): the native assembly plan is a server-class
  file (`admission.server`), not a section, so its directors were never
  read. Both validators now check a server file's directors where they
  validate it (`checkServerFileDirectors`), and the two-validator test
  carries a plan naming a missing director. Left open, as agreed: rows
  in a named file, and a director document's own fit to the loader.
