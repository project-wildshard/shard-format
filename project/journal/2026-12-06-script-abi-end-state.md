# 2026-12-06 Script ABI doc as the v2 end state (WASM-HOST H12)

- Third pass on `docs/SCRIPT-ABI.md` (lane opus-wasm-docs). The first two
  passes kept v1 as the main text with v2 bolted on; this one rewrites the
  front half as the end state, v2 only, so the post-H13 pass is deletion
  only: every v0 or v1 fact left is one sentence marked *Until H13*.
- New: a words table (one word per concept: region for a frame kind,
  block for a fuel charge unit), the lanes table, each host's fuel budget,
  decision rows' reads as misses answered in rounds, numeric modules,
  spawn scripts, return projections (`prepareBatch`, ground height), sim
  reads, and the server's stagger, seats, W26 budget, parity guard and ABI
  census. Event, read and command tables now list every id in
  `scriptAbiV1.ts` (body reads 20–26, `declaredFloor`, commands 17–28).
- Found while checking the code: a decision call's tick fuel is only its
  final round's spend; earlier rounds are not charged (engine
  `decision.ts`). Listed under Gaps.
- RUNTIME-CONTRACT section 5 now lists sections by lane.
