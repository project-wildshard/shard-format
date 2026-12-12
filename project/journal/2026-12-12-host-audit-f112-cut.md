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
