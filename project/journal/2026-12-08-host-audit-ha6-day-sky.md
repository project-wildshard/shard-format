# HOST-AUDIT HA6: one sky, one day clock (F step)

Lane ha-format, Phase B. G2 says a shard has one clock and one sky,
and every reader (the sun, the dome, fog, exposure, quests asking what
time it is) reads the same one. Today four shards keep their clock in
three look sections, each with its own shape, and Nalati keeps one in
a named world file.

## What landed

- The `world/days` row is the one clock and sky. It was already the
  home (the engine hands it straight to `DayCycle`), so everything new
  is optional on it: `mode` (running, fixed, scripted), `rate`,
  `ease`, `night`, a parametric sun and moon `path`, and `sky`.
- `sky` (`day-sky.ts`): a dome (gradient, graph, photo keys, toon),
  look keys in clock units, named keys from weather, area or mood
  blended over them, exposure (fixed or metered), sky objects (clouds,
  moons; scattered or placed), cloud shadow. Colours are hex or linear
  rgb; no renderer words.
- Rows: a schedule may start at any hour and run past midnight (Pine's
  runs 6 to 30), and a phase clock's points must stand in 0 to 1. The
  world phase is the engine's rule, now written down: an hour clock's
  schedule segment, a phase clock's hour through the fixed table.
- `ha6-day-sky`, a same-version repair, fills an empty `world/days`
  from `look/keyed-sky` (Pine), `look/toon` `sky.day` (Driftwood) or
  `look/painted` `look.clock` (Far Reach, Dunes). It never moves and
  writes only rows the format admits. The three are deprecated.
  Checked on the cached pins: all four migrate, and a second pass
  does nothing.

## Codex (HD12)

- Round 1: "NO — the repair skips two visible legacy clocks, loses
  inputs from the two skies it migrates, and can emit rows the format
  refuses." Fixed: the painted clocks (azimuth folded into a half
  turn), each key's photo, packed texels, horizon and gain map, the
  keyed sky's `cycleMinutes`, the toon dome graph and its 191 cloud
  puffs, fog near colour, cloud shadow, an admission check before
  writing, 128 keys, phase points in 0 to 1, schedules past 24.
- Round 2: "NO repair can throw on admitted legacy input, and photo
  references are unchecked." Fixed: the rows check's message re-parsed
  rows the schema had refused and threw (now it reads them safely, a
  fix for every row kind); photo keys must name declared photos; the
  docs state the engine's own phase rule.
- Round 3: "NO An admitted fixed phase pick produces a NaN clock
  hour." Fixed: `dayFraction` lies strictly between 0 and 1.
- Round 4: "NO clock picks still admit inconsistent endpoints, and the
  repair omits legacy time aliases." Fixed: a phase clock's start and
  picks stand below 1; the keyed sky's `?tod=` names (`phases`:
  sunrise, morning ...) move to a new `times` map. Not fixed: an hour
  pick of 24 (the bound predates HA6; the engine's director check
  refuses it) is left to the E step to wrap, noted below.

## Needs

- E: read `world/days` first (mode, rate, path, sky, times) before
  the look sections; derive the world phase as the docs say; wrap an
  hour pick of 24 to 0 before the director reads it.
- Z: Nalati's clock is in `world/forest-weather.json`, a named file
  the chain cannot reach; it moves to a `world/days` row when Nalati
  rebuilds. Pine and Driftwood rebuild on the generic sky before D.
