# A packed photo needs no unpacked image

Lane camps-sky (HOST-AUDIT), 2026-12-12, on `plan/f112`.

Pine's `sky` switch writes its `world/days` row with the format's own
HA6 steps (`ha6-day-sky`, `ha6-sky-leftovers`), run on its keyed look.
Those steps name each photo's unpacked image and gain map from the
look's `keyFiles` (`/assets/<shard>/hdri/{id}.key.jpg`, `.gain.png`).
The shard never ships those: they are only its build's sources, and
the page draws the packed keys (`look/sky/*.bin`). So the art check
refused the build: `Missing shardfile asset ...key.jpg`.

Two roads. The steps could stop naming the pair, but a step's output
is what stored copies already hold, and the F112 cut must not move the
chain id; and `MigratingShard.mounts` holds only JSON mounts, so a step
can't know whether the images ship. Or the row names what the shard
ships: a packed photo (texels, horizon, `file` its packed key) leaves
`image` and `gain` out. The schema already admits that; this commit
says so on `SkyPhoto` and holds it in a test (the row is admitted, the
art check asks for nothing; the repaired row with the pair unmounted is
still refused). The shard's generator drops the pair; engine
`plan/f112` (same lane) draws a dome whose photos name no unpacked
image from its packed keys on every page.

No format behaviour changes: no step, schema or check moves.
