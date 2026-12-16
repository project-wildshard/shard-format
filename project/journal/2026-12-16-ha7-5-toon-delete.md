# HA7 (lane ha7-5): delete look/toon (built, not applied)

After Driftwood's `looks` upload no served head names `look/toon`, so the
section kind goes: no registry row, no section type, no output field, no
engine host row (`world.updates` reads nothing now), and the
`look.toon-section` deprecation goes with it. The deleted-field mend
`ha7-delete-toon` fills the look rows from an old copy's section (as
`ha7-toon` does, no byte-fit check) and drops the section and its index
row. Gate not run: it needs breaks entries at its release.
