# HA17: the road rule and the sdk's early declaration check (lane w2-nalati, fourth session)

The first build of Nalati with its `ride` switch on was refused: `species nalati.horse mount: road tag road lays no
road`. The section was there (the shard emits `world/tags` with twelve road lines). The sdk reads a project's
declaration once before its output has emitted anything (`projectOutputContext` hands an empty map), and the road
rule read that empty map as "a file with sections and no `world/tags`".

An empty context now means no context for the road rule: it judges at the product's admission, which holds every
emitted section. A check holding some section but no `world/tags` still refuses a roads tag. The cleaner fix is in the
sdk (its early context should be `undefined`, the worker's "no sections"); noted for its lane. The volume and place
readers keep their reading: none of them refuses a row on an absent section.
