# HOST-AUDIT ha-format, ninth session: camps take Pine's roster (HA15)

Lane ha-format, the session that unblocks Pine. HA15's camp rows
could spread bodies but not stand a roster: Pine's herds sit on fixed
places with their own ids and a herd controller, its elites are one
ranked body with a program, and its limb poses hung off the legacy
roster. All of it is now camp data, added beside the old fields.

## What landed (item 1, its own release)

- `camp-parts.ts` (`@wildshard/format/campParts`): a camp's `rank`
  (the spawn rank names), `scale` (a number or a `[min, max]`),
  `points` (fixed places, body n at point n, each with its own `yaw`,
  `variant`, `scale`, `seed` and `id`), `shelter.models` (library rows
  that shelter as `roof` or `crown`) and `spread`.
- A camp with points may name a `groups` controller as its brain. The
  controller's exact `members` roster names the camp's bodies, just as
  it names spawn rows, so the engine's 1..128 roster rule holds.
- `limbPoses` on `actors/creatures`: the limb pose service as its own
  rows, a species in one row, its bake and clips readable.
- `decision-camp.ts`: a decision row bound `{camp: id}` runs once per
  body. One row per camp, the camp's brain null, its bodies counted
  against the 64 bindings at the most the slots let stand.
- HA20 (coordinator's ask): a `field` cover reads a `look.fields`
  world field channel (`worldField`), Nalati's sampled tall grass.
- Driftwood's mixed population (coordinator's ask): one camp per
  species with points, all naming one controller, whose roster lists
  them in order. No new field needed.

## Codex round 1 (NO, 14 findings) and what changed

- Group join no longer widens `members` to 0; the roster names camp
  bodies instead (empty or 129-body herds were reachable).
- The body-id check only binds camps with points, and counts spawn
  copies (`old.2`); old drawn camps keep the old rule.
- Points refuse a volume area, and must fit the slots the earlier
  camps leave at their most.
- Encounters may name a fixed camp body; the 15 m height check reads
  camp scale and rank.
- Binding ownership: one row per camp, camp brain null; counting
  reads spawn and return scripts too, under the slots.
- Limb rows: collision bake read on its 60 Hz clock, blend clips held.
- Docs: a scale range draws from the body's own seed, so the camp
  stream is unchanged; a world-field cover writes `tags: []`.
- Finding 1 (engine main can't run it) is the point of the lane: E
  builds the reader next. The format admits it ahead, as with HA28.

## Oops

`npr oxfmt src/format/*.ts` reformatted 400 legacy files. Restored
from HEAD; the six legacy files I'd edited were rebuilt from HEAD by
re-applying the semantic diff (oxfmt(HEAD) vs mine). Format only the
files you wrote.
