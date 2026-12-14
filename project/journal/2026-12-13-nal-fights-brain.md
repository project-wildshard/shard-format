# 2026-12-13 nal-fights: the brain's 0.115 pieces for Nalati's timed and elite fights

Lane nal-fights (HOST-AUDIT HA18). Nalati's last two fights, the night patrol (timed encounters) and the elites, go
onto the in-step brain the way the King and the Titan did. Their format half rides the same 0.115 shape as Pine's
Antler King (pine-boss-2), on top of it:

- `body: { kind: 'none' }`: the night patrol has no body of its own, every rider is an add. It names no actor spawn.
- `day`: the day clock's phase as a field (`dayPhase`, its index in dawn, day, golden, dusk, night). The patrol rides
  in the phases its rows name; `night` (presence's 0 to 1) is a curve, not a phase.
- `wind`: `windX`, `windZ`. The eagle's stoop drifts on the wind.
- `variants`: the spawn variants the `add` verb stands by spot (a rider, the captain).
- `arrows`: riders loose arrows. `loose` asks the new `shot` entry (the seat in `hitX/Y/Z`) for its `aim`; the host
  flies the arrow and lands its contact. The aim reads the seat, which only the host's pose knows, so it is an entry
  and not a field.
- `seatView`, `lift`: a view at an add's seat (a rider's tear, its shot), a flyer's height.

Every piece is optional and its fields come after every earlier one's, so the King's, the Titan's and the Antler
King's frames are unchanged (tests). The body becomes a union whose first option is the old posed body.

Also: pine-boss-2's commits never met the src/format ratchet or the lock. The two 0.115 tests are split under the
function cap, their helpers lifted, `presenceFields` moved before its use, the lock rewritten (it also takes
presence, decision, slots and the u32 memory initial) and the format gate's review entries named.
