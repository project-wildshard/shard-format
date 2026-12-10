# HOST-AUDIT HA19, Wave 2: a quest's guide and a filled compendium (lane w2-format-pine)

The forest zone's `quest.views` host is the last thing between its quest views and its own view module. What it still
carries beside the views has no generic row: the chapter's lead (an actor that walks the player down a road at night,
waits for them, trots on, vanishes and stands again further on, raising a toast as it first appears and the follow
step's flag at the end) and the journal achievement (counted when every compendium entry is seen or taken). The plan
already says where they go: "a quest's actors, achievement and live water level are quest table rows". So:

- `quests/quests` `guides`: the lead as rows. Its walk was the zone's own projection script, but nothing in it is the
  zone's: wake within `first` of the first point, wait for `near` (or `past` nearer the end), `trot`, `gone`, stand
  again, done past the last point. Those are the row's numbers, the gate is the quest's `step` plus a `when` condition
  (the forest's night), and the two moments (`appear`, `done`) set flags and show a toast, like a trigger. Drawn on each
  player's page, so the engine reads it at E and the zone drops its lead projection.
- an achievement's `compendium` (`id`, `reached`): the row's event counts once as the compendium fills. A view program
  cannot count an achievement, and a compendium's seen and taken states are not flags, so it is the achievement row's.

The puffs the old host drew where the lead appeared and faded, and where a spawn script's puff cue fired, stay
presentation: they become the zone's view module once the engine lends a guide's place and moments and the spawn cues
to view programs (an engine lend, no row).

The added achievement check refuses only rows carrying the new field, so the gate's `noFileChange` entry says so. Ships
in 0.110 (Wave 2).
