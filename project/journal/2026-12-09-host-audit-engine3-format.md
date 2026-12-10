# HOST-AUDIT engine lane 3, the format half: three rows the ports still lacked (2026-12-09)

Lane ha-engine3 closes the parity gaps blocking the camp and senses
ports. Three of them were format: things the engine still read from an
old file because the new rows had nowhere to say them. All additive,
one bulk release.

## What landed

- `schedule` on `actors/creatures` (HA15): `{ states, scripted? }`, the
  population body scheduler. Every creature body thinks on the
  distance bands; a driven body, a scripted body (when `scripted`) or
  one in a listed state thinks every frame; a hidden body is absent.
  It is exactly what a roster file's `hunt.bands` installed
  (`useNativeHuntBands`), which is why a camp shard still had to keep
  its roster file: the engine only took the scheduler from it. Up to
  32 states, each once. No rule ties it to camps: a shard of spawn
  rows may want the same clocks.
- `stealth.entry` needs no `player/stealth` (HA20). Nothing in format
  refused it; the requirement lived in engine's client plan table
  (`sections`), which `runtime-hosts.json` copies. Its `reads` are now
  empty and the `player/stealth` row's note says the old host reads it
  only with no `actors/senses`. The engine lane drops the section
  from its table. The `senses.stealth` deprecation still counts the
  kind: it goes at HA20's D step, the night and riding moving to
  their own rows.
- `crouchDisc` on `actors/senses` (HA20): `{ icon, label }`, the touch
  crouch disc the old stealth rows drew (`disc`, `discLabel`). It
  needs a crouch to toggle (a crouch cover row or a `stance` row);
  that check is new on the section, so the gate asked for a break
  entry: `noFileChange`, no 0.101.0 file had the field.

Format version stays 0.1.0.6 (nothing to migrate), so no corpus
fixture.
