# Pine's King gets a ground fight's brain shape (lane pine-boss)

Pine's Antler King is the last fight on the engine's `boss.ground` host.
His law (modes, rings, lanterns, the lane charges, the thralls) moves
into a Pine module, as the Golden King's and the Titan's did, but his
fight stands on open ground and his choices stay his own decision row.
The 0.114 brain can't say that, so this adds, each gated so the King's
and the Titan's frames don't move: `presence` (the brain arms its own
encounter every step, by where the target is and the night), `decision`
(the fight drives its body's decision row), and the verbs `who` (an add
as the body verbs' body), `touch` (a strike row's contact from the body
or an add, with a ring's radius, a lane's ends or a point, or a bare
blow) and `player` (the soft wall's shove and clamp).

Local on plan/pine-boss: f114 owns the format releases, so it rides the
next one.

## pine-boss-2: a ground brain reads its thralls' heights

The engine's compare of Pine's King (old ground host against the brain)
found one number the frame lacked: a thrall's leaving view says where
it stands, its height included, and the ground under its x and z is
not where a body stands. A brain with `presence` now reads `add.h.y`
for its tracked adds, after the night, so the Titan's tracked riders
keep their frame.

## pine-boss-2: a memory slot holds a stream's state

Pine's own build was the first to parse the King's brain row through the
schema (the engine tests lend it), and it refused: his two seeded streams
start at a 32-bit state, past the memory's 1e6 bound. A slot's initial now
reaches any unsigned 32-bit value; the floor stays at -1e6.

## Add slots (pine-boss-2)

The module cap (nine sim modules a level, a real budget) left Pine no
room for the King's own module: Pine already ships nine. So the King
folds into Pine's life module, as Nalati's King folded into admission,
by `shares`. The joined frame overflowed 256 fields by 14: the 16 add
slots' `alive` and `hidden` were 32 of them, and the King calls three
thralls at most. A brain now says `slots` (all 16 unsaid, at least its
`track`), and its frame carries only those.
