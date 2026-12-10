# HOST-AUDIT HA16, format step: the view hosts deprecated (2026-12-10, lane ha-engine2)

HA16 (S19, S20, S38) moves three one-page view hosts onto the view lane
(H9): `page.life` and `world.ambient-life` (ambient flocks, foragers and
their `actors/page-life.json`) and `quest.views` (a quest page's
per-frame views). Its F step is the J486 deprecation: no deletion, no
new kind.

- `view-host-deprecations.ts` holds two `pageWord` rows beside HA21's:
  `views.ambient-life` (the two ambient kinds and the page-life file;
  the island zone declares one kind, the forest zone the other, both
  read the same file) and `views.quest-views` (the kind only: its file
  is a quest file the quest rows already count).
- No migration: the replacement is a `view.program` row and a module
  the shard compiles, which no chain step can write. The corpus counts
  the users; the D step deletes the kinds, `PageLifeSchema`'s family and
  engine's readers once no kept upload names them.
- `view.program` already admits everything the replacement needs on the
  format side (`batches` on a lent draw, object transforms, look,
  visibility and cell channels, `value` samples), so no schema change.
  The engine still lends no posed or flock draw to a view program
  (only the arena fire lends draws today); that lend is engine's E
  step, before either shard can move its flocks in its own module.
