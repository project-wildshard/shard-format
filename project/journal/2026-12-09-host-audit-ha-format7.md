# HOST-AUDIT: ha-format, seventh session

Lane ha-format after v0.96.0: HA7's op merge, the HA18/HA19
follow-ups, HA21's one-offs, HA2's last names, HA23's guide pages and
HA22's list.

## HA7: one graph op table

`sceneMask` and `worldField` are in `GRAPH_OPS` now (spread from
`GRAPH_STYLE_OPS`, which stays exported as the style subset: engine's
`glsl.ts` spreads both and still typechecks). `validateGraph` looks an
op up in one table. Same specs, so no graph changes meaning; the lock
review is a `noFileChange` entry.

Codex (one round, NO on one finding): engine's
`graph-glsl.test.ts` walks every `GRAPH_OPS` key with a probe that
throws for the `field` rule and gives `sceneMask` no channel name, so
it fails when engine pins this release. That test is engine's: E
teaches the probe the two style ops (a `name` and a look with the
channel and field) in the pin bump. Nothing else in the format reads
the table differently; the import back to `materialGraph.ts` is type
only, so the spread sees the table at load.

## HA18/HA19 follow-ups

What the predecessor left, now in the format:

- **Goal targets.** A `kill` goal names a species, `collect` an item
  (rows, catalogue families or kept items), `interact` a
  `targets.interactions` id, `talk` a declared dialogue and `event` a
  declared quest event. Before, only kill was checked.
- **Quest events.** `quests.events` lists the ids a WASM row's
  `signal` counts for an `event` goal. They take decision `signals`
  handles after the movers' ends. Codex caught the first cut sorting
  them in among the ends, which would renumber a shard's mover handles
  the day it added one event; `appended()` keeps the old handles and a
  test pins it. Event ids use the decision reference grammar, so a
  row's `signals` alias can name them.
- **Giver.** `giver` on a quest names a dialogue.
- **Timed fights.** `scripted: true` on a combat/encounters row: the
  fight waits for its own decision row. Not a widened `start`, because
  engine hands encounter rows straight to `PhaseEncounterSpec`, whose
  `start` type would refuse the new member. Where `sim/scripts` is in
  hand, a row bound to the encounter must name its actor (engine's
  decision setup needs that). Where it is not (a worker, an SDK project
  before its scripts compile), the check stays quiet. Codex round 1
  caught the first cut refusing every SDK project, because the SDK
  passes an empty section map.
- **Legacy chapters.** `QuestPresentationChapterSchema` is flag-only now,
  in its JSON Schema and its TS type (`quest-chapter-rows.ts`). The old
  schema listed `world`, `fail`, `goal` and `giver` and then refused
  them.
- **Not done: a `happening` binding.** Widening the decision binding
  union breaks engine typecheck: `decisions.ts` falls through to
  `binding.zone`. E has to handle unknown binding variants first.

The docs say what is format only: the engine's begin verb (HA18 E), and
its quest reader reading world, fail and goal (HA19 E). Today that
reader refuses them rather than skipping them.

## HA21 one-offs

- **S48** is a comment now: the instance cap is one host budget.
- **S45** (`saves.zone-lists`) and **S52** (`debug.handle`) are
  deprecation words in `platform-service-deprecations.ts`: platform
  services, not zone content.
- **S47** (`portal.ride`) stays: its SILLY-LIST row says keep.

## HA2: the last dead names

Gone: the page kinds `boss.held`, `boss.spawned` and `held.claims.enter`
(with their client schemas and feature sides), and the `waterField`
module. Engine main refuses those kinds and installs none of them.

Kept, and the item stops there: the four `population.*` hosts
(mixed, poses, reactions, settle). Engine main's
`nativeAssemblyHosts.ts` `prepareAssemblyFeature` has a
`RETIRED_HOSTS` guard. Without the four hosts it narrows the row to
`never`, and engine typecheck fails at line 214. E drops that guard,
then the format drops the four hosts.

The one other full-suite failure, `script-view-returns.test.ts`, is not
from this change. It reads `../engine/out/driftwood-isle`, a local
build from 27 Nov, which now refuses on an earlier music rule. The
clean push copy skips it.

## HA22: who still uses the fixed names (prepared only)

`registeredJson`'s exact file names, by the shards whose engine pins
still carry them (scanned from the pin tars, 2026-12-09). Nothing is
deleted: HA22 is Phase D and needs each shard moved first.

