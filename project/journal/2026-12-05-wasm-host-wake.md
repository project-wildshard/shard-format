# 2026-12-05 WASM-HOST H25: the wake event

- `wake` is v1/v2 event 20, beside `part.broken` (19), under the
  view-lane floor of 30. Jake's W27: a cell nobody stood in took no
  ticks, and on its next seat each subscribed sim binding hears once how
  many seconds it slept. Timers keep counting sim ticks; the script
  decides its own catch-up, and still reads no clock (W13).
- Opt-in by subscription: sharddev's v1 glue ends its event switch in
  `unreachable()`, so an unsubscribed kind would trap an old guest.
- Ships with the cutover's release (W16); engine matches the name until
  it takes this format.
