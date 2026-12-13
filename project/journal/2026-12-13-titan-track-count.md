# The Titan's frame, counted on the real rows (HA18, titan-2)

The design counted about 159 memory slots for the Titan and a frame
with one name to spare. Laid out from Nalati's built rows (engine
`titanLawBrain`), it is 165: each projected state keeps a decision
accumulator beside its state, and the clocks' state has an `elapsed`
of its own, so they get their own names. At 165 the frame broke twice:
all sixteen add slots' positions took the fields to 262, and 16 verbs
the channels to 261.

So `track` is now a count, the first n add slots (the Titan has three
riders, not sixteen), and his row writes at most 15 verbs a call: 236
fields, 255 channels. Unreleased (0.114), so no break to name.
