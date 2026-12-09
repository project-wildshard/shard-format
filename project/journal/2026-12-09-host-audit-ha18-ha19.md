# HOST-AUDIT: follow-ups, HA18 boss and arena, HA19 quest table

Lane ha-format, Phase C, sixth session, after v0.95.0. One commit:
the three pieces share the event and read tables, the deprecation
table, the rules list in `shardSchema.ts`, the lock and the goldens.

## Follow-ups from HA20

- `senses.noticed`, `senses.seen` and `senses.lost` are event ids 21
  to 23 (`script-abi-world.ts`, spread into `SCRIPT_EVENTS`), so a
  WASM v2 decision row subscribes to them. A row's `on` takes 26 now.
  The quest side is a `sense` trigger on `quests/quests` (below).
- The format lock's blind spot: the walker never looked inside a
  pipe, so `pipe(unknown(), check, Shape)` (the plain-JSON wrapper on
  `world/pages` and `player/levels`) locked one opaque row. It now
  walks a schema later in a pipe under `>n`. That locks every such
  wrapper, not only these two, so 127 lock files moved, most of them
  refs that now point at their first home. The format gate builds the
  tag's lock with this tree's walker, so both sides agree.

## HA18 G10 boss, arena, tells

The fight already had a home, the `combat/encounters` row (J420 (1)).
So HA18 adds fields to it (`boss-arena.ts`) rather than a section:

- `arena.kind`: volume, interior (a `world/pages` interior or cave
  page), mover (a native movers row) or route (declared `world/tags`
  points and a speed);
- `arena.reset` (`left`, `drawn`) and `leash`, replacing `bounds`;
- `resume` (full, phase, keep N s);
- `persist` (wounds, place): the encounter's, in the world save,
  never one player's;
- `grace`, the intro's no-damage seconds;
- `windup`, a floor per fight at or above the population's (HD40);
- `hazards` (disc, ring, tag volume) that strike with a declared
  strike, which phases switch on;
- phase `moves`;
- `modifiers` with a pick and a `daily`, `weekly` or `run` key. A
  modifier never shortens a wind-up.

A boss reading the world is WASM work (COVERAGE: tide wards, light
cloaks and forced storms are each zone's WASM), so the format gives
the decision row four reads: `worldLight`, `waterLevel`,
`weatherShare` and `night` (ids 27 to 30). Openings, poise, dodge and
finishers were reserved by HA14 on strike and species `rules`, so
HA18 adds none.

Repair `ha18-arena-reset` writes `reset` beside `bounds` (room to
left, open to drawn); it fills and never moves, like HA15. Deprecated
with no migration: the room and open-arena hosts, boss ground (with
the wake-boss and roaming files), timed encounters and elite entries.
The boss.arena primitive now switches on `reset` as well as `bounds`.

## HA19 G11 quest table

`quests/quests` is the table (every built shard ships it). It gains
(`quest-table.ts`):

- a `world` part on every condition: night or phase, weather, depth,
  indoor, height (HA15's spawn parts reused), tide, mounted, level,
  layers and fighting;
- a step's `goal`: need N kills, collects, talks, reaches, interacts
  or named events matching an id, maybe only in tagged places, raising
  the flag its `done` requires;
- a step's `fail`: when, after, sets, retry;
- a `sense` trigger;
- `happenings`: disc or tags, every and jitter, near, when, lasts, a
  queue, a scope (fights, layers), a beacon, an `active` flag, won and
  lost conditions, and lasting world flags per outcome;
- `boards` (daily and weekly picks);
- `chapters` (S22's chapter view as rows);
- `collections` (S44's finds as rows).

Cross-section rules (`quest-table-rules.ts`) hold conditions to what
the file declares. The old quest words live in plan kinds, the
`server/quest` family and named files, which the chain cannot read, so
they are deprecated with no migration (`quests.zone-kinds`,
`quests.zone-files`).

The sense trigger is written inline in `quests.ts`: as a function's
return, the emitted declarations lose the strict-object type `variant`
needs, and `format-isolated-declarations.test.ts` caught it.

## Codex

Three read-only rounds, all NO; fixed with tests between them.

- r1 (12): new conditions skipped the declared-flag check; `bounds`
  and `reset` could disagree; docs promised a happening binding the
  engine has no way to resolve; volume tags need a volume, a mover
  arena a native mover; route coordinates duplicated path geometry
  (now point ids); strikes missed `actors/strikes`; quest weather
  bands ignored channel ranges; the lock missed a pipe inside a pipe;
  no counted step goal. All fixed, bar the leftovers below.
- r2 (9): the legacy presentation chapter took the new fields its
  flag-only reader ignores (now refused by a check); a nested pipe
  head's own actions were not a lock row (now walked whole, which
  grew the lock about 160 KB); ABI 1 rows took the new reads and
  events (now ABI 2 only); goals unchecked; happening tags on points
  only; no way for a bound row to see a happening run (`active`).
- r3 (5): goal flag could sit in `none` or beside a shortcut in `any`
  (now required); goal and active flags could be shared or written by
  other rows (now each one row's own); a goal tag no place carries
  (now placed tags only). Two left, below.

Left (later, or another lane's):

- The legacy chapter's generated JSON Schema still lists `world`,
  `fail` and `goal`, which its check refuses: a flag-only clone of the
  quest schema would fix it.
- E must make the current quest reader refuse (or not admit) a
  `quests/quests` row whose conditions carry `world`, `fail` or `goal`
  until it reads them: today's flag-only matcher would pass a
  night-only `done` in the day. No shard writes them yet.
- A `happening` decision binding; a native start for timed fights (the
  engine's `EncounterStart` union); a declared quest-event registry
  for `event` goals; a quest giver reference; collect, talk, interact
  and event goal matches; group-clear waves; cutscene intros and
  climbable bosses.
- Boss hosts carried only inside a legacy native assembly file are
  not seen by deprecation checks (they read the index and sections).
- sharddev's exhaustive read and event maps
  (`decisionScriptBindings.ts`) need the four reads and three events
  when it bumps its format pin (S lane). The push gate typechecks
  engine, which keys these by id in Maps.

## What is left

- E (ha-engine):
  - emit `senses.*` events to subscribed rows, and answer the four
    world reads;
  - read the encounter fields: arena kinds (an interior page, a
    mover's frame, a route), reset and leash, resume, persist in the
    world save, grace, the windup floor, hazards, phase moves, and
    modifiers on the platform reset key;
  - read the quest table: world conditions, step fails, sense
    triggers, happenings with their queue, scope, beacon and outcomes,
    boards, chapters and collections;
  - retire the boss and quest hosts once shards declare the rows.
- Z (ha-sdk): Nalati's arenas, Titan and timed encounters as
  encounter rows plus its WASM; Pine's boss ground; DW's wake boss;
  Pine, DW and Nalati quests, chapters, finds and happenings as table
  rows.
- The waves must-have (COVERAGE 10g) stays phase `adds` plus the
  `spawnGroupAlive` read in WASM. No wave row was added (HD5: no user
  waits on it).
