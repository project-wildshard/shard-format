# ha7-3: colour functions go home to look.materials

Lane ha7-3 (Claude). HOST-AUDIT HA7's `look/colour-functions` (Nalati's olive
ground recolour) moves to a `look/look` `look.materials` graph entry of the
same id. A graph alone could not hold it: the function's `locals` and `layout`
fix the generated program text, so the entry takes an additive `lowering`
(`colour-lowering.ts`). The host's name and the sole param need no field.

Decision: a lowered entry stays inline in a built catalogue (D74's graph files
are for draw graphs). A migration cannot add a library file, so a file-only
entry would have left `ha7-colour-functions` unable to fill a stored copy.
The SDK's lowering must leave such an entry inline (sharddev change, see
W4-ha7.md "ha7-3").

`ha7-colour-functions` fills, never moves, at 0.1.0.6 like `ha7-look-style`;
the deprecation names it. `ha7-look-style` now says `affects: ['render']`:
the engine reads the style since plan/ha7-2.
