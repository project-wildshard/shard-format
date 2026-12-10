# HA17: the road rule and the sdk's early declaration check (lane w2-nalati, fourth session)

The first build of Nalati with its `ride` switch on was refused: `species nalati.horse mount: road tag road lays no
road`. The section was there (the shard emits `world/tags` with twelve road lines). The sdk reads a project's
declaration once before its output has emitted anything (`projectOutputContext` hands an empty map), and the road
rule read that empty map as "a file with sections and no `world/tags`".

First fix (6313692): an empty context means none for the road rule. Codex (read-only, round 1) found it weakens the
sdk's in-memory product admission, which can hand an empty map too (`admitShardfileFolder` then took a roads tag with
no `world/tags`), and that the camp volume and placed-tag readers trip on the same early parse. Reverted here: the
format keeps its reading (an empty map is a file with no sections), and the sdk's early parse passes `undefined`
instead (sdk lane branch plan/w2-sdk-nalati), the "no context" every reader already honours.
