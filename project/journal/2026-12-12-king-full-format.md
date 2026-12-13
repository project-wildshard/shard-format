# The King's three missing pieces, as format (HA18, lane king-full)

Jake said do the King's full board, so his modes leave the engine for
Nalati's own WASM. The old law does five things the decision host can't:
it steers every step, lands cuts in the step the attack crosses its hit
point, weighs each hit by where it landed, draws from the `ai` stream
every other brain shares, and owns a sand floor and moving rings and a
beam. So the format gains three generic pieces, all optional on a
`combat/encounters` row:

- `brain`: an in-step encounter brain, called by the encounter itself
  with lifecycle entries (`reset`, `intro`, `begin`, `phase`,
  `victory`, `update`) and the body's three (`think`, `act`, `hit`).
  The first draft rode the elite script's numeric host; reading it
  settled that it can't carry the King (32 inputs, 16 state slots, a
  round per query miss that would draw the `ai` stream too often). So
  the brain names an `actors/return-scripts` program and rides the
  return projection's v2 frame: memory and inputs are fields, memory's
  new values and the verbs are channels, and the borrowed RNG bank lends
  the shared Mulberry32 stream so his draws land in program order.
  Memory is host columns, so saves stay engine. `brainProgramErrors`
  checks the program row declares all of it, with output room for every
  memory slot and six channels a verb.
- `floor`: a square heightfield the brain piles and drains, raised by
  boxes and logs lying on it. The King's plinth, pedestal step and fallen
  beams are exactly that, so his floor heights stay equal by
  construction.
- `drive: 'brain'` on a hazard: the brain moves and grows a disc or ring
  each step; contact stays native (band, jump clearance, push, once,
  every or chance). `every` went optional only for these, which is the
  one review the gate names; no old file changes meaning.

Engine reads `row.every` as a number in `phases.ts`, so the engine half
lands first with a guard that typechecks on both formats.

Later (king-full-3): a floor's `log` takes an optional `sink`. Building
the engine's deformable floor against the King's room showed his fallen
beams lie 2 cm into the sand (their top is `2r - 0.02`); without the
sink the floor under a beam answers 2 cm high and the compare drifts.
A sink stays under the radius.

## A brain names its module row (king-full-5)

Putting the King's AssemblyScript module beside Nalati's other
programs showed 0.113's program check could never pass on a real
product: it looked up `actors/return-scripts` rows by `script.id` and
read their `v2` names, but a product ships module rows there (`id`,
`module`, `lane`, `pages`, `ioBytes`) with the names inside the frame.
A brain's frame is fixed by the brain itself, so `brainFrame` says it
(fields, the entries, channels, output room) and the check is that the
named row is a v2 project module compiled to that frame (its I/O bytes
are the frame's layout). The engine can stand the program from the
brain and the module row, so no program document has to ship. Still
open: Nalati already ships the eight modules a product may hold.

## A brain may share its module (king-full-5)

The eight-module cap guards the per-level instance budget (9 instances,
24 MB; the engine's ReturnProgram preflight enforces it), so the King
does not get a ninth module: his law folds into Nalati's admission
projection, the one module whose frame has room for his 144 fields and
214 channels under the 256-name cap. A folded frame is no longer the
brain's alone, so `brain.shares` names the module's other fields,
channels and signals and its output room; `brainFrame` joins them (a
name both read is one field) and the I/O bytes check runs on the join.
The coordinator made the fold call with Jake away.

## A brain-run encounter may name a runtime boss spawn (king-full-6)

Nalati's first real build with the King's `golden-king` row was refused
with "declared encounter actor": the King is no creature spawn, he is a
`runtime.spawns.bosses` row the room's own entry stands. Making him a
creature spawn would hand him to the creature host, a second owner. So an
encounter with a brain may name a runtime boss spawn instead; without a
brain it still may not.
