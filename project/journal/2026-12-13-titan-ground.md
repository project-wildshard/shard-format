# The brain asks the ground (titan-9)

The Titan's law reads the ground under the spear's point and under a
charging rider. A brain row couldn't say so: its frame had no
queries, so a module compiled with `Read.groundHeight` didn't match
the brain's frame bytes. `brain.ground: true` now puts
`queries: ['groundHeight']` in `brainFrame`, and the program check
sizes the frame's I/O with the query banks. No field, channel or
signal is spent: the Titan stays at 256/256 channels, and a brain
without `ground` (the King) keeps its frame byte for byte.
