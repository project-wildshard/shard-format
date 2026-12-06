# WASM-HOST H8: the decision row is the sim row

- The coordinator's H8 ruling (2026-12-06): H8 builds on the decision
  row as the shard-owned sim row, 10 Hz by default, 30 Hz only with a
  written reason (W9), with input edges in its v2 frame.
- `tick: 30` is admitted only on an abi '2.0' row, and only with
  `tickReason`; a reason on any other rate is refused, so it cannot
  rot after the rate drops.
- `inputs: true` (abi '2.0' only) widens the decision frame by the
  player bank (8 seats, W28) and 32 input edges, so the row's contract
  ioBytes follows it. A row without it keeps today's frame, so every
  compiled module still admits.
