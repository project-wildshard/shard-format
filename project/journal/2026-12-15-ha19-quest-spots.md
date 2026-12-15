# HA19 quest spots at world/tags points (lane pine-ship)

Pine's quest composition reads a spots file (`quests/native-spots.json`), and
Driftwood's reads another (`server/quest-spots.json`). Both are lists of
places with a role. HA19 wants them in the quest table, standing on
`world/tags` points, so the files can go with `quests.zone-files`.

The piece: `quests/quests` `spots`, each `{ id, role, kind?, place, prompt?,
label? }`. A role is one of the composition's own fields (a row, a person,
the board, the pickup, a signal, talk, sword, the cable's four ends), so the
platform keys on its own words and never on a zone's. Each place is a point
by id, as a spawn's `place` is, so the point's own numbers travel exactly
(no lift arithmetic, no float drift against the old file). A composition
row says `placed` and reads its `spots` read as that list.

Decided by recommendation: ids are separate from point ids (a person's id is
its kind word, a signal's its name), and the spots list has its own cap of
512, not the table's 64 (Pine alone has 56). Driftwood's reward pose (pitch,
phase), cable sag and row colliders are not here; they ride a later cut when
Driftwood ports.
