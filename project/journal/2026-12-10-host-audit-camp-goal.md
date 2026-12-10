# HOST-AUDIT HA15: a shard's rows can steer its camps (2026-12-10)

Lane ha-engine3. A zone moving its herds onto camps loses its old shelter program's tuning: which
tree (height and crown cover over distance), rain on above one share and off below another, a 90 s
hold near home, a spot off the trunk, the herd centre moved under the tree, its saved state. None of
that is a camp field and none should be (one zone's rules). The rule says it goes in the zone's own
WASM, but a decision row had nothing to write it with: no command reached a camp or a body's wander
goal, and no read gave a weather channel on a programmed sky.

So three ids, all additive, all ABI 2 only (new logic is v2):

- read `weatherChannel` 31 [channel]: overcast, rain, wet, wind, fog (WEATHER_CHANNELS order), 0 to 1.
- command `camp.goal` 29 [camp, x, z, r]: every body of the camp wanders to within r of x, z; r 0
  lets go. Never a steer: a goal-holding body still flees.
- command `camp.centre` 30 [camp, x, z]: the camp's group centre stands there (stragglers walk back
  to it, a fallen body returns at it).

A camp is named the way a row already names a spawn group: in its `spawns` aliases. The catalogue
appends camp ids after every actor and group, so no handle moves; a camp id a group already names is
that group's handle. No new alias namespace, so the sdk's generated glue needs nothing new beyond the
ids.

Engine reads these once it pins this format (held until then, ha-engine pins).

## Codex round 1 (3 MUST, 1 SHOULD)

- The format lock and the breaks file had to learn the appended command ids (the read ids already had
  a breaks entry from HA18). Regenerated and named.
- A camp whose id an actor or a declared group already took silently shared that handle; now it is
  refused by name. A decision row's own spawn group of the camp's id is the camp's group, so that one
  still shares.
- SCRIPT-ABI.md lists read 31 and marks both commands ABI 2.

## Codex round 2 (4 MUST, 1 NIT)

- Round 1's refusal was wrong: a shard admitted today with a camp and a group both called `pack`
  would stop baking. A camp whose id `spawns` already names keeps that handle and nothing throws;
  the camp commands look their name up among the camps only, so the shared name can only mean the
  camp to them.
- Lint ratchet: the creature command table moved beside the camp commands in `script-abi-world.ts`
  (`script-abi-ids.ts` sits at its 300-line cap), the tests share one typed fixture, oxfmt run.
- Breaks: the read tables' reasons now say reads 27 to 31.
- Not fixed here, said instead: `spawns` aliases are not checked against a catalogue at admission
  for any target, camp or not (`decisionScriptRules` runs only in an sdk test); the bake's
  `decisionBindingMap` refuses an unknown alias and the engine refuses a camp command whose name is
  no camp. The sdk's guest glue tables (`decisionScriptBindings*.ts`) need `weatherChannel`,
  `camp.goal` and `camp.centre` when it pins this format: ha-sdk's.
