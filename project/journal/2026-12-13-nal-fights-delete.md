# The patrol's and the elites' page kinds, deleted (HA18, not applied)

HA18 is done when `timed.encounters`, `elite.*` and `windElite` are
gone. This branch is that delete for the format, parked: the client
plan no longer knows `timed.encounters`, `elite.construct` or
`elite.entry`; their feature sides (`slots`, `windElite`) and their
primitive-table hosts go with them; the lock is rewritten, and the six
union breaks are named by their deprecation ids (`boss.timed`,
`boss.elite-entries`). Format tests pass (316 files).

It is not applied, and it cannot ride 0.115. The gate wants the
format version to rise past 0.1.0.6, so it rides the format after.
And Nalati still serves all three kinds on every live head (the
census in W4-nal-fights.md): it lands only when Nalati's patrol and
elites run as brains, and the client draws them without these kinds.
