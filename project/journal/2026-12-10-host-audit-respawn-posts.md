# 2026-12-10: an encounter may retry at its post

> Written by: Claude (w2-driftwood, HOST-AUDIT Wave 2, for format 0.110). State: on plan/w2-format-driftwood, not
> released; it pushes once engine `plan/w2-driftwood` (which reads the field loosely) is on engine main, because this
> repo's pre-push typechecks engine main against the format.

Wave 2's Z step makes a shard write the generic rows itself and drop the old names. HA29's could not be dropped: a
`combat/encounters` row's `respawn` was required, though `combat.encounter-respawn` deprecates it and the
`ha29-spawn-posts` repair already writes a `world/waypoints` respawn post naming the encounter. It is optional now. A
file that ships an encounter with no `respawn` must post one for it (`wholeProductRespawnRules`): on a whole product's
assembly (`outputIndex`, beside the scripted-fight rule) and on a source parsed with its `world/waypoints`. The engine
retries the fight there (`postedEncounters`).

It loosens a check, so every file admitted before still admits (format gate: 0 breaking).

Codex review, round 1 (read-only): the source parse now runs the post check too; the waypoints and boss-fight guides
and SHARDFILE.md said every encounter's `respawn` becomes a post. Its sea `waves` findings went with that half: a sea
says its swell beside `waves: false` today (the flag's deprecation counts `waves: true`), so making `waves` optional
waits for the D step, which deletes the field.

Codex review, round 2 (read-only): a post outside `respawn`'s `[-250, 250]` bounds was admitted, then failed the
engine's reparse; two posts naming one encounter let post order choose the retry. Both are refused now. The rule runs
twice on a product that ships its waypoints (source parse and assembly); a refusal stops at the first, so no double
message.

## HA22: scenes and directors by id

`registeredJsonContract` admits `scenes/<id>.json` (not a placement) as a world scene and `directors/<id>.json` as a
director document under any bounded id, as `world/scenes/` already was: the Z step's note that Driftwood's eleven
`scenes/*` and `directors/main` "already hold generic schemas" is now true of the names too. The exact names stay in the
table until the D step deletes them (format gate: 0 breaking). Proof: each of Driftwood's twelve files (built off, sdk
linked) admits under a fresh id, by the same contract, as under its fixed name. No shard change. Same push hold as above.
