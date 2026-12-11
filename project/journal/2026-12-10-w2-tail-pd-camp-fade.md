# A camp's return can fade (lane w2-tail-pd)

HOST-AUDIT HA15 moved spawn rows onto camps. One field didn't come across: a spawn row's `respawnWhen.fade`, the
seconds the fallen body fades once the return's conditions hold, before the new one stands. One live zone's practice
target returns 45 s after its death, once no player is within 30 m, after a 1.5 s fade. On its camp (0.110) it stands
1.5 s early, and the engine's return state (the `fades` it saves) differs from the row it replaced.

`camps[].respawn.fade` (0 to 60 s, the spawn row's bounds) says it. Additive: the gate names no breaking or review
change, and no file writes it yet. The engine maps it to the row's `respawnWhen.fade` (its own commit), and the zone
turns it on after the Wave 3 format and engine release.
