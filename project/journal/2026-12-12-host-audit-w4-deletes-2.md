# HOST-AUDIT W4: the riding.mounted delete (lane w4-deletes-2)

HA17's first D step, built ahead on `plan/w4-deletes-2` (from
`plan/f112` f6b56f8e), beside engine's branch of the same name. Held,
unpushed: the format's push gate typechecks engine origin/main, and
Nalati r14 (the engine pin and the production head) still names the
host.

- `riding.mounted` leaves `NativeAssemblySchema`'s feature union and
  the riding primitive's host list. Nalati's `ride` switch (ON on shard
  main since Wave 2) writes the horse's species `mount` instead, and
  the engine stands the declared mount where the host stood.
- Dropping a union option moves every later option's index down one,
  so the gate (against v0.111.0) flags 31 paths that are all the same
  rows one index lower. Each is named in `breaks/0.1.0.6.json` with
  noFileChange and the gate: no pin or production head names the host.
- contract-users loses the host by hand (it is re-measured by hand);
  RUNTIME-CONTRACT regenerated; the runtime-contract test counts 40
  native hosts.
- Lands only after engine's half (it refuses the host at load, so it
  typechecks on npm 0.111 and on this branch) and once Nalati's pin and
  production head are a `ride` build (r16 or later); rule 11 replays
  the 27 production heads first.
