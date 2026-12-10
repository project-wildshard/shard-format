# HOST-AUDIT Wave 2 cut (lane w2-cut)

The cut runs format 0.110.0, the API move, engine v0.1.138 and sdk 0.10.8 from the integrated `-all` branches
(engine journal `2026-12-10-host-audit-w2-cut-runbook.md`).

## Step 0: the held clock gets its own step (`ha6-held-day`)

Codex's MUST from the integration round 2: w2-generic's change to `ha6-day-sky` writes `mode: 'fixed'` for a held
painted clock (`hold: true`), but the API chain id (`chainIdOf`) hashes only each step's id, `to`, `touches` and
`affects`. So the chain didn't move, the API kept its stored copies, and a copy repaired before 0.110 kept the running
row. `ha6-day-sky` never runs on it again, because `world/days` is filled.

- New same-version repair `ha6-held-day`, right after `ha6-day-sky`. It finds the `day` row that `ha6-day-sky`
  wrote for the held look's clock before 0.110: no `mode`, and otherwise byte-equal to `paintedRow(clock)`. It sets
  `mode: 'fixed'` when the file still fits the byte cap. A row the author changed, or one with its own mode, stays.
  On a fresh file `ha6-day-sky` already writes `fixed`, so the step does nothing (tested: both paths give the same
  bytes).
- The new id moves the chain. The API refresh writes new copies beside the old chain's (`chain_copies`), so live
  engines keep cooking.
- Its own file (`format-migration-day-held.ts`): `format-migration-day.ts` is at its line cap. It exports
  `paintedRow` and `DAY_ROW` for the step.
- Fixture `corpus/format-steps/ha6-held-day.json`, FE11 goldens rewritten, lock rewritten. The format gate against
  v0.109.0 is clean (36 changes, 3 named).
- Codex round 1 (read-only): a matching row is no proof the old step wrote it; it wrote only into an empty list,
  and only when its clock pick (keyed sky, then toon day, then painted) landed on the painted one. Now the step wants
  that same pick (`oldClock`, exported) on a held painted look and a lone `day` row. An author's own lone row that is
  byte for byte the old output can't be told apart; it becomes fixed too, which is what the held look says. Docs say so.
- Codex round 2 (the last): v0.109's step copied the clock's own `mode` (`running`, for one) into the row, so "no
  mode" missed a held clock whose mode was `running`. Now any mode but `fixed` on the byte-equal row. Nothing else
  serious.

## The cut (lane w2-cut)

- v0.110.0 was tagged at 1a1cd08c from the squash cd87b320 (tree equal to `plan/w2-format-all` 3474395e). It's on
  npm, and the merge-back is bb1336f4. Rode: pine d33710b0, nalati 41c93a74, driftwood e7773619, driftwood-2
  3f6f471c, generic d4ba87ee, weather ae63d266. The format gate names 43 breaking or review changes.
- The API moved to 0.110.0 (api-server v0.42.1), and the catalogue writes chain `9f17f619` copies beside 0.109's
  `60a64779`. Engine v0.1.138 and sdk v0.10.8 pin 0.110.0.
- Left for the next format release: anything pushed to a `plan/w2-format-*` branch after the heads above, and Wave 3's
  deletes.
