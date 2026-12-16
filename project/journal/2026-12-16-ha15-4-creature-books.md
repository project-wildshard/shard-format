# HA15: the look book holds the bones (lane ha15-4)

Nalati's poses (the arena guest, the taming joints, the patrol's riders)
read two of its own files: the packed looks (`actors/species-looks.json`)
and, for each kind's contact joints, the packed skeleton bones inside its
species book (`actors/sheep.json`). Home (1) moved the species records to
the rows; the bones were the last thing the poses needed from the book.

So for 0.119, all additive: a look book may carry `skeletons` (each row's
`skeleton` name to its bones), it may live under `look/creature-books/<id>`
like the other folder families, and a species row names its book (`book`).
One skeleton per look row holds for every Nalati kind (checked on r24: ten
kinds, one packed skeleton each), the same call home (1) made for dims.
