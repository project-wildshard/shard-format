# HA15: a species row carries its sim record (lane ha15-3)

Nalati's encounters (the patrol's riders, the arena guest, the slots, the
wind elite) raise bodies the population never boots, and the engine read
their species record from the shard's own book, `actors/sheep.json`. The
species row already holds the kind, label, variants and body dims; what it
lacked was the sim record the hunt runs on (speeds, tuning, sounds, tick).
So the row takes `sim`, the species program's own row shape, optional and
checked to be its own kind raising only its own variants. Additive, 0.119.

The fixture lives in the test file: every non-test file under src/format is packaged.