- **Nalati (37):** actors/sheep, actors/wildlife, audio/scene,
  combat/room-entry, combat/timed-encounters, combat/titan-fight,
  combat/titan-geometry, held/slots, look/post, models/cloud-specimen,
  models/cover-desktop, models/cover-phone, models/gear-book,
  models/shape-book, quests/carried, quests/chapters, quests/content,
  quests/finds, quests/panels, quests/persistence,
  riding/mounted-figure, riding/session, sim/population-metadata,
  sim/taming-poses, weapons/bow-page, weapons/rifle-page,
  weapons/sabre, weapons/spear, world/dressing-desktop,
  world/dressing-pages/0, world/dressing-pages/1,
  world/dressing-phone, world/forest-weather, world/meadow,
  world/water, world/weather-fx, world/weather.
- **Pine (27):** actors/elites, actors/roster, client/ranged-page,
  combat/roaming, data/physics.generated, directors/main,
  look/cover-appearance, look/wildlife-draw, models/world-scenes,
  quests/contracts, quests/forest-story, quests/native-spots,
  quests/panels, quests/persistence, quests/runtime, scenes/pool,
  scenes/quest-rides, scenes/streams, world/building-sites,
  world/cave-interior, world/crag-cave, world/floor,
  world/forest-page, world/forest-weather, world/rain,
  world/weather-observations, world/weather.
- **Driftwood (25):** directors/main, look/fish-draw, look/gull-draw,
  models/fixed-geometry, models/world-scenes, people/cards,
  poses/monkey, quests/discovery, quests/hints,
  quests/interaction-source, quests/wake-boss, scenes/cascade,
  scenes/cove, scenes/hibiscus, scenes/logs, scenes/moorings,
  scenes/palms, scenes/reef, scenes/rocks, scenes/trail,
  scenes/wreck, scenes/zipline, sim/enemy-placement, sim/returns,
  world/cover-composition.
- **Nine Dragon (9):** geometry/fixed-kits, models/held-cards,
  models/world-scenes, weapons/jian-row, world/cards/capped-halos,
  world/cards/open-halos, world/cards/open-streaks,
  world/portals/scene, world/portals/sparks.
- **No pin uses:** quests/native-story, sim/keeper, quests/steps.
  These three can go in the first D commit.

Codex round 2 (NO, three findings). Fixed: a whole product with no
`sim/scripts` section could skip the scripted check, since the rule
only ran when the section was in hand. `assembleOutputShardfile` now
counts a missing section as no rows (`wholeProductScriptRules`). The
other two are engine's, for E before engine pins this release:

- engine main hands a `scripted` fight to `PhaseEncounter`, which still
  starts it when a player enters the arena. Refuse `scripted: true`
  until the begin verb lands.
- engine's unread-field guard lets `giver` through, and a quest with no
  `startWhen` then starts at once. Read `giver`, or refuse it. The docs
  tell authors to pair `giver` with a `startWhen` for now.

The API serves 0.95.0 until the coordinator moves it with engine, so
no live upload meets either gap first.

Codex round 3 (NO, one finding, fixed): `boundOf` merged the actors of
every row bound to one encounter. Engine refuses any bound row that
does not own the actor, so a second row with no actors slipped through.
Each row must name the actor now (`ownedBy` intersects), and a test pins
it. Codex confirmed that the round 2 fix holds in both the folder and
the stream validator, that the SDK's partial path still admits
precompile input, and that the new import adds no cycle. That was the
third round, so there is no fourth.

## HA23: the primitives guide

`docs/guide/` has an index and 18 pages, one per primitive in the
format (G1 to G14, G16, G19, G21 with G26, G25). Each has its rows and
refusals, an SDK example, a JSON example and a live user. The site's
`DOCS` list carries them. Every JSON example parses with its section's
schema; the checker stayed in scratch. The index lists the half-landed
primitives (G15, G17, G27, G28, G30, G31) and the ones not in the
format yet (G29, G15's player half, G17's records and medals). Most
live users read "none yet", because no pin declares the HA sections
yet.

Not done: RUNTIME-CONTRACT's users column. It needs a home for usage
data that a clean copy can regenerate (the pins are not in the repo),
and HOST-BAR's rule line belongs to meta. Both go to the coordinator.

## ha-engine's three questions (after v0.97.0)

The coordinator relayed these from ha-engine. The answers are in the
schema and the docs:

1. **`tame.calm` (HA17).** Neither SILLY-LIST nor COVERAGE says what it
   means. COVERAGE 9c makes the taming steps the shard's own WASM. So
   it is removed, not given an invented meaning. No pin, shard or
   engine writes it.
2. **The safe row's `weather` (HA20).** No meaning either: COVERAGE
   14g's safe zones are settlements, calm zones and towns, and shelter
   from weather is a page's `indoor` cover (G1). Removed, same reasons.
3. **`ambush.crit`.** Reserved, as HD34 decides: there are no combat
   rules yet, so there is no crit system. It is documented as a field
   the engine ignores. It stays required: Codex showed that the 0.95.0
   parsers, which engine and the SDK pin, refuse a row without it.

Both removals are breaks entries with `noFileChange` reasons. A test
pins all three answers.
