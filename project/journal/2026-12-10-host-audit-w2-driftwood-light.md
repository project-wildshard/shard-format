# HOST-AUDIT HA7: a toon look's light on the style (lane w2-driftwood)

The smallest HA7 piece for the toon zone. `ha7-look-style` already writes `look/toon`'s
`lighting` into `look/look` `style.lighting` as the `toon` preset (lift, rim, cloud shadow,
night), but the old row had to stay: the engine drew from it, and its id is shared by
identity. The engine keeps one uniform state per lighting id; the sky animates it, and the
held arms (`held/arms` look) and the streamed cover (`world.assembly` `streamed-cover` stage
rows) name the same id to follow it.

So three fields go optional at once: `look/toon` `lighting`, the held arms look's
`lighting` and a streamed cover row's `lighting`. A toon look naming none reads the preset,
which the engine admits under one id of its own (`look.style.toon`); arms and covers naming
none follow the look's light (its own, else the preset). `toonLightingRules` refuses the
shapes with nothing to follow, by name, mirroring lane w2-generic's `paintedLookRules`.
The preset carries no sea level or cloud clock: the engine's defaults are the -10000 and 0
every old row wrote.

The rule sits in its own file and its own line in `shardSchema.ts`, away from
w2-generic's hunks, so the integrate lane's merge stays clean.
