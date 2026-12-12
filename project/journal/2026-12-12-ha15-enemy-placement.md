# HA15: Driftwood's enemy placement file goes

> Written by: Claude (lane zones-small, HOST-AUDIT HA15).

Driftwood r22 (switch `unplace`, the camps stand the herds) is the engine pin and the production
head, and no other shard ever named `sim/enemy-placement.json`. So the family and its registered
name go. `EnemyPlacementsSchema` stays exported one release longer, because Driftwood's
`namedSchemas.ts` imports it. Engine reads the file nowhere since 8841d440e (its perch fixture
reads the volley from `actors/creatures`). The corpus over the 47 kept originals is still 47
valid (the DW r20 rollback copy included). The format gate and lock are unchanged. Contract users
were re-measured at engine 440147434 (the Z1 pins).
