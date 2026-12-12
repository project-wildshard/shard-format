# HOST-AUDIT W4: the quest.body-scripts delete (lane w4-readers)

HA19's smallest Driftwood piece, built ahead on `plan/w4-readers-d` (from main, 0.112.0), beside engine's
`plan/w4-readers` (the reader) and `plan/w4-readers-d` (the engine delete). Held, unpushed: this branch's push
gate typechecks engine origin/main, which still has the host's installer, and Driftwood r20 (the engine pin
and the production head) still names the row.

- `quest.body-scripts` was a row with no data: it only told the engine to run the shard-bound body scripts.
  Engine's reader now stands them from `sim/bodies` and a shard-bound `sim/scripts` row with bodies, at the
  host's old place, and Driftwood's `bodies` switch drops the row (tick-equal over the shrine journey, two
  fights and old saves both ways).
- The option leaves `NativeAssemblySchema`'s feature union, `server/quest`'s rows and the quest primitive's
  host list. Every later union option moves one index down, so the gate names 53 paths, each noFileChange.
- contract-users loses the host by hand; RUNTIME-CONTRACT regenerated; 40 native hosts.
- Lands after engine's delete (it refuses the host by name at load, typechecks on 0.111, 0.112 and this
  branch) and once a `bodies` Driftwood build is the pin and the production head; rule 11 replays the 27
  production heads first. Stacks with HA17's `riding.mounted` delete: both touch the union and the count.
