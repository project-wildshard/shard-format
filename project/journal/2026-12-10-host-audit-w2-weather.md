# HOST-AUDIT HA9 Wave 2: eased fields onto the one weather (lane w2-generic)

Branch `plan/w2-format-weather`, cut from `plan/w2-format-nalati`
(it edits the same weather files), held for the 0.110 cut. Two
zones' eased fields (one in the dunes, one in the fen) could not move
onto a climate: the repair found no plain row, a dotted field id
failed the channel grammar, the climate eased exponentially where the
field eased at a constant speed, and nothing on the page wrote the
channel where the emitters and the painted look read it.

- The repair now gives a file with no weather row one calm plain row
  (one state that follows itself, a day long, every built-in channel
  at 0) to carry the climate. A file with a program row is left
  alone: that row is its weather.
- A channel may ease linearly: `easing: 'linear'` with `ease` in units
  a second, as the old field's `rate` (a `seconds` ease is one unit
  over them). A linear channel must name its ease.
- A channel may name a `field`: a declared host `f64` shared state
  field it writes, which whatever follows that field reads (light
  emitters, painted looks, graphs). The shard rules hold it to a
  declared one and to one channel per field.
- A dotted field id becomes the channel id with dashes; the channel's
  `field` keeps the old name, so nothing that followed the field moves.
- The gate's three reviews (the channel's new check) are
  `noFileChange`: only a channel naming the new fields can fail them.
- The engine half (linear ease, a first-step snap of held values, the
  page writing `field`) is on engine `plan/w2-generic`.
- Codex round 1: the step names `revision: 2` (the chain id hashes
  it), so copies the first cut left are queued again; it repairs only
  when each channel's field is a declared host f64 field (else the
  copy would not admit) and never beside a program row; an empty
  `any` (no clause to the old table) is dropped from the hold; the old
  schema only ever admitted `rate`, so the `seconds` branch went. The
  corpus fixture declares its `dust` field.
