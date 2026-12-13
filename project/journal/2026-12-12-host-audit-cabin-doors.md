# HOST-AUDIT HA12: a door is a winch mode (lane cabin-doors)

The cabin doors were the last reason the engine read `data/physics.generated.json`: `serverDoors.ts` took each
leaf's hinge matrix from it and swung the baked leaf itself. W4 asked whether the hinge winch should grow a door
form or a door host should exist; the coordinator's call (2026-12-12) was a new mode, so the hinge's identity and
every hinge user's proof stay as they are.

So `winch` gets `mode: 'door'` (`mover-door.ts`): seconds, angle, rearm radius, the world flag its side lives in,
and an optional `bar`. A door's identity is native only, the sha256 of "wildshard mover driver door v1". Its side
is a world flag on purpose: a live room already keeps each door as `door:<id>`, so a room's save from before the
switch already says which doors stand open, and the door just reads it.

The bar is J106's per-player gate. An interact trigger may carry `when`, a flag condition tested against the
presser's own books; `bar` is an exact baked box (a native quest gate's shape) that stands for every player
whose books fail it. Only a door's host reads `when` yet, so a non-door row naming one is refused, as is a bar
with no condition. All of it is additive: the variant goes last in the driver union so the gate sees one new
member, not a reshuffle, and the gate names no break.
