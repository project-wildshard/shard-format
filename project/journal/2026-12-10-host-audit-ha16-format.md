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

## Codex round 1

- A warm corpus cache hid both new ids: a verdict was keyed by the
  package version, which a deprecation commit leaves alone, so the
  delete gate could read zero users. A cached verdict now also carries
  the deprecation registry it was judged against (the ids, in order)
  and a different registry judges it again. Old cache entries have none
  and are judged once more.
- The replacement text named only the view program. It now says what
  is not a view: creatures that are targets, a harvest and sightings
  go to G8 rows (HA15), a quest's actors, achievement and water level
  to the quest table (HA19); and that a flock's calls have no view
  output yet.

## Codex round 2

The registry key worked. Two older holes in the usage record could still
clear a HA16 deletion, so they close here:

- A record measured before a deprecation existed read as zero users
  of it. The record now lists the rules it judged (`rules`); the delete
  gate refuses a deletion the record has no users for and never judged.
- `corpus --only ... --usage` wrote a scoped record in the same shape
  as a full one. A `--only` run now refuses `--usage`.

## Codex round 3

One more: `corpus --usage` wrote its record before it counted failed
originals, so a pinned download that returned 503 left a fresh record
with the rule judged and no users. A run with any blocking original
now writes no record (the old one ages out of the gate's 24 hours).
Three rounds done; nothing open.
