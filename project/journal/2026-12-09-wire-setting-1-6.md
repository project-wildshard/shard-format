# Wire 1.6.0: the setting act (ha-engine3, HOST-AUDIT HA28)

- HA28's setting write-back lets a page's setting widget send its pick
  to the authority. Engine already speaks it on its legacy act codec
  (`messages.ts` `ACT_SETTING = 12`: the widget's id as text, the
  option's index as 8 bits), but `@wildshard/wire` 1.5 had no arm 12, so
  the page could not send it on the v1 wire.
- Act arm 12 `setting` (`since: 6`): `id` (text, up to 255 bytes) and
  `option` (u8), the legacy act's bytes. The coordinator's brief said a
  u8 widget id; the legacy act sends text, and matching it wins.
- Additive minor under the wire freeze (docs/wire.md: a minor adds an
  arm; no released id changes; a 1.5 reader skips the arm by its act
  table). `wire check` holds against `wire-v1.5.0`; the lock diff is the
  arm and `wireMinor` 6.
- Tests: the codec round-trips the arm, the bit-width refusal lists it,
  the baseline diff counts it, the hello example's act table is
  rewritten, and a new `act-setting` byte example pins its encoding.
  `version.d.mts` now declares the real version (it said 0.0.0).
- Codex read-only review: valid additive minor, encoding matches the
  legacy act; its two SHOULDs (a byte example, the version type) are in.
