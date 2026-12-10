# HA6: a painted sky may run on the world's day

Written by: Claude (agent), lane w2-nalati.

Nalati's sky is the forest-weather painted sky, and it ran its own hour clock beside the shard's `world/days` row: the
same numbers twice. The engine's painted look already falls back to the first days row (w2-generic,
`paintedNumbers`); the painted sky had no such way. One additive change: the painted sky's `clock` is optional, and the
engine runs that sky on the first days row's clock when it names none. A probe over Nalati's two clocks (32,004
readings from sixteen starts and the four pinned presets) reads the same hour, phase, day phase, sun elevation and
pause on both, once the days row carries `pauseOnPin`. Only a segment's progress differs, in the night the days row
splits at midnight, and nothing outside the clock reads it.
