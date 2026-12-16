# Pine elites 2: the `script` brain piece and the `elite` encounter piece (0.118)

Lane pine-elites-2, HOST-AUDIT HA18 and HA15. Pine's four elites run by
brains in their spawn-script guests' place. The 0.116 frame has no names
for some of the guests' reads, so the engine branch rides them on
fields these brains never answer. 0.118 names them:

- `brain.script`: twelve `script.*` fields after every earlier piece
  (strike clock, seed, last hit, target yaw, the caller's handle, the
  target's, its distance, and the program's clock, call, callYaw, dusk,
  night). With `bank: 'guest'` the brain draws its guest's own stream
  (the binding's v2 RNG continuation, algorithm 2) through the rng bank.
  No layout change, so an AS twin draws the guest's numbers.
- `elite` on the encounter row: a fight's def, kind, variant,
  observations, forces and modes, so `actors/elites` can go (the
  coordinator's choice of home for the delete).

Both are optional; an older row reads as before. For f114's cut.
