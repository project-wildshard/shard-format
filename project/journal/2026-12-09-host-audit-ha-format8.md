# HOST-AUDIT: ha-format, eighth session

Lane ha-format after v0.98.0: the small format items engine and the
shards were waiting on (HA9's events, HA17's deck driver, HA19's
happening binding, HA23's users column, HA2's last four names).

## HA9: the weather events reach shard WASM

ha-engine2's climate reader raises `weather:state` and
`weather:strike` on the host bus, but a shard's WASM had no ids to
hear them. They are script events 24 and 25 now (`WEATHER_EVENTS` in
`script-abi-world.ts`, spread into `SCRIPT_EVENTS`), ABI 2 rows only,
as the senses events are. 24 to 29 were the free sim ids below the
view ids (30 up). A row's `on` takes 28.

The payload is numbers, so the names needed handles. The decision
`weather` catalogue held only the weather rows, and `weatherShare`
(HA18) compared the sky's *state* with a row id, so it could never
read 1 unless a state shared its row's name. The catalogue now has
each plain row's states, climate cells and climate strikes appended
after the rows (the `appended()` the quest events use), so row handles
never move. One name is one handle, whatever it names: a state and a
cell called the same share it, and the event slot says which it is.
So:

- `weather:state` [weather row, state, cell or 0];
- `weather:strike` [weather row, strike, x, z];
- `weatherShare` now reads a state through a `weather` alias.

The quest side, as `sense` was: two `quests/quests` triggers.
`weather` raises its flag on every player when the row turns to
`state` (with a `cell`, on the players inside it when the cell turns);
`weather.strike` on the players a climate strike lands on. Both must
name their own plain row's state, cell or strike (a cross-section rule
in `quest-table.ts`, with the rows in `QuestTableContext.weather`).
Two kinds, not one with an `on`, so the schema itself refuses a strike
trigger with a state.

Engine typechecks against it as is (the quest reader compares kinds
one by one). For E: deliver events 24 and 25 to subscribed rows (it
admits the subscription today and sends nothing), and read the two
triggers. For S: sharddev's `DECISION_HANDLERS` is a full Record over
`ScriptEventName`, so its pin bump needs handlers for the senses and
weather events.

## HA17: the `follow` driver (the deck)

