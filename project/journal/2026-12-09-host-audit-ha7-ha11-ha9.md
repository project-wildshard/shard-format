# HOST-AUDIT HA7, HA11, HA9: one look style, one model library, one weather (F steps)

Lane ha-format, Phase B, fourth session. Three schemas named for the
mechanic, each with a same-version J486 repair at 0.1.0.6, plus the
fixes the coordinator queued from ha-engine. One commit, because the
three share `shardSchema.ts`, the deprecation table, the chain, the
locks and the goldens, and this checkout has no hunk staging.

## What landed

- HA7 G5 (`look-style.ts`, `@wildshard/format/lookStyle`):
  `look/look` `look.style` (lighting preset or graph, masks, tone,
  screen states driven by reads, state or events, tiered costs, area
  overrides with a partial grade, the G27 image chain) and
  `look.fields` (G30 world fields). Graph ops `sceneMask` and
  `worldField` sit in their own table (`GRAPH_STYLE_OPS`,
  `@wildshard/format/graphStyleOps`), so `GRAPH_OPS`, which engine
  lowers in full, is unchanged. Repair `ha7-look-style` fills the
  style from `look/toon`, `look/painted` or the painterly page.
- HA11 G6 (`model-library.ts`, `@wildshard/format/modelLibrary`):
  section `models/library`. A row is a GLB or a card, with lods, a far
  card or impostor (grid and views), a shadow proxy, vertex channels,
  sockets, colliders, lights, camera fade, contact shadow, variants
  and shelter. Repair `ha11-model-library` fills it from a
  `models/island-library` book's whole-GLB draws and adds the index
  row.
- HA9 G3 (`weather-climate.ts`, `@wildshard/format/weatherClimate`):
  an optional `climate` on the plain `world/weather` row holds
  declared channels (sky keys, look inputs `weather.<id>`), values,
  odds, cells, holds, strikes, wind, lifts and cover (model shelter
  plus `world/tags` volumes, never the forest roof mask). Repair
  `ha9-weather-climate` moves the client plan's `weather.fields` onto
  it.
- Queued from ha-engine:
  - `legacyAmmoKind` maps a thrown weapon with no magazine flag to
    `single`, and the HA14 repair mends the `magazine` 0.92.0 wrote.
  - `ha28-action-names` is in the chain (engine 77922cb38 binds both
    names), with one byte-cap check across every renamed section.
  - The item, find and quest icon list takes an atlas cell (S81). An
    atlas cell is not counted as a fixed icon name.
- Fit: `fitsSourceBytes` now counts a new index row at its rebuilt
  size and checks the index itself. All three steps are `affects: []`:
  the engine reads none of it yet, so a cooked preparation stays good.
  Codex reproduced a prepared shard failing its second migration with
  `render`.

## Codex

- HA7: three rounds, all NO, nine then seven then four findings.
  Fixed:
  - colours kept exactly, with each legacy field's tuple length
  - packed graph files checked like inline ones
  - `GRAPH_OPS` left stable
  - area grade
  - per-tier ao, bloom and post-pass caps
  - state-name drives
  - preset and graph param names
  - the running day's keys
  - baked files as `files` hashes

  Final, quoted:

  > NO — The migration changes valid legacy rim values, and the
  > schema still has gaps in graph overrides and world fields.

  The rim values are fixed, with a test. Left open:
  - graph param types (names are checked; packed graphs are not)
  - a baked field's encoding and size against its file
  - `worldField` in post and fog stages
  - the style ops being admitted in every graph host, not only the
    style-aware ones (no older graph can hold them)
  - familyLooks and per-material presets
  - sea level, cloud time and wind left out of the toon preset
  - `look/post.json` and colour functions have no migration (Z
    rebuilds)
