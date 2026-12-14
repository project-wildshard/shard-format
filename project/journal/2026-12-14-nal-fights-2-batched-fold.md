# A brain folds into a batched module (HA18, lane nal-fights-2)

The night patrol's brain has to live in Nalati's weather module: the level
already runs its nine sim instances, so a module of its own is out, and the
coordinator's call (Jake away) is to shrink the brain rather than raise caps.
Shrunk (10 verbs a call, the rider and line columns the host never reads packed
into one word each: 82 memory slots), the joined frame is 239 fields and 203
channels: it fits.

Two things in the format still refused it, both about weather being batched:

- The frame's I/O. Weather answers 16 batched requests a call
  (`batch: {requests: 16, rows: 4096}`), and a batched projection lays its
  I/O out differently. A brain's frame had no batch, so `brainProgramErrors`
  could never match the module's `ioBytes`. `shares` gains an optional
  `batch`, and `brainFrame` and the I/O check carry it.
- The output room. Four pages (the most) hold a room of only 102 at 16
  requests, and the old rule asked a shared module for
  min(128, memory + verbs x 6) = 128. The rule now asks for what a call
  really needs: the brain's memory, one verb and `again` (memory + 12).
  `again` carries the rest of the step's verbs into the same step, which the
  patrol's AS law already does (it writes only the memory that moved, then as
  many verbs as fit). Every room the old rule admitted still passes, so this
  widens.

Old brains name no batch, so their frames and bytes hold. Failing first: the new
test in encounter-brain.test.ts (the frame had no batch). The gate names both
changes under the existing 0.115 brain entries.
