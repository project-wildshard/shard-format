# dw-books: Driftwood's book and displays get generic sections

HOST-AUDIT HA11 (G6), lane dw-books. Driftwood's two remaining book
names, `models/island-library` and `collections/displays`, are sections
the engine reads by a fixed name, so a folder family (ha11-books' way)
can't move them. They get generic siblings, `models/baked-blocks` and
`models/displays`, with the same rows. The quest continuation's
`collections` and the kit cards' `draws` may name either.

Why not `models/library` rows: the server reads `models/library`
(native assembly, camps, the sim), so putting a client-only baked book
in it would change what the server reads. W4.md's deeper design (a
library row `kind: 'baked'`, a `world/scenes` step that places a row
on a flag) stays open; these sections end the zone nouns first.

`runtime-contract.test.ts` was already red at the base: the earlier
folder families never rewrote the page. I added only my two rows; the
f114 cut runs `runtime-contract.ts write`.
