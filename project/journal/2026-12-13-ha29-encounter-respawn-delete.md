# HA29 D: the encounter `respawn` is deleted (lane ha29-zones)

Brasscap r22 (engine pin 31d875c94) was the last engine pin or production head whose encounter named its own
`respawn`. Engine main has read only the `world/waypoints` respawn posts since 9ec3fc390. So the field leaves the
format:

- `EncountersSchema` drops `respawn` and the shard type drops it too.
- `PLACE_DEPRECATIONS` is empty, and the `combat.encounter-respawn` lock row is gone.
- `ha29-spawn-posts` still writes the posts from an old file. It now also drops each row's `respawn`, including one
  whose post the format refuses or one that would pass the cap; dropping only shrinks the file. The cap test for this
  step is its own test now, because past the cap the step still repairs.
- `boss-arena-rules` checks every encounter for its post. A post's bounds are the old field's bounds (a point inside
  the cell, a finite yaw), held locally now.
- `corpus/exports/brasscap-mesa` is re-exported from shard-brasscap a17ad30 (0.5.24, the r22 build, with posts). Its
  tree is engine's `test/fixtures/corpus/mesa` tree, and its one-way identity is recorded again.

The breaks file names both removed paths under `ha29-spawn-posts`. The gate still wants two things the bundled release
does: the format version raised past 0.1.0.6, and a corpus usage record fresher than 24 hours.