ha-engine left the deck: native movers are posed by their own driver,
and no driver follows a creature. The coordinator's call was a generic
driver on the movers row, so `follow` is one more `MoverDriverSchema`
variant: `body` (a creature spawn placing one body, or a runtime
actor), `offset` in the body's frame, an optional `yaw`, and the deck
fields `carry` and `clearance` with the deck's bounds. It is a native
`platform` with an `always` trigger and nothing that ends or restores
it, lowering to a new native-only identity
(`MOVER_DRIVER_MODULES.follow`, sha256 of "wildshard mover driver
follow v1", as `steer` is) with input `[x, y, z, yaw, carry,
clearance]`. The table's new key is a `noFileChange` breaks entry.

The species `deck` keeps its fields (they shipped in 0.95.0). Rather
than let the two disagree, a deck's mover must be a follow mover on
one spawn of that species with the same carry and clearance, and any
follow driver must name one declared body. No shard declares a deck
yet, so nothing that admits today stops admitting. Additive, so no
repair.

Engine typechecks against it, but its native mover step has no
`follow` branch: E must read it (or refuse it by name) before pinning,
or a follow row would fall through to the track path.

## HA19: the `happening` binding

The seventh session left it because engine's `decisions.ts` fell
through to `binding.zone` on any variant it did not know. Engine main
(b3093e6a1) now refuses an unknown variant by name at setup, and its
typecheck stays green with the union widened, so `{happening: id}` is
the seventh binding: active while that `quests/quests` happening runs.

Two places check that it names a declared happening:
`decisionScriptRules` (its references gain an optional `happenings`
set; absent, a happening binding resolves nowhere, so a caller that
does not know happenings refuses rather than admits), and the whole
file (`happeningBindingErrors` reads `sim/scripts` raw, as the
encounter check does). Optional in the references type so engine and
sharddev, which build them, keep typechecking.

For E: read the binding (its lifetime is the happening's run), until
then engine refuses it by name, which is the safe side.

## Codex on HA9, first look

A first Codex round was cut short (two runs wrote one file; I stopped
both). What it had confirmed before then: a weather trigger was
admitted on a plain row with no climate, which never raises the
events, so it could never fire. Fixed: a trigger names the row with a
climate. It also showed that adding a state renumbers the states after
it in the appended block (the rows keep theirs). That is how every
catalogue here works: handles are compiled into the module from the
same product, and no save holds one. And that sharddev's generator
throws on the new events (its handler map has no entry), which is the
S pin bump's job.

## HA2: the four population hosts

Engine main dropped its `RETIRED_HOSTS` guard (b3093e6a1), so the
four retired population hosts (`mixed`, `poses`, `reactions`,
`settle`) go from `NativeAssemblySchema` and the primitive table.
Checked first, read-only: engine origin/main source, sharddev and
every shard repo's source name none of them; neither do the 54 hashes
engine pins (`test/pins/shardfiles.json`, `staging.json`) or the
kept originals in the corpus cache. Some older pin tars in
`~/.cache/wildshard/pins` still carry them; none of them is pinned or
kept now, and an old upload naming a deleted host is refused (HD6).

Removing two variants from the middle of the host union moves every
later variant up an index, so the format gate saw 62 "breaking"
paths. Each is a `noFileChange` entry with one reason. RUNTIME-CONTRACT
lists 42 hosts now; its test's count follows. Engine typechecks.

## HA23: RUNTIME-CONTRACT's users column

The seventh session stopped here because the pins are not in this
repo, and the contract page must regenerate in a clean copy (its test
compares the page with the code in the push gate's copy). So the
users are a committed record: `src/tools/contract-users.json`, written
by `node src/tools/contract-users.ts write`, which reads engine's
`test/pins/shardfiles.json` at origin/main and the pinned tars (cache
or pins release) through the one-way counters' `pinnedProducts`, and
records which pinned shard uses each section, client plan kind, server
host and named-file family. `runtime-contract.ts write` reads it and
adds a Users column to those four tables (the server host list became
a table for it). It is re-measured by hand, as `runtime-hosts.json` is
copied by hand; the page says so. 27 pinned shards at engine
a9844b3cc.

A cell names up to three slugs, else "n of 27" and the first three:
a section all 27 ship would otherwise be a wall of slugs. HOST-BAR's
rule line is meta's, not this repo's: left for the coordinator.

## Codex round 2 (HA9, HA17, HA19 together): NO, nine findings

Fixed in the format:

- (7) a cell trigger checked its cell and its state apart, so
  "ridge turns clear" passed when ridge only ever holds storm. Each
  cell now carries the states it can turn to: its own as it appears,
  a hold's that forces it, and the global ones as a gated cell goes.
- (8) a happening-bound row took actor- or player-scoped state, which
  needs a self the binding does not have (self 0): refused now.
- (9) `binding.happening` used the decision id grammar, stricter than
  the quest table's (`1 raid` was declarable and unbindable): it takes
  the table's grammar now.

Answered in the docs:

- (3) a follow driver's body is not in its lowered input, so a save
  could restore under another body. The platform keeps no state of its
  own; a restore re-poses it from its body at the next tick.
- (4) body plus offset can leave the ±250 m mover bounds: the platform
  holds where it last stood, as it does while its body is gone.
- (5) `weatherShare` takes any `weather` handle, but only a state can
  ever read 1. The docs say so; E should refuse a non-state operand.

Kept, with the reason:

- (1) the deck rule refuses a deck on a non-follow mover, which 0.98.0
  admitted, with no repair (none could infer the body). No engine pin
  (27 tars scanned for a `deck`), no kept original in the corpus and
  no shard source declares a deck, and the engine never read one, so
  nothing that ran stops running (HD6: our shards are rebuilt).
- (6) a weather edit moves the handles after it, and engine's decision
  continuation does not digest the weather catalogue, so a restored
  queue could reread an event. For E: add `weather` to the
  continuation's catalogue check.

Later, (2) fixed after all: it was one Set. A counted row's copies take
`<id>.<2..max>` (engine `declaredSpawnCount.ts`), and a spawn whose id
is one of them is now `unique spawn ids` (`spawn-copies.ts`).

## The ratchet, and five small modules

`lint:format` holds src/format to a per-file baseline, and the HA9,
HA17 and HA19 edits had pushed the old wide files over it (magic
numbers, return types, complexity). Rather than raise the baseline,
the new logic moved into new lint-clean files: `mover-follow.ts`
(the driver's schema pieces and lowering), `follow-rules.ts` (deck and
body rules), `weather-names.ts`, `decision-happening.ts` and
`spawn-copies.ts`. The old files only import them now. No schema
output changed; the lock moved for `moverMotion` only by its imports.

## Codex round 3 (the cap): NO, five findings

Round 3 read 6d9431b3, before the module commit.

- (1) a gated cell took every global state, but it goes only on a
  state outside its gate (a cell gated on storm never turns clear as
  it goes into clear: it stays). Fixed: the complement of the gate. A
  hold that another hold always outranks still counts; that priority
  is the engine's to resolve, and an unreachable trigger never fires.
- (3) the counted-copy collision was fixed in 1d341b4a already.
- (2) holding the last pose makes it observable after a restore that
  rebinds the body. For E: on restore, a follow platform holds no pose
  of its own until its body gives one in bounds, so restore should
  re-pose from the body before the first frame, not keep the saved one.
  Engine still falls through to `Missing track` for a follow mover.
- (4) weatherShare operand validation stays with E, as in round 2.
- (5) the continuation digest for weather handles stays with E, and
  must land with weather event routing.
