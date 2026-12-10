# HOST-AUDIT HA18: an encounter's own wake and win flags (lane w2-driftwood, third session)

A chapter wake row (`quests/wake-boss.json`, read by the server's `quest.chapter` `wake`) did two things for a declared
boss fight: its wake cue summoned the fight (armed it, so a player in the arena starts it), and the fight's win filed
the row's death flag, cleared again once the body stood. The last session moved the wake into the boss's decision row
(`scripted` plus the begin verb), but a row calls at 10 Hz and its command lands on the next step, so the fight stood
2 to 7 ticks late: "plays unchanged" wants equal.

So the encounter row says it itself: `flags: { wake, won }`. `wake`: the fight waits dormant until the flag holds, then
arms on that step, and the usual start follows (a player in the arena, or its row's begin when scripted); `won`: raised
as it is won, cleared once its body stands again. The engine checks the wake flag inside the encounter's own step, so
there is no round trip at all: the same step the cue used to run in. At least one flag, never one flag for both.

Additive and optional; engine main never reads it, so the engine typecheck holds. No repair yet: a fight that declares
`flags` switches the chapter wake's summon and death flag off (engine `plan/w2-driftwood`), and Driftwood is the only
user; a `format-migration` that fills `flags` from a wake row can follow at the D step if an old upload needs it.

Codex round 1 (read-only): three MUSTs. A won flag now has one writer across the encounters (a second fight's body
standing again would clear the first's); the engine honours each flag apart (a wake-only row keeps the chapter's death
flag) and a scripted fight's begin waits for its wake flag. The SHOULD (check `wake` against declared flags) waits:
the only user's flags live in an old quest shape with no declared list.
