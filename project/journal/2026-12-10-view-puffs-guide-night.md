# HOST-AUDIT HA19, Wave 2: a view program's own puffs, a guide reads only the night (lane w2-pine)

The quest view host drew two puff pools: where a quest's lead stood and faded, and where the night spawn script said
"puff". The zone's own view module now draws them, so a view program needs puffs of its own: `view.program` `puffs`, each
`count` dome spheres in a `color` (above 1 glows, as the old pools did), hidden until the module shows one, lent to the
program's channels and transforms as objects `<id>.<n>`. The module places and scales each (an `object` transform),
shows it (`visible`) and writes its `uAlpha` and `uTime`, which is all the engine's own pool did each frame. No new channel
kind: the existing transform, visible and uniform channels drive them. Sixteen spheres a pool (the engine's own bound),
eight pools a program.

A guide (839e31d4) is drawn on each player's page, and a page reads one world part for it: the night, its sky's night past
half (the gate the old lead had). Rather than admit a `when` the page would read wrong (a tide, a layer, a fight), the
guide row now refuses any other world part. Both fields are new since 0.109, so the gate counts them as additions.

Ships in 0.110 (Wave 2). Engine half on engine `plan/w2-pine`.
