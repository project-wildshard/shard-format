# 0.120.0: the additive alone, then every delete in one cut

Lane f114, 2026-12-16. The coordinator split the deletes into two rounds
and asked me to decide whether round 2's additive could ride in round
1's cut, to save a train. Round 2's additive is dw-quest-rows' page
entry rows and enc-home's encounter stand rows.

I first built round 1's deletes with the additive picked on top. The
format side was fine. The engine side was not. enc-home's stands exist
on the deletes only inside patch 22, bundled with D31/D32's typing of
the fight hosts as the engine's own. Applying its main-based commits
under patches 01-20 conflicted in six files. Untangling patch 22 inside
a cut is risky work for no gain.

So the fold goes the other way, with the same count of two trains:

1. 0.120.0 is this branch: the additive alone, on main, picked from
   the lanes' own main-based commits (c1e1d7be, 39b4fc7e, 7ee159ae).
   One engine train goes with it (enc-home's and dw-quest-rows' engine
   commits on the 0.120.0 pin), plus the round-1 re-pins.
2. sdk 0.10.17, then the zones' round-2 switches (`entries`,
   `encounters`).
3. 0.121.0 is deletes-final as its lanes built it (D1-D32, engine
   patches 01-22), with the final train. That also keeps the
   coordinator's first order: every delete in one final train.

The stand rows had never been through oxfmt, and they raised the lint
ratchet by about 50 in two new files. I formatted the touched files.
The two new files get a file-level disable naming why, rather than a
rewrite of a lane's code inside a cut. Tidying them is a follow-up row.
In the test, the disable sits apart from the imports, because oxfmt's
import sort carries an attached comment along with the import.
