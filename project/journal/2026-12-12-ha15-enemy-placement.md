# HA15: Driftwood's enemy placement file goes

> Written by: Claude (lane zones-small, HOST-AUDIT HA15).

Driftwood r22 (switch `unplace`, the camps stand the herds) is the engine pin and the production
head, and no other shard ever named `sim/enemy-placement.json`. So the family and its registered
name go. `EnemyPlacementsSchema` stays exported one release longer, because Driftwood's
`namedSchemas.ts` imports it. Engine reads the file nowhere since 8841d440e (its perch fixture
reads the volley from `actors/creatures`). The corpus over the 47 kept originals is still 47
valid (the DW r20 rollback copy included). The format gate and lock are unchanged. Contract users
were re-measured at engine 440147434 (the Z1 pins).

## Then HA18 and HA19 on the same branch

Driftwood 0.0.23 (round 2: panel, unwake, gulls, bodies) went to
production, so the chapter wake row (HA18) and `quest.body-scripts`
(HA19) lose their last user once it is also the engine pin. I stacked
w4-deletes' HA18 commits (without the bag.finds one beneath them,
which still waits on Nalati) and w4-readers' HA19 delete on top of
HA15, as `plan/z2-deletes-d`. Three conflicts came from 0.112 having
made the wake optional first; the delete side wins. The format gate
then wanted two breaks named again, without the bag.finds words, and
oxfmt wanted the shorter host lists on one line.
