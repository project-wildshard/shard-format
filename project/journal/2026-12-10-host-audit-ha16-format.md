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

## View sounds (fifth session)

The coordinator's call: a view program gets one generic sound output,
so a shard's flock keeps its calls once its motion moves into its own
view module. The lane already had a record for this: HA7's view command
(kind 10, binding, op, target, request, six f64 operands), lane-level
only. So the format change is small and additive, no migration:

- `view.program` rows gain `sounds: { cues, capacity }`: the cue ids a
  frame may play, each once, and how many one frame may play.
- `view-sound.ts` (`@wildshard/format/viewSound`) holds the record: op
  103 (the command table's `view.sound`, whose v1 record no host reads
  since H13), target the cue's index, operands `x, y, z, gain, at, 0`.
  `at` 1 is a world point, 0 unplaced. Gain 0 to 4.
- The ambient-flock world-assembly stage's draw gains `tints` (per-copy
  colours), so a draw a view module moves can still colour each copy
  (a school of fish tinted one by one).

Codex round 1: the opcode first was 100, which the shared table names
`view.channel`; it is now `view.sound` itself. It also asked that the
docs say every record is validated with the rest of the frame before
anything lands (the engine reader does that in `validate`), how cue ids
resolve (as every cue row's: the shard's audio, an unknown one silent),
that the host zeroes the count and header word before each call, and
that the IO layout counts 24 view kinds, not 22.

Codex round 2: the lock's fingerprint of the cue check was stale (the
check changed after the lock was written; the push refused it), a
one-copy flock admitted 4,096 tints (now at most one per copy, checked
on the stage; copies past the list keep the look's colour), and the
guide said a frame plays one sound (it plays none up to the capacity).

Codex round 3: two low ones. The tints test's over-long case was 4,097
tints, which the list's own bound refused, so it never tested the copy
check; it is 29 for the 28-copy fixture now. And the guide said each
cue plays once a frame; a frame may repeat a cue, each record plays
once. Three rounds done.
