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

## Items 2-5 (second release)

- HA14 `items.arms` (`item-arms.ts`): what Pine's `held/slots.json`
  said beyond the rows. A stable arms `id`, `slots` (slot id over item
  row; saves hold slot ids), `registration`, `bindAt`, `pause`, the
  hands (`primary`, `rifle`, `secondary`, `extras`, `order`),
  `unlock`/`initial`, `mount`, `refills`, `upgrades`. Rules read each
  row's held document class (`heldClassOf`).
- HA28 `setting` write-back (`setting-writes.ts`): `index`, a numeric
  player field taking the option's place, and an option's `flag`.
- HA7 (`world-field-bytes.ts`): the bake layout (no header, rows
  from min z, RGBA interleaved, little-endian) with `encoding`
  u8/u16/f16/f32, and `view.worldField` as ABI id 106 in its own
  table until the engine lowers it.
- HA11: per-variant far image, `_NAME` and impostor order in docs,
  and the engine's GLB checks ported (`model-library-glb.ts`).

## Codex round 1 on items 2-5 (NO, 5 findings) and what changed

- The GLB and bake length checks refused 0.99.0 products and only
  ran on the folder path, not the stream. Now they are folder
  validation warnings (`model library files: ...`, `world field
  files: ...`) until the D step makes them refusals on both paths.
  The brief asked for a refusal; additive-only wins until D.
- HA14 lost old invariants: hands cover every weapon once, a rifle is
  a firearm, no tool in any list but registration, a `weapon.`
  replacement, a bow power that matches its upgrade (trail <= 48).
- HA28: the index field's bounds must hold every option's place; a
  flag belongs to one setting.
- Far images (row and variant) are checked present.
- Doc: the impostor's top image row is the lowest view, which is what
  the engine's draw does. I had it upside down.

## Codex round 2 on items 2-5 (NO, 4 findings) and what changed

- A GLB the reader couldn't walk threw out of the warning path; now
  it is a warning too.
- A charged bow power must declare its whole return script, as the
  old document's projection did.
- A `tool` row takes no weapon place whatever its held document.
- One setting owns each `index` field.
- Left (closed in round 3): a weapon's profile family against its
  held class.

## Codex round 3 on items 2-5 (NO, 3 findings), the last round

- A slot's item kind and profile family must match its held class
  (the engine's held claims), so the round 2 leftover is closed.
- A setting with an index or flags owns its `writes` field.
- The GLB warning test now uses a non-iterable `nodes` and proves the
  reader throws without the guard.
- Left: a full-product test through both validators for the GLB
  warning (unit tests cover the folder side; the stream never calls
  it).

## Left for E and Z

- HA11 cook: library colliders onto placement `colliders`. The
  world/scenes registry union holds box/treads/hull only; sphere,
  capsule and mesh need a widened union and the engine cook. Not
  started here.
- The D step: GLB and bake warnings become refusals, on the stream
  path too (it needs the blobs in its placed roots).
