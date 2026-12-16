# HA15: the body scheduler is already here (lane ha15)

Written by: Claude (agent), lane ha15.

The brief said HA15's last names wait on a body-scheduler row that does not exist. It does: `actors/creatures`
`schedule` (3be35432, 0.102) is the population body scheduler a roster file's `hunt.bands` carried, and the engine
stands it (`installBodySchedule`). So the lane adds no row. The `population.files` deprecation now names `schedule` as
the home of a roster's bands, so a shard reading the deprecation finds it (lock and breaks entry, no file change).

The delete of the names the zones' `creatures` switches free (`actors/roster.json`, `poses/monkey.json`,
`sim/returns.json`) is on `plan/ha15-delete`, not applied: it lands after Pine's and Driftwood's `creatures` uploads.
Notes, proofs and the census: meta `docs/plans-jake/support/host-audit/W4-ha15.md`.
