# 2026-12-05 WASM-HOST H2c: price v2 regions by their longest path

- H2b read v2's region precharge billing up to 4.18x what a call ran on
  the hot path: a region paid every instruction it held, so an if/else
  or a switch paid for all its arms.
- `v2PathCosts` prices each region (the body, each loop body) at its
  longest path instead: no new charge, same places, and a call that
  takes one arm can run no more than the path. Admission now takes a
  charge at least that price, so H0-priced modules still admit.
- Split regions with a size floor were read first (engine
  `wasm-fuel-ratio`): ratio fell but charges per 1,000 instructions
  rose from ~3 to 6-45 at every floor, so they were dropped.
- sharddev's `v2Fuel.ts` charges `v2PathCosts` once engine admits them,
  in the cutover's release (W16): engine takes this format first.
- Main went red on the format ratchet: `v2PathCosts` raised
  scriptFuelV2.ts's counts and the new test was unformatted. It moved to
  `script-fuel-path-v2.ts` (exported `./scriptFuelPathV2`) with a header
  naming the rules its walk keeps; scriptFuelV2.ts is back at baseline.
- Longest paths alone left two Nalati views at 12.6x and 6.2x: their
  loop bodies hold many `if` arms with no `else` that a frame skips. So
  a split region (an `if` or `else` arm, after a `br_if`, the join after
  an `end`) may carry its own charge; admission reads the split points
  from the charges. sharddev picks splits whose own longest path is at
  least `V2_SPLIT_FLOORS` of its lane: 136 for views, 512 for sims and
  projections, where lower floors added charges past twice today's.
- The view floor moved from 128 to 136: at 128 Nine's view charged
  13.4 per 1,000 instructions against 6.0 today (2.2x); at 136 it reads
  12.0 (2.0x) while every view stays at most 1.96x at p99. 144 and up
  leave Nalati's e3410221 at 6.05x.
