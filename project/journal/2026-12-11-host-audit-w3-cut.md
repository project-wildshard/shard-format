# HOST-AUDIT Wave 3: format 0.111 (lane w3-cut)

Wave 3's one format release (meta HOST-AUDIT "How we go fast" rule 1), cut as Wave 2's was (engine journal
`2026-12-10-host-audit-w2-cut-runbook.md`).

## What rides

`plan/w3-format-all` (a scratch clone, `tmp/w3-cut/format`) is main f540408f (0.110.0 plus the camp return `fade`,
7690984f) with `plan/w3-format` b4bbf0a4 and `plan/w3-format-shelter` 5abeff0a merged in. Neither merge conflicted.
Every `plan/w2-format-*` head was already inside the 0.110.0 squash, so none rides again.

- The D rows W3-DELETES calls free: HA28's old action names (`bolt.cycle`, `hover`), HA15's spawn `when.time`, HA18's
  arena `bounds`, each with its chain step and deprecation, and HA9's `population.shelter` host row.
- `rifle` and `tusk` are engine glyphs, which clears `items.icon-names` for the two zones no lane rebuilds.
- `HEADLESS_CONTEXT_SECTIONS` gains six sections, `world/waypoints` among them.
- The HA28 bag-tabs repair, revision 2 (every bag tab kept).

Left out: every D row a live head still names (`combat.encounter-respawn` until the two old zones are rebuilt, and the
"gens" rows). None of them is built on a branch yet.

## Checks

- `check:lock` matches. `check:format-gate` against v0.110.0: 65 changes, 29 breaking or review, all named in
  `breaks/0.1.0.6.json`.
- The -all head's push ran `pnpm check` (the engine typecheck and the one-way counters, with the engine and sdk roots
  named) green in 174 s.
- The chain moves `9f17f619` (27 steps) to `c8e69560` (24 steps): three steps go with their deletes. So the API moves
  first and its refresh writes `c8e69560` copies beside the old chain's.
- Engine `plan/w3-engine-all` linked to it: typecheck green, the cook records the same output at 1.42.0 (golden
  `6d3b86ff` unchanged), and production play is 27/27.
