# HOST-AUDIT R2: format 0.112 integrated (lane f112-cut)

R2's format is one bulk: `plan/f112` (f6b56f8e: HA19 panel parts and
place guides, HA11 `world/native-collision`), the held HA19 `wake`
optional (86ccfafd), the packed sky photo (camps-sky 766660e) and
HA12's floor and HA13's mover view (w4-renderer c59f8b1f and
9c57d8b0, the final versions lane w4-renderer-2 handed over).
Cherry-picked onto `plan/f112` in a fresh clone; no conflict, the
breaks file took every entry.

Together they rose above the src/format lint ratchet in two files:
the packed-photo test (two lowercase comments, one long test, a
point-free `.map`, two shallow-readonly params) and the cull's
`cells.pad` (a bare `0`). Fixed in the code, not the baseline; the
lock does not move.

The HA17 and HA18/HA19 deletes (w4-deletes) stay out: they wait on
uploads that stop naming the old rows (J486's gate).

## Released

Main 058c628 (one squash, tree equal to `plan/f112-cut`), tag v0.112.0
at 43985ff8 (release branch `ci` 48986873433), npm 0.112.0 (publish
run 48989255113), merged back. The push gate's engine typecheck read
engine main 05b629240, which already reads every new field. The chain
id does not move: `chainIdOf` is `c8e69560` (24 steps) on 0.111.0 and
0.112.0, so the API (v0.42.3) needs no new copies.
