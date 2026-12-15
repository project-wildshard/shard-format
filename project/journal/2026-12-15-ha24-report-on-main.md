# HA24's report, brought onto main

Lane ha24, 2026-12-15.

`ha24-report.ts` sat on `plan/w4-format` since 12-11. It now comes onto
main 0.116.0 as it was, with two fixes. With no `--fresh`, the engine
path given first was skipped (its index is 0, and `freshAt + 1` is 0
when `--fresh` is absent), so the tool fell back to a path that does
not exist. And the fixture family `world/floor.json` is no family any
more, so the test uses `world/water.json`.

On engine `76f56fd73` (main, 27 pins) it finds 108 names left plus 5
KEEP candidates (119 plus 6 on `bc7d86bdc`): Nalati 62, Pine 22,
Driftwood 20, Nine 4. `world/tags` left the KEEP list. The ceilings
stay at 27 and 67 while f114's trains move the pins.
