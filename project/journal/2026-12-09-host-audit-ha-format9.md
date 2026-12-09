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

## Codex round 2 (NO, 5 findings) and what changed

- The height fix had made legacy camps meet the spawn height check
  at scale 1, which 0.99.0 never ran on camps. Now only a camp that
  sets `rank` or `scale` is checked, at the scales it stands.
- Fixed bodies had a second controller left: a spawn group row or an
  encounter naming a camp-bound body, and an encounter on a fixed
  body of a camp with a brain. Both refused now.
- Counts and reserved ids follow `campMost`: a camp's max under the
  slots left when earlier camps (with no `when`) stand their least.
- The retained-boss check now sees fixed camp bodies.
- A model-only shelter writes `tags: []` (a union; the gate entries
  explain the old list is its first option).
- Left as is: a shelter's library row is checked, not its
  placements. Tag shelters are checked the same way (declared, not
  placed); placements live in the cook's scenes.

## Codex round 3 (NO, 4 findings), the last round

- Asset admission's retained actors now see fixed camp bodies too
  (the schema check did; `assetAdmission.ts` did not).
- A spawn script's `actors` are its own slots, not world bodies, so
  only `sim/scripts` spawn groups claim a camp-bound body.
- An empty `when` (`{}`, empty flags) stands always, as the
  population rule already read it, in `campMost`.
- `sim/scripts` alone charges a camp row nothing; the whole-file rule
  charges its bodies (a camp may stand none).

All four fixed with tests. No round 4 per the brief; the edges left
are a shelter's placements (above) and the engine reading it all.
