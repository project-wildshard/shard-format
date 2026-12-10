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

## Codex round 1 (2 MUST, 2 SHOULD) and what changed

- Fixed: a Python `replace` of the old "once its reader lands" tail
  hit three section notes, so `models/library` and `world/pages`
  claimed to read the crouch disc. Only `actors/senses` says so now.
- Fixed: the `player/stealth` note says an engine before the HA20
  senses gate (this lane's engine half) still lists the section for
  `stealth.entry` and refuses a plan without it.
- Fixed: the JSON schema export marks `schedule.states` `uniqueItems`
  (valibot refused duplicates, a plain JSON validator did not). The
  check is its own named action so the exporter can find it under
  isolated declarations.
- Held: sharddev's SDK writer has no `schedule` or `crouchDisc`
  setter and pins the old format. That is the S step (sharddev's
  lane); the rows pass through its creature writer as data already.

## Codex round 2 (1 SHOULD)

- Fixed: the author docs (SHARDFILE.md, the senses guide) said 0.102.0
  lets a plan drop `player/stealth`, but the round-1 engine warning
  lived only in a note the contract page leaves out for a section with
  named hosts. Both docs now say it needs an engine with the senses
  gate (after v0.1.134), and to keep the section until then.
