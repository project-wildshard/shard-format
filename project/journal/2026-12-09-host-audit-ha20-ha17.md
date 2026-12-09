# HOST-AUDIT: HA20 senses and stealth, HA17 mounts

Lane ha-format, Phase C, the first two F steps, after v0.94.0. Both
are rows any zone switches on by species, with no zone field. One
commit, because they share the rules file, the deprecation table and
the section registry.

## HA20 G14 senses and stealth

What a species senses stays on its species row's `senses` (notice,
sight, hearing by stance, reveal). HA20 adds optional `alert` and
`lose` timers, `behind`, a `height` gap and `light` there; the first
draft put them in a new section, which Codex r1 caught as a second
home for the same data.

`actors/senses` (`senses.ts`) holds only the world's half:

- `cover`: a field, a shadow or a volume, made of `world/tags` tags,
  with a notice distance. It hides a crouched or a still player,
  never a mounted or aboard one, nor one in its own `except` states
  (sprinting, striking). This is Nalati's tall grass with no grass or
  riding words;
- `stance`: the crouch and sprint scales;
- `noise`: rows with a radius and a fade;
- `ambush`: damage and crit on an unaware foe;
- `safe`: volumes that bar or push foes, per layer, with a grace and a
  weather flag. A safe volume and a volume cover row need a declared
  volume that carries one of their tags;
- `talk.grace`: no damage while a talk line plays.

A safe volume is a motion barrier (coverage r2), so the creature host
enforces it, not the senses. The engine emits `senses.noticed`,
`senses.seen` and `senses.lost`. What being seen costs stays in the
zone's quest rows or WASM.

## HA17 G9 mounts

The species row already had a `mount` (seat socket, gaits, fly), and
it is the switch. HA17 adds optional fields to it
(`creature-mount-ride.ts`):

- `riders`, `turn`, `jump` and `stamina`;
- `tame`: a hold, an item and a calm time;
- `release`: what else hands the rider's body back (hit, fall,
  water), and the `hook` event the zone hears. Dismount, death and a
  forced move always release;
- `indoors`;
- `deck`: a huge mount others stand on rides a native G16 `movers`
  row. It says whether riders keep its momentum (`carry`) and its
  headroom (`clearance`);
- `saddles`: the items that fit it, from rows or the catalogue.

The motion is native. The hunt, herd and elite rules move to the
zone's WASM (H4–H6). There is no `actors/mounts` section.

## Deprecations, no migration

- `senses.stealth`: `player/stealth` and `stealth.entry`;
- `mounts.riding`: `server/riding`, `riding.session`, `taming.entry`
  and the riding session, mounted-figure and taming-poses files.

The old rows hold one zone's tuning and its programs. The chain
cannot turn them into generic rows, so there is no repair to write.
`pageWord` (`scene-page-deprecations.ts`) now also takes section
names and a row label, so these two reuse it.

## Codex

- r1: NO on both. Fixed:
  - the per-species senses and the mount moved onto the existing
    species fields;
  - cover needs a crouch or stillness, and mounted or aboard is
    never hidden;
  - volume rows need a declared volume carrying their tags;
  - the talk grace;
  - a guaranteed release (hook required, dismount, death and a forced
    move always release);
  - the deck pairs its mover, which must be native;
  - catalogue items count;
  - `indoors`;
  - taming poses are deprecated with riding.

  Left: registering `senses.noticed`, `senses.seen` and `senses.lost`
  in the WASM v2 and quest event contracts (`decisionScripts.ts`).
- r2: the duplication is resolved. Fixed:
  - `actors/senses` dropped its raw-JSON wrapper, so the format lock
    walks every field and bound;
  - this journal's stale `actors/mounts` lines.

  Left: projecting the section. Its checks throw in the projection,
  so it stays on the FP9 list. `world/pages` and `player/levels`
  carry the same wrapper, so their locks miss their fields; the next
  F pass drops it there too.

## What is left

- E (ha-engine):
  - read the species `senses` timers, behind, height and light, and
    `actors/senses`: cover with its exceptions, stance, noise,
    ambush, talk grace. Enforce safe volumes in the creature host, and
    emit noticed, seen and lost;
  - read the species `mount` ride fields: riders, turn, jump,
    stamina, taming, release and hook, indoors, decks on native
    movers, saddles;
  - retire the nine `riding.*` hosts once a shard declares them.
- Z (ha-sdk): Nalati writes `actors/senses` (its grass cover and
  crouch) and the mount fields on its horse species (taming,
  saddles). Its hunt, herd and elite rules go to its WASM.
- F, next: the event contracts above, and the wrapper on
  `world/pages` and `player/levels`.
- HA18 (boss, arena, tells) and HA19 (quest table) are not started.
