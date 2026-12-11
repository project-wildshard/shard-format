# HOST-AUDIT Wave 3: the deletes, built ahead (lane w3-deletes)

Wave 3 deletes every old name. Most of them can't go yet: production still plays the pre-port heads (Driftwood r16,
Nalati r14, Pine r21), and the Wave 2 ports add the generic rows *beside* the old ones, so the zones' generators still
write the old rows with every switch on. Meta `support/host-audit/W3-DELETES.md` has the table: per D row, who uses
each name now, after Wave 2, and what holds it.

So this branch takes only what nobody names, one commit per row, each replayed on all 27 production heads
(`release-prod-play.ts` on an engine clone with this branch linked; HOST-AUDIT rule 11) before it is committed.

## F1: HA28's old action names

`bolt.cycle` and `hover` leave the core input actions, with the `ha28-action-names` repair and the two deprecations.
The corpus (29 kept originals, 27 engine pins, `corpus/usage.json` refreshed for the delete gate) shows no file names
either where an input action goes. Production play: 27/27 advanced 600 ticks on engine 5288581f5 with this linked.

Two things I tripped on:

- `bolt.cycle` still parses: a dotted name is a namespaced author action. So the test asserts it is no longer core
  (`inputActionOwned('bolt.cycle', 'shard')` is false) and that bare `hover` is refused.
- Pine's `held/loadout` section still says `"action": "bolt.cycle"`. The deprecation never saw it, because that
  section isn't an input declaration. The engine reads it with its own internal action id, which is unchanged, so
  nothing breaks. It goes when HA14 deletes the one-zone loadout section.

The engine still uses `bolt.cycle` and `hover` as its own action ids (`InputService` aliases the generic names to
them). Renaming those is engine-only work for HA28, not a format delete.

## F2: HA15's spawn `time`

A spawn row's `when.time` goes, with the `ha15-spawn-night` repair, its step fixture and goldens, and the
`creatures.spawn-time` deprecation. No kept original or engine pin carries it, and no sdk or shard source writes it.
Day or night is `when.night` (or `phase`). The population test now checks that `time` is refused. The engine's
reader drops its `time` clause in the same wave (engine `plan/w3-engine`).

## F3: HA18's arena `bounds`

An encounter arena's `bounds` (`room`, `open`) goes. With it go the `ha18-arena-reset` repair, its step fixture and
goldens, the `encounters.arena-bounds` deprecation, the `RESET_OF` export and the bounds-or-reset agreement check.
`boss.arena` now switches on from `arena.reset` alone. No kept original or engine pin carries `bounds`, and no sdk,
shard or engine source imports `RESET_OF`.

The engine's own `EncounterBounds` (`ai/phases.ts`) stays for now: the native boss hosts still feed it. It goes with
HA18's host delete once Nalati's room and open arenas are encounter rows.

## Codex round 1

- MUST, engine: HA15's reader delete is only safe on a format that refuses `when.time`. On format 0.110 a
  `time`-only spawn would stand at every hour. So `plan/w3-engine` lands only with the 0.111 pin, in the same window
  (W3-DELETES.md says so).
- MUST, engine: `encounter-starts.test.ts` still built its arenas with `bounds`. It now uses `reset: 'left'` and
  `'drawn'`.
- SHOULD: `populationRules` still checked `time` against `night` and `phase`. No admitted row can reach that now, so
  it goes. The doc now says a file moving off `time` needs a `world/days` row even where a native host keeps the
  clock: the format admits `night` only with one.
- NIT: the core-action test now checks that `ammo.next` and `mode.toggle` are owned under any namespace, so it can't
  pass through the dotted-name fallback.

## Push held by the engine typecheck gate

`pnpm check` ends with `engine-typecheck.mjs`, which typechecks engine `origin/main` against this format. Engine main
still reads a spawn's `when.time` by its type, so this branch can't be pushed yet; every earlier step of the check
passed. The fix is on the engine side: `plan/w3-engine-bridge` (628957bb3) reads the old `time` through a cast, with
no change in behaviour. Once that is on engine main, this branch pushes as is. Codex round 2 found nothing more than a
doc pointer, which W3-DELETES.md now answers.

## HA9: the `population.shelter` host row

The native assembly's `population.shelter` host goes, from both the plan row schema and the population primitive. No
kept original, engine pin or production head plans it or ships `actors/shelter.json`, and Pine's rain shelter is its
own decision row now (`shelterRain.as`). It's on its own branch, `plan/w3-format-shelter`, stacked on `plan/w3-format`.
Engine main still has a `case 'population.shelter'`, which would fail format's push gate. So the engine's shelter host
(`nativeAssemblyHosts.ts`, `nativeAssembly.ts`, `population/shelter.ts`) has to leave engine main first. The
`actors/shelter.json` family and the `./herdShelter` export stay for now: the export is public, so dropping it is a
separate break.
