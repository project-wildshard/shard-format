# HA15: the population table, home (4) (lane ha15-6)

Nalati's last two creature names were files only it ships: the page
wildlife rows (`actors/wildlife.json`: packs, herds, flocks, mountables,
foragers, relations, trample) and the habitat its population reads
(`sim/population-metadata.json`: trees, tops, ledges, the foragers'
continuation). No engine code opens either by name. Rows name them: the
camps' `herd.file`, an elite entry's `admission`, the bake's `owners`.

So for 0.119, all additive: both are folder families, as the look book
and the crowd body became. The table goes under `actors/populations/<id>`
and the habitat under `world/habitats/<id>`. Two families, not one file:
the page reads the table and the bake reads the habitat, and a single
file would make the page fetch the trees too.

The follow-up from ha15-5 rides along: the patrol host row's `actors`
(the species book) is optional, since a patrol whose rows carry
`directed` and whose look book carries `program` never opens it.
