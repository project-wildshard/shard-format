# A wind brain names no declared actor (HA18, lane elites)

Nalati's wind elite, Qyran, flies by an in-step encounter brain (engine
plan/elites). His encounter row names him (`entity: qyran`), but his body is
the elite roster's: EliteCore stands it at his lair, as it always has. So the
row names no declared spawn, and the full loader refused it ("declared
encounter actor"). A `wind` brain is now exempt, as a posed body and a
bodiless brain already are. Without `wind`, the same row is still refused.

The yaw verb's doc line now says what its second argument does: `1` turns
the body's heading too (the engine has done so since plan/elites 9a32be637;
a flyer's steer reads its heading).

Rides 0.115 if it is not cut yet, else the next format cut (W4-titan.md's
f114 section has the note).