- HA11: two rounds, NO both times (six findings, then six). Fixed:
  - the fit gate
  - channel checks with no channels declared, on cards, and at width
  - each draw validated alone; colliding ids get suffixes, kept
    within 128 characters
  - far size, facing and impostor grid
  - proxy needs a GLB; sizes more than nothing
  - `affects: []`
  - the index row's real size
  - own catalogue entries only
  - surface-kind graphs
  - cards declare no channels

  Left open:
  - model files are not resolved against the product inventory (an
    asset admission step, E)
  - legacy channel aliases are not carried (no widths in the book)
  - packed material graphs are not read for channels

  Round 3 (the cap), final verdict, quoted:

  > NO — The repair can write an oversized index and can add the
  > library only on replay.

  Fixed (after the v0.93.0 cut): variant maps refuse lists and hidden
  keys, which are checked raw. A slot named `min`, `max`, `x0`, `x1`,
  `z0` or `z1` is refused, so a palette never reads as bounds.
  `ModelLibraryShapeSchema` keeps the shape in the lock.

  Left open, both in the shared migration code rather than HA11:
  - The fit gate leaves rows rebuilt earlier in the same pass at
    their old hash and byte widths. Codex measured an index of
    2,000,003 bytes after the HUD and HA11 repairs in one pass.
  - Same-version repair predicates run before deleted-field cleanup
    (`format-migrate.ts`), so a near-cap shard can take a second pass
    to gain its library.

  These two and HA9's pack growth make one fit-gate row: project every
  rebuilt index row and pack, after cleanup.
- HA9: round 1, quoted:

  > NO — The diff misses a known legacy weather user, admits
  > ambiguous weather state, and breaks schema export and migration
  > tests.

  Fixed:
  - at most one row carries a climate; look inputs come from it
  - a hold on a declared quest checks that quest's flags
  - an unconditional old step becomes the rest, and the steps after
    it are dropped
  - a listed index row counts at the cap's width
  - `constructor`/`prototype` refused as channel ids
  - positive strike and gust intervals, odds totals
  - `WEATHER_EVENTS` and the payload types
  - the atlas cell schema projects to JSON Schema
  - the action-names fixture moved to `corpus/format-steps`

  Left open:
  - Signal Dunes keeps `weather.fields` with no plain weather row. The
    repair leaves it alone, because seeding a row would change what
    the engine runs. Z adds the row, then the repair moves the fields.
  - An assembly failure mid-chain still counts as a fit (other steps
    lean on it).

  Round 2, quoted:

  > NO — HA9 can emit a shard that admission rejects, and the repair
  > can change which legacy weather step wins.

  Fixed (in a second commit): the repair writes nothing when any row
  already has a climate, or when the declared quest lacks the flags.
  Steps are read as the engine's evaluator reads them: a step that can
  never match is dropped, and a count of at least none always matches.
  Raw keys are checked before the record parse, so no `constructor` or
  `prototype` key disappears unseen. `WeatherClimateShapeSchema` is
  exported so the lock still sees the shape.

  Left open:
  - The fit gate does not count pack growth or member offsets in the
    rebuilt index. This is shared by every step; it needs its own row.
  - Atlas icons in `quests/finds.json` and `held/finishes` are not
    looked up against `ui/ui`. Finds is a blob, so the lookup belongs
    in folder admission.

  Round 3 (the cap), final verdict, quoted:

  > NO — The repair can modify a weather row that admission rejects,
  > and the climate schema still has validation gaps.

  Fixed:
  - the repair writes only when the weather rows still admit
  - value maps must be objects, never lists (a record turns a list
    into `{}`)
  - a hold without a state sets at least one channel
  - the raw key scan runs only on bounded plain JSON
  - a count of at least none is left out of the copied condition

  `cellBounds` reads any object holding `x0`, `x1`, `z0` and `z1` as
  a rectangle. Those four are no longer channel ids, so a value map
  never looks like one; the shared walk stays as it is.

## Needs

- E:
  - Read `look.style` and lower `sceneMask` and `worldField`, then
    merge `GRAPH_STYLE_OPS` into `GRAPH_OPS`.
  - Run the image chain and its tier rules, and re-measure the
    16-step loop cap on the rooms.
  - Read `models/library` (lods, far forms, proxies, sockets and
    colliders) and the model asset admission checks.
  - Read `climate`:
    - cells and curtains, holds, strikes as `weather:strike`
    - wind, lifts, the cover map from shelter and tag volumes
    - `weather.<id>` day bindings, channel sky keys
    - `weather:state`
  - Weather in the world-phase read (3f).
- Z:
  - Rebuild shards so the books, `look/post.json`, forest weather and
    program rows move to the new rows.
  - Rerun the migrations.
- D: delete the deprecated words once usage is zero.

## Release

v0.93.0 was cut from 87c6b5ec, so it carries HA7, HA11, HA9 through
round 3 and the queued fixes. Two fixes landed after the cut:
- HA11 r3: variant maps are checked raw
- HA9: the x0, x1, z0 and z1 channel ids are refused

After the merge-back the gate reads against v0.93.0, so both fixes
have `noFileChange` entries. No shard carries either section yet. They
ship in the next release.
