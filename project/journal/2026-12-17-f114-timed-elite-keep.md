# 2026-12-17: the timed and elite kinds stay in 0.121

Lane f114-refit, for f114.

D25 (b7b592a5) deleted `timed.encounters`, `elite.construct` and
`elite.entry`. Nalati's on build still writes all three, from its
src/data/headlessAssembly.json, and engine 0.1.152 still reads them:

- clientPlan installs their client halves;
- the play entry takes its night owner from the timed entry;
- the server slots throw without their timed encounter and read its
  `sites`;
- the wind elite falls back to the two elite rows.

So 0.121.0 refused Nalati for kinds that its engine still needs.

The fix keeps the kinds, the way 321b2dc2 kept
quests/persistence.json:

- their plan schemas and types come back in their old union places,
  so no other union index moves;
- their feature sides come back: `windElite` for the two elite kinds,
  `slots` for the timed one;
- their primitive-table hosts come back;
- their runtime-host rows and contract users come back, and the
  runtime contract regenerates to the same doc;
- their six break entries go, since nothing breaks now.

`clientPlanKinds` is back to 48. The ratchet gets back clientPlan's
six id-length rows and one nested call, which D25 had taken off. The
locks are rewritten. The gate refuses only on the stale corpus clock.

`test:format`'s pinned-products check still lists the other kinds
deleted under Nalati r25's pin, but no longer these three.

A later row deletes the three kinds once Nalati stops writing them.
