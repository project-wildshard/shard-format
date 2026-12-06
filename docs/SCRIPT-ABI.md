# Script ABI — v0, v1 and v2 as built

**What a shard may declare, and which engine host runs it:** [RUNTIME-CONTRACT.md](RUNTIME-CONTRACT.md).

Three ABIs ship today. v0 (the legacy lane, [Legacy v0](#legacy-v0)) and
v1 (event-driven decisions, the sections below) run until WASM-HOST H13
ports every shard script to v2 and deletes them (Jake, W5). v2 ([ABI v2
wire contract](#abi-v2-wire-contract-wasm-host-h0b)) is the only ABI new
zone logic is written on. Engine host code lives in the engine repo and
the authoring SDK in sharddev; this doc names those files by repo and
path, with no line numbers, since they move.

The v1 sections were first reviewed at singleplayer `74cc3361d`,
2026-10-17, for G484(b), and re-pointed at the split repos on 2026-12-05
(WASM-HOST H12, first pass); the second pass, 2026-12-06, adds H7, H8,
H20, H21, H24 and format 0.86 as landed, and the final pass follows H13.
This is the executable contract, including its gaps. The design and
future feature ownership are recorded in G484 (meta
`project/archive/MULTI-REPO-SAGA/decisions/`). Z9 retires the unused
client-field fallback; weather step rows supply eased presentation state
(G484/G486).

## Superseded picks (WASM-HOST H12)

Jake's WASM-HOST decisions (meta plan, `## Decisions`) replace these
older picks; the v1 sections below still describe what ships until H13.

| Old pick | What it said | Replaced by |
|---|---|---|
| G454 (7) | Wasm runs decisions only, event-driven, ≤ 10 Hz | W9, H9 |
| G457 (5) | Old dialects move to v1, then v0 is deleted | W5, W16 |
| G457 (6) | Mover kernels are an engine mechanic, no Wasm per frame | W9 |
| G457 (7) | Scripts are event-only, opting into a ≤ 10 Hz tick | W9 |
| G457 (8) | The view lane is built on its first real user | H9 (built) |
| G484 (7) | v0 retires as each shard ports | W5, W16 |

W9: the sim lane runs at a fixed 10 Hz, or 30 Hz with a written reason,
on every device; views run per frame. W5 and W16: every script ports to
v2 and v0 and v1 are deleted, landing as code with one release at the
cutover.

## Authoring, compilation and admission

A v1 row in `sim/scripts` declares `abi: "1.0"`, `side`, an authored
`behaviour/*.as` source, a `blobs/wasm/<sha256>.wasm` module, binding, capabilities,
state, parameters, pages and fallback. Only `side: "sim"` reaches `ShardDecisions`;
the simulation owner rejects view bindings. The unused client-only field
fallback was retired with Z9. Weather field rows are ordinary presentation
data and do not start a view script.

### Declared side (SERVER-PARITY SS7, 2026-11-12)

`side` is `"sim"` or `"view"`, in SS2's words (`feature-sides.ts`):

| Script | Side word | Where it runs |
|---|---|---|
| v1 `sim` | `both` | the server owns the gameplay; return programs also project on the page |
| v1 `view` | `view` | the page only; writes no gameplay |
| v2 `sim` lane | `server` | the server's owned batch only |
| v2 `project` lane | `both` | both sides; the server owns the gameplay |
| v2 `view` lane | `view` | the page only (a server pose view is `view.program`'s `both` entry) |

The maps are `SCRIPT_V1_FEATURE_SIDES` and `SCRIPT_V2_LANE_SIDES` in
`script-sides.ts`. Admission refuses:

- a `view` row with any command but `timer`, `cue` or `channel` (a row rule in
  `decisionScripts.ts`);
- a page-only feature's program (`page.life`'s `program.script`) that is not,
  value for value, its `actors/return-scripts` row, so its side and rules are
  the admitted row's;
- a `sim` row that a page-only feature runs, since no server host runs that
  binding. Pine's live product is the one exception: `SCRIPT_SIDE_GRANDFATHER`
  in `script-side-grandfather.ts` names it by slug, source hash and script id
  (`pine.life`, whose secret SS5 also runs on the server), and both validators
  admit it with a warning (`warnings` on their result; `shard-format validate`
  prints it). Any other product, a new Pine upload included, is refused.
  SERVER-PARITY SS11 moves Pine's page half to a `view` row and deletes the
  entry;
- a `view` row in `sim/scripts`, which only the server's decision host runs;
- a program (an object whose `script` names a `module`) that runs a `view`
  `actors/return-scripts` row's module anywhere but a page-only host's
  program path (SERVER-PARITY SS12), inline bytes or not. The server drops view
  rows before it lends return modules (engine `serverReturnRows`, `1e99d663`),
  so a server-read program would fail at install with `Missing admitted raw
  return module loan`. Format cannot tell which named files the server reads,
  so it admits a view row only where `PAGE_ONLY_PROGRAM_HOSTS` puts it. Only a
  product with a view return row is walked.

Both validators run the product checks (`script-sides.ts`) once the sections
are read, on named files whose size and hash match the index.

Open edges, for the rows that use `view`: a v1 `view` module belongs in the
render library (`assetAdmission.ts` refuses it as critical). Engine's native
loans (`nativeRuntimeLoans.ts`) skip `view` rows since SS12 (`1e99d663`), and
its `DecisionScript.side` stays the literal `'sim'`, narrowed by
`simDecisionRow`. `practice.course` also runs a `sim` row on the page alone;
it is cosmetic, and joins `PAGE_ONLY_PROGRAM_HOSTS` (path `practice.program`)
in the same change that declares Nalati's and Nine Dragon's rows `view`, or
the SS12 check refuses them.

Use `buildDecisionScripts(project, rows, registries, options)` (or
`compileDecisionScripts` with in-memory sources). It inspects all authored AS,
requires the exported `on…` handlers to match `on` exactly, generates binding
constants and glue, compiles with `abi: 1`, admits the actual bytes, and names
immutable Wasm blobs. Glue is virtual compiler input, not shard runtime TS.
Project intake replaces `sim/scripts` with these freshly compiled rows.
sharddev `packages/sdk/src/sharddev/buildDecisionScripts.ts` sharddev `packages/sdk/src/sharddev/buildDecisionScripts.ts` sharddev `packages/sdk/src/sharddev/buildDecisionScripts.ts` sharddev `packages/sdk/src/sharddev/decisionSource.ts` sharddev `packages/sdk/src/sharddev/projectDecisions.ts`

`compileScript` defaults to **v0** unless passed `abi: 1`. For v1 it uses fixed
initial/maximum memory (default one page, allowed 1–4), the stub AS runtime,
imported memory, `-O3`, explicit `__start` and disabled bulk-memory lowering.
The pinned toolchain is AssemblyScript 0.28.20 / Binaryen 132.0.0.
`buildBehaviour` is the retained v0/native build path, not the v1 row compiler.
sharddev `packages/sdk/src/sharddev/bake/compileScript.ts` [format/scriptAbi.ts](../src/format/scriptAbi.ts) sharddev `packages/sdk/src/sharddev/buildBehaviour.ts` sharddev `packages/sdk/src/sharddev/buildBehaviour.ts`

Admission reads bytes without running them: it checks signatures, structural
meter/depth wrappers, function and loop fuel charges, finite-float guards and
mutable-global exports. V1 also refuses `memory.grow`; tables, start sections,
passive data, indirect calls, bulk operations and non-numeric features are
outside the admitted instruction/section whitelist. A hash alone is not
admission. [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptContract.ts](../src/format/scriptContract.ts)

## Transport and call order

All function imports are from `env`; `env.memory` is the host-owned memory
import. These are the complete v1 function interfaces. [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts)

| Direction | Name | Signature / meaning | Source |
|---|---|---|---|
| Export | `ws_abi` | `() → i32`, must return 1 | engine `src/shared/engine/script/decisionModule.ts` |
| Export | `ws_init` | `(lo: i32, hi: i32) → void`; generated glue initializes IO, ignores seed arguments | sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| Export | `ws_io` | `() → i32`, aligned byte address of IO | engine `src/shared/engine/script/decisionModule.ts` |
| Export | `ws_handle` | `() → i32`, returns command count | sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| Import | `ws_read` | `(op: i32, a: f64, b: f64) → f64` | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) |
| Import | `ws_list` | `(op: i32, a: f64, b: f64, out: i32, cap: i32) → i32`; count is f64 slots, not points | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/server/engine/script/decision.ts` |
| Import | `enter`, `leave` | `() → void`, metered call-depth guards | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/shared/engine/script/decisionModule.ts` |
| Import | `fuel` | `(cost: i32) → void` | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) |
| Import | `abort` | `(i32, i32, i32, i32) → void`, traps | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/shared/engine/script/decisionModule.ts` |
| Import | `finite32`, `finite64` | `(f32) → f32`, `(f64) → f64`; charge and trap on NaN/infinity | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/shared/engine/script/decisionModule.ts` |

At module construction the host admits, instantiates, calls optional `__start`,
checks `ws_abi`, calls `ws_init`, reads `ws_io`, then captures the initialized
memory image and mutable globals. There is one instance per module key **within
a DecisionHost**, shared by that host's bindings. engine `src/shared/engine/script/decisionModule.ts` engine `src/server/engine/script/decision.ts`

Before each call it rewinds the entire memory image and globals, writes inputs,
then invokes `ws_handle` once for the event batch. Generated glue dispatches
handlers in inbox order. Scratch globals/heap changes do not survive to the next
call. engine `src/shared/engine/script/decisionModule.ts` engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts`

| IO area | Little-endian f64 slots, relative to `ws_io()` | Source |
|---|---|---|
| Header | 0 tick; 1 elapsed seconds since last successful call (first: tick/60); 2 binding id; 3 self handle; 4 event count; 5–7 zeroed/reserved | engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/as/ws.ts` |
| State | Starts at slot 8, in row declaration order; bool is 0/1 | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` |
| Params | After actual state slots, names sorted lexically | [format/decisionBindings.ts](../src/format/decisionBindings.ts) engine `src/server/engine/script/decision.ts` |
| Inbox | After actual params; 16 reserved records of `[kind, subject, a, b, c, d]` | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) |
| Outbox | After all 96 inbox slots; 32 reserved records of `[op, target, a, b, c]` | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) |

Successful calls stage commands, declared slots, timers and RNG together; the
**next fixed step** commits them. Every command and state value must validate
before preparation succeeds. A trap/refusal publishes none of that call's
staged changes; its consumed inbox batch is not retried automatically.
engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts`

## Events

IDs are defined by `scriptAbiV1.ts:2`; handler argument positions come from the
generated bindings (`Event.subject` remains available for implicit subjects).
**Works** means a production route exists, not that every shard subscribes.
**Not wired** means an id/handler exists but lacks its delivering lane or producer.
[format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts`

| Id | Event / generated handler | Status and actual payload / producer | Source |
|---|---|---|---|
| 1 | `start` / `onStart()` | Works: binding activates | engine `src/server/game/shardfile/decisions.ts` |
| 2 | `tick` / `onTick(dt)` | Works: explicit `tick: 1, 2, 5, 10`; no subscription means no periodic event | [format/decisionScripts.ts](../src/format/decisionScripts.ts) engine `src/server/engine/script/decision.ts` |
| 3 | `timer` / `onTimer(timer)` | Works: timer deadline reached; subject is timer id | engine `src/server/engine/script/decision.ts` |
| 4 | `zone.enter` / `onZoneEnter(zone, actor)` | Works: quest region boundary, subject zone / a actor | engine `src/server/game/shardfile/decisions.ts` |
| 5 | `zone.leave` / `onZoneLeave(zone, actor)` | Works: same region observation | engine `src/server/game/shardfile/decisions.ts` |
| 6 | `interact` / `onInteract(target, player, verb)` | Works in native simulation: picker validates selected target, then queues target / player / verb=0; G484 still requires its first-script proof | engine `src/server/game/plugin/simulation.ts` engine `src/server/game/shardfile/decisions.ts` |
| 7 | `hit` / `onHit(by, amount, hpShare)` | Works: damage dealt; subject damaged actor | engine `src/server/game/shardfile/decisions.ts` |
| 8 | `threshold` / `onThreshold(index)` | Works: encounter/borrowed phase changes; subject actor; phase index in a | engine `src/server/game/shardfile/decisions.ts` |
| 9 | `death` / `onDeath(by)` | Works: actor death; subject dead actor | engine `src/server/game/shardfile/decisions.ts` |
| 10 | `move.done` / `onMoveDone(move, ok)` | Works: move completion; subject actor | engine `src/server/game/shardfile/decisions.ts` |
| 11 | `strike.done` / `onStrikeDone(strike, hit)` | Works: runner finished or start refused; subject actor | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 12 | `flag` / `onFlag(flag, value)` | Works: world flag change; subject flag / a 0 or 1; player-flag writes do not emit this event | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 13 | `signal` / `onSignal(signal, value, source)` | Works: signal command or mover end; subject signal / a value / b source actor (0 for mover end) | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 14 | `strike.target` / `onStrikeTarget(target, by, strike)` | Not wired: handler/id reserved; decision owner has no strike-target event producer | sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` engine `src/server/game/shardfile/decisions.ts` |
| 15 | `player.join` / `onPlayerJoin(player)` | Works as binding activation notification for the local player; not a network membership event | engine `src/server/game/shardfile/decisions.ts` |
| 16 | `player.leave` / `onPlayerLeave(player)` | Works as binding deactivation notification | engine `src/server/game/shardfile/decisions.ts` |
| 17 | `spawned` / `onSpawned(spawn)` | Spawn-owned programs deliver it to the declared actor binding after a committed spawn | engine `src/server/game/population/spawnScript.ts` |
| 18 | `stop` / `onStop()` | Works: binding deactivates | engine `src/server/game/shardfile/decisions.ts` |
| 20 | `wake` / `onWake(seconds)` | WASM-HOST H25 (W27): a subscribed sim binding hears once how long its cell slept (`world.slept`), at its next call; timers keep counting sim ticks, the script decides its catch-up; v2 reads it as event kind 20, value 0 | engine `src/server/engine/script/decision.ts` engine `src/server/game/population/spawnScript.ts` |
| 30 | `field` / `onField(actor, field, value)` | Not wired: no v1 view lane; refused by sim host | engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 31 | `cue` / `onCue(cue, actor)` | Not wired: same view-lane restriction | engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 32 | `channel` / `onChannel(channel, value)` | Not wired: same view-lane restriction | engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |

Enqueue never calls Wasm synchronously. Unsubscribed events are ignored; active
game bindings receive publications, and the decision scheduler drains up to
16 events per binding per decision tick. Disabling a binding cancels staged
work/timers but still allows queued lifecycle events to drain.
engine `src/server/game/shardfile/decisions.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts`

## Read whitelist

Only capabilities listed in the row's `reads` may run. The host checks finite
arguments, declared namespace IDs and observed actor handles. Binding-owned
actors are observed initially; event actors, `nearestPlayer` and actor/player
lists extend visibility for the current call. Observation alone does not grant
body ownership. Each scalar/list query charges 256 fuel. engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/shared/engine/script/decisionModule.ts`

Scalar op IDs are a separate namespace from list op IDs. Generated `Read`
methods have these argument shapes; omitted wire arguments are zero.
[format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` sharddev `packages/sdk/src/sharddev/as/ws.ts`

| Id | Scalar `Read` | Result as built | Source |
|---|---|---|---|
| 1 | `x(actor)` | Position x | engine `src/server/game/shardfile/decisions.ts` |
| 2 | `y(actor)` | Position y | engine `src/server/game/shardfile/decisions.ts` |
| 3 | `z(actor)` | Position z | engine `src/server/game/shardfile/decisions.ts` |
| 4 | `yaw(actor)` | Actor/player yaw | engine `src/server/game/shardfile/decisions.ts` |
| 5 | `hpShare(actor)` | Current/max health | engine `src/server/game/shardfile/decisions.ts` |
| 6 | `alive(actor)` | bool | engine `src/server/game/shardfile/decisions.ts` |
| 7 | `field(actor, field)` | Declared public numeric actor field; unavailable/private/string fields refuse | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 8 | `distance(actor, target)` | Horizontal xz distance | engine `src/server/game/shardfile/decisions.ts` |
| 9 | `nearestPlayer(actor)` | Local living player handle or 0; encounter bindings return 0 outside their spherical arena | engine `src/server/game/shardfile/decisions.ts` |
| 10 | `flag(flag)` | World bool flag | engine `src/server/game/shardfile/decisions.ts` |
| 11 | `timerLeft(timer)` | Nonnegative seconds remaining; local declared timer | engine `src/server/engine/script/decision.ts` |
| 12 | `random()` | Seeded engine `src/server/engine/script/decision.ts` |
| 13 | `actorInZone(actor, zone)` | bool; circular xz quest region | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 14 | `playersInZone(zone)` | 0 or 1 for the single local player | engine `src/server/game/shardfile/decisions.ts` |
| 15 | `moving(actor)` | Whether decision owner has a move runner | engine `src/server/game/shardfile/decisions.ts` |
| 16 | `strikeState(actor)` | 0 idle, 1 windup, 2 active, 3 recover, 4 cooldown | engine `src/server/game/shardfile/decisions.ts` |
| 17 | `playerFlag(player, flag)` | Local player's decision-owned flag; another player refuses | engine `src/server/game/shardfile/decisions.ts` |
| 18 | `spawnGroupAlive(spawn)` | Live member count for a declared creature group or script spawn group; an actor spawn id returns 0/1 | engine `src/server/game/shardfile/decisions.ts` [format/decisionBindings.ts](../src/format/decisionBindings.ts) [format/decisionBindings.ts](../src/format/decisionBindings.ts) |
| 19 | `bearing(actor, target)` | `atan2(dx, dz)` | engine `src/server/game/shardfile/decisions.ts` |

`ws_list` writes at most 96 finite f64 slots to an aligned in-memory range;
generated `Read` list calls return the slot count and `List.at(index)` retrieves
values until the next list call. Ground/navigation xz inputs must stay within
±250; navigation requires the supplied navigation owner.
engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/as/ws.ts` engine `src/server/game/shardfile/decisions.ts`

| Id | List `Read` | Response | Source |
|---|---|---|---|
| 1 | `actorsInZone(zone)` | Non-player actor handles, sorted ascending, truncated to capacity | engine `src/server/game/shardfile/decisions.ts` |
| 2 | `playersWithin(actor, radius)` | Local living player handle if within 3D radius; radius ≥ 0 | engine `src/server/game/shardfile/decisions.ts` |
| 3 | `groundHeight(x, z)` | One y value (or none at zero capacity) | engine `src/server/game/shardfile/decisions.ts` |
| 4 | `nearestWalkable(x, z)` | xyz triple or empty | engine `src/server/game/shardfile/decisions.ts` |
| 5 | `path(actor, target)` | At most 32 xyz triples / 96 slots; agent body radius, search bound 128 | engine `src/server/game/shardfile/decisions.ts` |
| 6 | `radial(yaw, radius)` | xz offset `[sin(yaw) * radius, cos(yaw) * radius]`; radius 0–10,000 | engine `src/server/game/population/spawnScript.ts` |

There is **no v1 raycast/overlap query**. Those belong to v0's separate
`env.query` protocol (`raycast=1`, `overlap=2`, `nearest=3`, `path=4`).
[format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/server/engine/script/queries.ts`

## Commands and authority

The row's `commands` is a capability whitelist; IDs, finite values, owned
actors, observed targets and mechanic-specific bounds are checked before the
batch can stage. Generated `Do` helpers write the following records (unused
trailing slots are zero). The game handlers currently read `[op,target,a,b]`;
this does not promise validation of every unused slot.
engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` sharddev `packages/sdk/src/sharddev/as/ws.ts` engine `src/server/game/shardfile/decisions.ts`

| Id | Command / record after op | Status and authority | Source |
|---|---|---|---|
| 1 | `move`: `[actor, move, target, 0]` | Works: own body, declared engine move; target required for stalk/dive/takeoff/ring-run; engine runs motion each fixed step | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 2 | `strike`: `[actor, strike, target, 0]` | Works: own actor, declared strike, nonzero target; actual strike owner may decline and emit done/false | engine `src/server/game/shardfile/decisions.ts` |
| 3 | `stop`: `[actor, 0, 0, 0]` | Works: stops own move; cancels a windup, does not forcibly cancel later strike phases | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 4 | `field`: `[actor, field, value, 0]` | Works: own actor, declared public numeric shared field, type/bounds checked | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 5 | `spawn`: `[0, spawn, 0, 0]` | Spawn owner resolves declared recipe/species/site and available capacity; a group binding creates only its own slot | engine `src/server/game/population/spawnScript.ts` |
| 6 | `despawn`: `[actor, 0, 0, 0]` | Spawn owner retires its bound body through the real roster/manager | engine `src/server/game/population/spawnScript.ts` |
| 7 | `flag`: `[playerOr0, flag, bool, 0]` | Works: 0 means world; otherwise only observed local player | engine `src/server/game/shardfile/decisions.ts` |
| 8 | `timer`: `[0, timer, seconds, 0]` | Works: own declared timer, ≥ 0 seconds; 0 cancels, deadline must fit safe tick range | engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` |
| 9 | `signal`: `[0, signal, value, 0]` | Works: declared signal; game catalogue currently supplies mover-end IDs | engine `src/server/game/shardfile/decisions.ts` [format/decisionBindings.ts](../src/format/decisionBindings.ts) |
| 10 | `grant`: `[playerOr0, fact, 0, 0]` | Works with authoritative fact port; dedupe by binding, target, fact | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 11 | `reward`: `[playerOr0, reward, 0, 0]` | Works through same ledger fact port/dedupe; only local player or 0 | engine `src/server/game/shardfile/decisions.ts` |
| 12 | `cue`: `[actorOr0, cue, 0, 0]` | Works: a `decision.cue:<id>` view call to every page (H22, below) | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 13 | `channel`: `[0, channel, value, 0]` | Works: a standing `decision.channel:<id>` view call (H22, below) | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` |
| 14 | `impulse`: `[target, impulse, 0, 0]` | Refused at installation; **boss host** feature commit must own it; registry has no impulse IDs yet | engine `src/server/game/shardfile/decisions.ts` [format/decisionBindings.ts](../src/format/decisionBindings.ts) Jake's G484 |
| 15 | `encounter`: `[0, verb, value, 0]` | Works only for own encounter binding: 1 phase, 2 win, 3 fail; encounter validates value | engine `src/server/engine/script/decision.ts` engine `src/server/game/shardfile/decisions.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 16 | `weather`: `[0, weather, 0, 0]` | Refused at installation; **weather reactions** feature commit must own it | engine `src/server/game/shardfile/decisions.ts` Jake's G484 |
| 28 | `actorChannel`: `[ownActor, index, value, 0]` | ONE-FORMAT CC28: sets the creature's own actor channel `index` (0..3, its body's `channels` order) to `value` (0..1); the wire carries it to every page as animal fields 25 to 28 | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) |
| 100 | `view.channel`: `[0, channel, value, 0]` | Not wired: no v1 view runner; refused by sim host | engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 101 | `view.clip`: `[actor, clip, 0, 0]` | Not wired: same restriction | engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 102 | `view.vfx`: `[actor, cue, 0, 0]` | Not wired: same restriction | engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 103 | `view.sound`: `[actor, cue, 0, 0]` | Not wired: same restriction | engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 104 | `view.visible`: `[actor, bool, 0, 0]` | Not wired: same restriction | engine `src/server/engine/script/decision.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts` |
| 105 | `view.field`: `[0, fieldId, value, 0]` | Reserved; no runtime adapter after Z9. Simulation bindings refuse it. | engine `src/shared/engine/world/easedFields.ts` |

These four refused sim commands fail even if never executed: listing the
capability is sufficient to refuse `ShardDecisions` construction. There is no
`mover` command. G484 keeps winch/well behavior in interaction rows; `view.field`
105 remains the optional future fallback. G484 keeps Signal dusk on an
eased-field row by preference.
engine `src/server/game/shardfile/decisions.ts` [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) Jake's G484

Z9 removes the unused isolated `ViewFieldHost` and its tests. The approved
weather field table selects first-match flag targets, snaps on loaded saves
and eases during play. It does not own simulation flags, saves or replication.
[Weather field rows](../src/format/easedFields.ts)

### Where each output reaches the page (WASM-HOST H22)

A cell runs every sim script, so an output reaches a player only on the
wire. Each row names its path and the engine test that seats pages on a
room and sees it arrive. A *view* is a view call (a `NetView`, by name);
a *row* is an entity row of the animal, script, state or flag class.

| Output (v1 id) | Reaches the page as | Proof (engine test) |
|---|---|---|
| move 1, stop 3 | animal row: position, state | encounter-room |
| strike 2 | animal row (hp), combat event | script-outputs-page |
| field 4, own actor | `pose:<id>.<name>` view, if read | net-pose-inputs |
| field 4, target 0 | public `state` row (the scene lane) | shard-net |
| spawn 5, despawn 6 | animal row joins or leaves | quest-spawn-capability |
| flag 7, world | flag row | script-outputs-page |
| flag 7, player | `phase` event, to that player only | quest-phasing |
| timer 8, signal 9 | nothing: inside the sim | none |
| grant 10, reward 11 | `ledger` event, to its owner only | net-ledger |
| cue 12 | `decision.cue:<id>` view, [x, y, z] | script-outputs-page |
| channel 13 | `decision.channel:<id>` view, standing | script-outputs-page |
| impulse 14, weather 16 | refused at install: no owner | none |
| encounter 15 | encounter row: phase, bars, moments | encounter-room |
| body.* 17 to 22 | the prop's own `script:<id>` row | driftwood-barrel-grid |
| lockable 23, actorChannel 28 | animal row fields 25 to 29 | actor-channels |
| heal 24 | animal row (hp), as strike 2 | script-outputs-page |
| pull 25, root 26 | player motion; `effect.root` status | net-status-effects |
| ability 27 | animal row, strike tell view | net-ability-tell |
| view.* 100 to 105 | page side only: a sim row refuses them | none |

| Output (v2) | Reaches the page as | Proof (engine test) |
|---|---|---|
| state, fields (kinds 2, 6) | as v1 field 4 | net-pose-inputs |
| commands (kind 10), v1 ops | as that op's v1 row above | (above) |
| world impulse 14 | player motion, through the player loan | none on a cell |
| world dismount 23 | `dismount` ride event | net-ride |
| world ignite 24 | the cell field owner's own rows | none on a cell |
| world taming 26 to 39 | horse rows and owned lines | served-lead-taming |
| page output op25 | the elite page bank: page-run only | none on a cell |
| view module (`ws_view`) | runs on the page itself | none |

A signal moves only what the sim owns; a mover it moves is its own
`script:<id>` row. A cue view's args are where its actor stood, or none
for actor 0.

A decision's `cue` and global `channel` reached only `publication()`,
which only the bake reads, so from a cell no page heard them (MMO audit
M8). H22 sends them through the existing view calls, with no new wire
field: a cue names its `audio.cues` id and where its actor stood; a
channel names its `clientChannels` id and its value, and stands, so a
page that joins later hears the last value. No pin page presents either
today: no pin script emits `cue`, and the one `channel` user is
Driftwood's returns program, which runs in its keeper bake.

No pin declares a v2 world action or an op25 page output yet, and a cell
lends no owner for them: `nativeAssemblyHosts.ts` installs spawn scripts
with no world loans, and `eliteFeature.ts` builds elites with no page
effect owner. A script that declares one is refused at install, never
dropped. The H13 port that first declares one lends its owner and adds
its page test, as the taming owner did.

## Bindings: bodies, lifetimes and IDs

The built schema accepts exactly one of `{encounter: id}`, `{quest: id}`,
`{zone: id}`, `{shard: true}`. These choose lifetime; the row's `actors` aliases
choose the bodies it controls. Encounter self is its entity handle (which must
also be owned); other built binding kinds use self=0. Therefore actor/player
scoped slots currently require an encounter self, whereas binding-scoped slots
work with any kind. [format/decisionScripts.ts](../src/format/decisionScripts.ts) engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` engine `src/server/engine/script/decision.ts`

| Binding | Active when | Source |
|---|---|---|
| Encounter | Boss state is `fight` | engine `src/server/game/shardfile/decisions.ts` |
| Quest | Started and incomplete | engine `src/server/game/shardfile/decisions.ts` |
| Zone | Local player is inside the declared region | engine `src/server/game/shardfile/decisions.ts` |
| Shard | Always while installed | engine `src/server/game/shardfile/decisions.ts` |
| Borrowed body | Existing body's controller says fighting; original owner supplies body, combat, fixed-step and save ports | engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/borrowedDecisions.ts` engine `src/server/game/shardfile/borrowedDecisions.ts` |
| Spawn group | One logical binding per declared actor, with actor-scoped slots and an owned self handle | [format/decisionScripts.ts](../src/format/decisionScripts.ts) [format/decisionScripts.ts](../src/format/decisionScripts.ts) |

An actor/body cannot have two decision controllers. Native actors must have
`brain: null`; borrowed actors must resolve to existing runtime spawn declarations.
No row creates a replacement body. Borrowed decision owners can use separate
DecisionHosts, so sharing one Wasm instance is not a shard-wide guarantee.
engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/borrowedDecisions.ts` engine `src/server/game/shardfile/borrowedDecisions.ts`

Aliases resolve through real platform registries, not row order or guessed IDs.
Most catalogues sort stable names and allocate positive handles; public field IDs
come directly from declared state. Player handle is `0x7fffffff`; 0 is the
no-target sentinel. Timers are sorted local names with IDs starting at 1.
The game allocates binding IDs as row index+1 and instance=0, so row order is part
of binding identity, seed stream and save compatibility.
[format/decisionBindings.ts](../src/format/decisionBindings.ts) [format/decisionBindings.ts](../src/format/decisionBindings.ts) [format/decisionBindings.ts](../src/format/decisionBindings.ts) [format/decisionBindings.ts](../src/format/decisionBindings.ts) engine `src/server/game/shardfile/decisions.ts`

## Limits, cadence and failures

| Limit | Built behavior | Source |
|---|---|---|
| Scheduling | Fixed steps are consecutive 60 Hz ticks; decisions only on every sixth tick (~10 Hz), only with queued events (or, for an `inputs` row, waiting edges); optional tick events at 1/2/5/10 Hz, and 30 Hz (every second tick) for an abi '2.0' row with its `tickReason` (H8) | [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` |
| Calls | At most 64 binding calls per decision tick, in ascending binding ID; fuel exhaustion carries later queues | engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` |
| Rows/modules | Schema ≤ 64 rows, ≤ 8 distinct modules; host ≤ 8 module instances | [format/decisionScripts.ts](../src/format/decisionScripts.ts) engine `src/server/engine/script/decision.ts` |
| Inbox | ≤ 16 events delivered per call; remainder carried; **pending queue grows, no total queue cap here** | engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` |
| Commands | ≤ 32 per call, ≤ 128 per decision tick; quota excess refuses the call | engine `src/server/engine/script/decision.ts` |
| Spawns/timers | ≤ 4 spawn commands / ≤ 8 timer commands per call; spawn-owned recipe and capacity checks; ≤ 64 declared timer names | engine `src/server/engine/script/decision.ts` engine `src/server/game/population/spawnScript.ts` [format/decisionScripts.ts](../src/format/decisionScripts.ts) |
| Fuel | Default 400,000/call, 2,000,000/decision tick; configured ceilings 2,000,000 and 8,000,000 | engine `src/server/engine/script/decision.ts` |
| Query cost | 256 fuel per scalar/list; no separate v1 query-count quota | engine `src/shared/engine/script/decisionModule.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` |
| Depth/structure | Depth 64; ≤ 256 KiB module, 512 functions/types, 128 globals, 1,024 locals/function | [format/scriptAbi.ts](../src/format/scriptAbi.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) |
| Memory | Fixed 1–4 × 64 KiB per module; memory.grow refused; initialized image retained alongside live memory, plus module/global bookkeeping; not v0's three-copy 24 MB policy | [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) [format/scriptAdmission.ts](../src/format/scriptAdmission.ts) engine `src/shared/engine/script/decisionModule.ts` engine `src/shared/engine/script/decisionModule.ts` |
| State/params | ≤ 16 declared slots, ≤ 32 finite parameters | [format/decisionScripts.ts](../src/format/decisionScripts.ts) engine `src/server/engine/script/decision.ts` |
| AS source | Compiler requires explicit standalone ceiling or floor(legacy lines / 10); counts every authored .as including unused imports/sources, excluding comments/blank lines | sharddev `packages/sdk/src/sharddev/buildDecisionScripts.ts` sharddev `packages/sdk/src/sharddev/buildDecisionScripts.ts` sharddev `packages/sdk/src/sharddev/buildDecisionScripts.ts` sharddev `packages/sdk/src/sharddev/decisionSource.ts` |
| Failure budget | Third accumulated refusal disables binding; successful calls do not clear prior failures; fallback is invoked once on disable | engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` |

Metering is deliberately coarse: compilation inserts a positive charge at every
implementation entry and loop header (`bytes.length * 4 + 128 * functionCount +
1024`); every function is wrapped with enter/leave. No optimization follows
instrumentation. Finite guards also charge one fuel. Fuel is an accounting
budget, not milliseconds or an exact instruction count.
sharddev `packages/sdk/src/sharddev/bake/compileScript.ts` sharddev `packages/sdk/src/sharddev/bake/compileScript.ts` sharddev `packages/sdk/src/sharddev/bake/compileScript.ts` sharddev `packages/sdk/src/sharddev/bake/compileScript.ts` engine `src/shared/engine/script/decisionModule.ts`

The game's fallback behavior is literal: `hold` leaves existing mechanics alone;
`reset` stops owned actors and retries an encounter binding; `skip` stops owned
actors, without advancing a quest or encounter. All three leave the script
disabled. A later `start` enqueue can clear disabled/failures, reset slots,
timers and RNG; ordinary stop/start does not reset healthy slots/RNG.
engine `src/server/game/shardfile/decisions.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts`

## State, save behavior and determinism

Only declared bool/i32/f64 slots are durable guest state, stored by name per
logical binding. Bounds and types are checked after the call and on restore.
Scope (`binding`/`actor`/`player`) imposes ownership checks; the host does not
create a separate player-indexed storage bank. `local` is accepted only by the
isolated client view host, and never by the simulation owner. [format/decisionScripts.ts](../src/format/decisionScripts.ts) [format/decisionScripts.ts](../src/format/decisionScripts.ts) engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/game/shardfile/decisions.ts`

The engine snapshot includes tick, binding/script/stateVersion identities,
named slots, remaining timers, RNG counters, failures/disabled/enabled state,
pending events, last-call tick, and staged commands plus their next slots/timers/
RNG and observed handles. It excludes guest memory/globals and metrics. Restore
validates and re-prepares staged transactions without invoking Wasm, then installs
the continuation. It requires the **same** stateVersion; format migration-chain
validation is not automatic migration of these snapshots.
engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` [format/decisionScripts.ts](../src/format/decisionScripts.ts)

The game additionally saves enabled bindings, public actor fields, channels,
player flags, zone/phase observations, move-runner state and strike tracking.
Body/encounter/strike-runner state belongs to the existing owners; the game
registers its continuation with `SimHost.onStep`. Borrowed owners explicitly
save/restore both decision and real strike-runner continuation. Loading does not
replay init, start handlers, rewards or presentation edges. Contract mismatches
refuse, with a narrow exception for mechanically equivalent borrowed view-channel
program edits. A seat's book part saved under an older script contract is the
other exception: it throws `ScriptStateMismatchError`, the part restarts from
its declared start and the seat sits with the rest of its doc (WASM-HOST H7,
W17). A v2 lane's part holds its declared state slots, never guest memory: the
Driftwood director's fell from 136,976 characters to 5,797. engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/borrowedDecisions.ts`

Simulation time is integer ticks; timers use tick deadlines and generated
`Clock.dt` is elapsed simulation time. The production seed is
`[identity.seed >>> 0, 0]`, with binding id, instance (currently 0) and saved RNG
counter mixed into `Read.random()`. Failed calls discard the staged RNG advance;
restoring preserves its continuation. Author globals cannot retain hidden RNG
state because the module rewinds every call. engine `src/server/game/shardfile/decisions.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/shared/engine/script/decisionModule.ts`

The import whitelist exposes no wall clock, entropy, DOM, filesystem or arbitrary
host call. Deterministic continuation requires the same admitted bytes, binding
identities, event order and authoritative read/list replies; it does not make
physics/navigation or host `Math.atan2` results bit-identical across platforms.
Lists sort returned handles; trace ports can record exact read/list replies.
[format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts`

## Legacy v0

V0 remains a separate numeric protocol: `abi_version`, `init`, `in_ptr/in_cap`,
`out_ptr/out_cap/out_count`, `on_tick`, `__start`; `env.query` instead of v1 reads/
lists. `ScriptLane`/`ScriptComposition`, native behavior builds, client scripts
and `DirectorLane` still use it. Director events are typed input/output rows,
not v1 command/event IDs: the director admits event-only effects, can dispatch
at zero elapsed time using the same tick allowances, and saves guest memory/
globals with its host checkpoint. V0 is retired per shard and deleted with its
last user (G484), not silently reinterpreted as v1.
[format/scriptAbi.ts](../src/format/scriptAbi.ts) engine `src/server/game/shardfile/scriptComposition.ts` engine `src/client/game/shardfile/clientScripts.ts` sharddev `packages/sdk/src/sharddev/buildBehaviour.ts` engine `src/shared/game/plugin/director.ts` engine `src/shared/game/plugin/director.ts` engine `src/shared/game/plugin/director.ts` engine `src/shared/game/plugin/director.ts` Jake's G484

## Gaps between the design and code

These are findings, not additional API promises or code changes:

- **Interaction:** the design says no caller, but native simulation already
  routes picker-selected interactions to `ShardDecisions.interact`. G484's
  first-script proof remains required.
  the 2026-10-17 WASM API design note (singleplayer, retired) engine `src/server/game/plugin/simulation.ts` engine `src/server/game/shardfile/decisions.ts` Jake's G484
- **Membership:** `player.join/leave` are delivered on binding lifetime changes,
  despite the design's “id only” status. They do not prove multiplayer joins.
  Spawn-owned programs produce `spawned`; `strike.target` still lacks a
  producer in the decision owner.
  the 2026-10-17 WASM API design note (singleplayer, retired) engine `src/server/game/shardfile/decisions.ts` engine `src/server/game/shardfile/decisions.ts` sharddev `packages/sdk/src/sharddev/decisionScriptBindings.ts`
- **Group API:** G484(a)'s spawn-group binding and skitterer port landed in
  `9c6361f6b` / `74c87e851`. A `{ spawnGroup: id }` binding expands into one
  logical binding per declared actor, with actor-scoped slots and an owned
  self handle. `spawnGroupAlive` counts live members of creature groups or
  declared script groups; actor spawn ids retain their 0/1 behavior.
  [format/decisionScripts.ts](../src/format/decisionScripts.ts) [format/decisionScripts.ts](../src/format/decisionScripts.ts) [format/decisionBindings.ts](../src/format/decisionBindings.ts) engine `src/server/game/shardfile/decisions.ts`
- **Refused operations:** generic decision rows still refuse spawn/despawn;
  owned population/elite programs bind them to concrete native/page bodies.
  Impulse and weather remain install-time refusals. No mover command exists. View
  ids 100–105 lack runtime adapters after Z9; weather field tables supply
  eased presentation state without a view guest. engine `src/server/game/shardfile/decisions.ts` [format/scriptAbiV1.ts](../src/format/scriptAbiV1.ts) engine `src/server/engine/script/decision.ts` Jake's G484
- **Saves:** migration chains are checked by format admission, but decision
  restore requires exact stateVersion; it does not run those migrations.
  Player-scoped state is per binding with owner validation, not a multiplayer
  player map. [format/decisionScripts.ts](../src/format/decisionScripts.ts) engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts`
- **Bounds/fallbacks:** 16 events bounds a delivered batch, not total queued
  events. `hold` does not freeze an already-running move; `skip` does not
  advance story state. These are the actual implementations, not guarantees
  of queue boundedness or story recovery. engine `src/server/engine/script/decision.ts` engine `src/server/engine/script/decision.ts` engine `src/server/game/shardfile/decisions.ts`

## Stateless return projections (G475)

ReturnProgram is an additive event-only owner of ABI-v1 modules, separate from
DecisionHost's scheduled and saved bindings. It runs a single signal event in
the caller's existing death/one-second queue phase. There are no durable state
slots, timers, tick subscription, actor writes or second simulation scheduler.
The actors/return-scripts catalogue admits the module as a critical Wasm blob
in the official product inventory and native worker context. Embedded bytes must
hash to the named module. The IO layout, generated handlers, byte admission,
scratch rewind, finite guards, 400,000-fuel call bound and 32-command output
bound are the same v1 transport.

The only scalar reads are declared numeric field(0, field) observations and
random() from the explicitly lent real spawn stream. The only lists are
groundHeight(x,z) from the built-in native/page terrain and radial(yaw,radius)
with the existing [sin(yaw)*radius, cos(yaw)*radius] convention. Fields, signals
and result channels resolve in sorted declared-target order. Only declared
channel outputs may publish; duplicate/unknown channels and invalid values
refuse. A refusal rewinds the borrowed RNG and publishes nothing. The projection
has no private save payload: the caller's existing queue and RNG continuation are
still authoritative. Scheduled decision bindings retain next-step commit rules.

Driftwood uses this for scheduling, return eligibility and terrain retry policy.
Its v8 keeper adapter retains every saved field and actor/adapter order. The page
uses the same guest on its existing update clock. The generic corpse ReturnGate
is fixed-step engine mechanics driven by delay, distance and fade rows.

### Owned elite programs (G473, G484)

Named encounters use the same concrete native/page `SpawnScript` owner as
population directors. A `spawnGroup` catalogue assigns one actor-scoped v1
binding to each declared slot. Guest spawn commands may create only their own
slot through its recipe, species and site rows. Group liveness counts the
currently bound living bodies; detached rivals leave the group.

Declared strike rows bind the existing fixed-step StrikeRunner. A guest starts
an attack with `strike`; `strikeState` observes its phase, and `stop` cancels
contact and movement. Finite observed fields expose encounter phase, engagement,
leash and day weights. Data field steering remains bounded by the admitted
move's speed and turn limits. Native/page authorities retain all identity,
physics, damage and retirement operations; no shard TypeScript port is accepted.
See engine `src/server/game/population/spawnScript.ts`,
engine `src/server/game/population/scriptStrikes.ts`, and
[elite admission](../src/format/eliteFeature.ts).

### Client ambient projections

The client-only `game/population/pageLife` presenter also uses `ReturnProgram`:
`arrival`, `carcass` and `guide` requests supply finite observations and receive
validated channels. Carcass/guide decisions run at most 10 Hz; object lifetime,
flock pose packing and timed-tool interpolation remain native. Pine's
`behaviour/life.as` contains its forest rules. The product admits the same
fixed-page Wasm bytes through `actors/return-scripts`; the existing page
decision authority prepares its memory before construction. The guest owns no clock, actor or durable save state.


### Stateless population site projections

DW declares `perchScore` and `perchHeight`; Pine declares `shelterScore` and
`shelterPlace`. Site traversal supplies native `Math.hypot` distances and
preserves candidate/RNG order. Only scoring and site decisions enter AS.
Per-frame root integration remains counted native TypeScript at its original
near-pose phase, preserving absent old-save memory keys and the v8 wire (G457).

A projection may receive at most eight transient numeric candidate records.
`field(0, id)` reads the request; `field(n, id)` reads candidate `n - 1`.
These are not actor handles. Undeclared fields and out-of-range indices refuse.
The records are cleared on every exit and never enter guest or host save state.
Site selection divides its admitted list into eight-site batches, preserving
source order and the existing 400,000 coarse fuel cap per guest call.

Native and page factories share an admitted module inside the same owner scope.
An inconsistent declaration for the same module refuses; disposal releases the
scope's instance. No extra scheduler, actor controller or instance is installed.

## ABI v2 wire contract (WASM-HOST H0b)

v2 is built and ships beside v0/v1: views on Driftwood Isle, Nalati and
Nine Dragon, and Nalati's return projections; the sim lane is built and
tested but no pinned shard ships a sim module yet (2026-12-05). A
row selects v2 by its own declaration (ABI 2.0 metadata); adding v2 never
changes a v0/v1 compilation, admission, module hash or save. H13 owns the
cutover. See meta `docs/plans-jake/2026-10-20-opus-wasm-host-PLAN.md`.

The implemented build entry is
sharddev `packages/sdk/src/sharddev/bake/compileScriptV2.ts`.
Select `sim`, `project` or `view`; inference is allowed only when one authored
work export exists. The compiler keeps that work export, init and the getters.
[`admitScriptV2(bytes, { lane, ioBytes })`](../src/format/scriptAdmissionV2.ts)
verifies actual bytes before execution; the structural reader or fuel inspector
alone does not grant execution.

H13 v2 artifact metadata requires ABI 2.0, compiler revision 1 and admission
revision 1, a content hash, lane, fixed page count and full IO byte length.
`parseScriptArtifactV2` returns a frozen checked snapshot; unknown revisions
refuse, rather than selecting a different compiler or admission path. Both
`compileScriptV2` and `admitScriptV2` accept explicit revision requests and
refuse unsupported values before entering their pipelines. Metadata parsing
does not execute Wasm or verify the content hash: the native asset owner still
verifies bytes and executable admission before constructing its selected lane. The host supplies the full host-owned IO byte
length (default 656 for header/directory only), also used to reserve compiler
static data and stack outside the wire area. The
engine `src/shared/engine/script/moduleV2.ts` primitive admits one sim or
projection lane per instance and rewinds the complete image/globals before
every call. Output domain/authority validation and the remaining lane
integration below still belong to their defining hosts. Shipped v0/v1 loaders
continue to select their original paths.

The native entry owner reads a row's optional v2 declaration as strict
versioned metadata; there is no Developer switch (removed in singleplayer
`2cfb0ffc52`). Metadata grants no execution authority: the owner verifies
and copies bytes, admits that copy with its lane, host-owned IO size and
explicit compiler/admission revisions, compiles the same copy, then calls
the getters and ws_init. Refusal never instantiates a guest.

The build-only compileDualScriptV2 (sharddev
`packages/sdk/src/sharddev/test/compileDualScriptV2.ts`) receives one captured authored closure
and separate v1/v2 adapters, requires both adapters to reach every authored
file, and returns independently admitted shadow artifacts with source hashes.
It never publishes either artifact or replaces a shipping producer. CI's
test/script-v2-ports.test.ts discovers each .dual.ts port fixture, repeats
v1 compilation after v2 to check unchanged bytes, and runs the port's artifact
exercise. The initial Pine contract-helper pair is enrolled; unported AS
families still need their own adapters before H13's full-coverage cutover.

### Encoding, authority and memory

All multibyte values are little-endian. `u16` occupies two bytes,
`u32`/`i32` occupy four bytes, `f32` four,
and `f64` eight; bool columns are f64 0 or 1. Durable numeric columns are f64,
including integers, so every valid v1 i32/f64 slot round-trips without narrowing
or normalizing negative zero. Values must be
finite; integer and declared range checks precede commit. Handles are positive
local i32 values, zero means absent. The host maps them to stable declared
identities; a wire handle is never the identity stored in a save. This preserves
v1 identities that exceed 32 bits and permits remapping on restore.

There is one fixed, unshared memory per admitted module **per lane**, imported
as `env.memory`, with equal initial/maximum page counts. Sim/projection and view
never share memory. A page is 65,536 bytes; admission permits the existing 1–4
page range, preferring one page. The compiler reserves the entire IO range
outside its static data and heap. The host computes its size before instantiation:
`end = align16(io + 128 + 22*24)` followed by each aligned region's
`stride*capacity`. Static data, IO, stack and declared scratch must fit. Refuse a
layout that does not fit; never grow memory or silently drop rows. Scratch may
use the remaining admitted memory but cannot become durable sim state.

Region bases are aligned to 16 bytes; records and f64 columns to eight; f32
samples to four. The host calculates offsets, strides, capacities, ownership,
column types and capabilities from admitted metadata, retaining a copy outside
Wasm. Guest-written header/descriptors cannot grant access, change a length or
choose a renderer target. Validate against that copy before reading outputs.
Check multiplication and addition without coercing to i32 first; reject overflow,
misalignment, overlaps, negative addresses and ends beyond the fixed memory.
Every address is a byte offset, never a JS pointer or f64 slot index.

All unused header fields, descriptor flags and record padding are zero. An
unknown major/minor, region kind, flag, enum or command refuses admission/call;
there is no best-effort version fallback. A compatible additive layout requires
an explicit minor-version change and its own admission rules.

### Exports and entry order

Only memory is imported: **no function imports**, table, indirect call, start
section, shared memory, memory growth, SIMD or relaxed SIMD. Getter bodies must
be admitted constants. Executable exports have the following exact signatures:

| Export | Signature and result |
|---|---|
| `ws_abi` | `() -> i32`, constant 2 |
| `ws_io` | `() -> i32`, constant aligned IO base matching admitted metadata |
| `ws_init` | `(seedLo:i32, seedHi:i32, fuel:i32) -> i32`, remaining fuel |
| `ws_step` | `(tick:i32, fuel:i32) -> i32`, remaining fuel |
| `ws_project` | `(fuel:i32) -> i32`, remaining fuel |
| `ws_view` | `(dt:f64, alpha:f64, fuel:i32) -> i32`, remaining fuel |

The three work entries are step, project and view. A lane admits only its work
entry, plus the getters and init; unsupported work entries are absent. The view
signature includes fuel explicitly; the plan's `ws_view(dt, alpha)` names the
presentation arguments. Header values must match entry arguments. No work entry
may be called by guest code, even from an acyclic helper. Init cannot call a
work entry or itself. H2 verifies this before instantiation.

The host admits bytes, supplies fixed memory and validated layout, then invokes
init once with a bounded positive i32 budget. Compiler startup is internal to
that metered init, never an unmetered exported `__start`. Init emits no gameplay
commands or requests. After validating initialization, capture the complete
memory image and every mutable global except the private fuel global. Every other mutable global must have an
admitted snapshot export. Before
each sim/project entry and retry, restore that whole image and globals, then
write the input frame. View keeps its initialized memory between frames.

Each executable entry sets a non-exported fuel global from its argument exactly
once, decrements it by verified basic-block charges, traps on exhaustion and
returns its remaining value. The host accepts only `0 <= remainder <= budget`.
Only the entry prologue writes the initial budget; other writes must be exact
admitted charges. Read access is allowed. Direct calls must form an acyclic graph
with maximum depth 64. Float stores and reinterpret inputs receive inline finite
checks, and every published float is checked again by the host. NaN/infinity and
local abort trap without crossing into JS. H0 measures charge overhead; the
chosen charge granularity belongs to the versioned compiler/admission pair.

Charges are precharged per region (WASM-HOST H2c): the function body and each
loop body are regions, and each charge must cover its region's longest path
through the control flow, not every instruction it holds, so an if/else or a
switch pays for its longest arm and a call never runs more than it paid. A
split point (an `if` or `else` arm, the fall-through after a `br_if`, the join
after an `end`) may carry its own charge, priced at its own longest path, so a
call that skips that arm does not pay for it; admission reads the splits from
where the charges stand. sharddev splits where the split's own path reaches
its lane's floor (`V2_SPLIT_FLOORS`: views 136, sims and projections 512).
Admission takes any charge at least its price, so modules charged by whole
region still admit. Source: [format/script-fuel-path-v2.ts](../src/format/script-fuel-path-v2.ts),
[format/scriptFuelV2.ts](../src/format/scriptFuelV2.ts).

### Header and region directory

Offsets below are relative to `ws_io()`. The header is exactly 128 bytes.

| Offset | Type | Field |
|---|---|---|
| 0 | u32 | magic `0x32565357` (`WSV2`) |
| 4, 6 | u16, u16 | major 2, minor 0 (a view lane writes minor 1: kinds 23 and 24) |
| 8, 12 | u32, u32 | header bytes 128, complete IO byte length |
| 16, 20 | u32, u32 | module handle, lane (1 sim, 2 projection, 3 view) |
| 24, 28 | u32, i32 | call sequence, relative 60 Hz tick |
| 32, 36 | u32, u32 | due-binding count, player count |
| 40, 44 | u32, u32 | event count, input-edge count |
| 48, 52 | u32, u32 | query-reply count, projection-request count |
| 56, 60 | u32, u32 | candidate command count, query-request count |
| 64, 68 | u32, u32 | running binding hint, query-reply scalar count |
| 72, 76 | u32, u32 | changed view-transform count, changed view-channel count |
| 80, 88 | f64, f64 | view dt seconds, fractional fixed-step alpha |
| 96, 100 | u32, u32 | directory count 22 (24 in a view lane), directory byte offset 128 |
| 104 | f64 | absolute tick origin |
| 112, 116 | u32, u32 | view frame sequence, reserved zero |
| 120 | 8 bytes | reserved zero |

Directory entries are 24 bytes: `kind:u32, offset:u32, stride:u32,
capacity:u32, count:u32, flags:u32`. Offsets are IO-relative. Entries appear in
ascending kind order. Inactive regions have capacity/count zero and still have
the defined stride. Counts of host input regions are host-written. Counts of
output regions are proposals bounded by admitted capacities. The host clears
output counts before every call. An output count is never used to allocate.

The following are complete region/record layouts; fields follow the written
order, without implicit padding. `pad` is zero. Indices into another region are
record indices, validated together with their counts against host metadata.

| Kind | Region | Stride and fields |
|---|---|---|
| 1 | Bindings | 64: `handle,self,player,flags,stateBase,stateCount,paramBase,paramCount,observationIndex,fieldBase,fieldCount,divisor:u32`; `previousTick,currentTick:i32`; `fuelSlice,pad:u32` |
| 2 | Committed state | 8: `value:f64`, ordered by binding, then declared column |
| 3 | Candidate state | 8: `value:f64`, same shape as kind 2 |
| 4 | Parameters | 8: `value:f64`, binding-local names in lexical order |
| 5 | Standard observations | 96: `binding,self,target,validBits:u32`; `sampleTick:i32,pad:u32`; `x,y,z,yaw,hpShare,groundY,walkX,walkZ,lineOfSight:f64` |
| 6 | Declared numeric observations | 16: `field,present:u32`; `value:f64`, binding-local declared fields in lexical order |
| 7 | Players | 80: `handle,validBits:u32`; `sampleTick:i32,pad:u32`; `x,y,z,yaw,hpShare,forwardX,forwardZ,walkIntent:f64` |
| 8 | Input edges | 32: `player,action:u32`; `atTick:i32`; `phase:u32`; `x,y:f64` |
| 9 | Events | 56: `kind,binding,subject,player:u32`; `atTick:i32`; `sequence:u32`; `a,b,c,d:f64` |
| 10 | Commands | 64: `binding,op,target,request:u32`; `a,b,c,d,e,f:f64` |
| 11 | Query requests | 80: `binding,id,op,flags:u32`; `atTick:i32`; `target:u32`; `a,b,c,d,e,f,g:f64` |
| 12 | Query replies | 64: `binding,id,status,count:u32`; `atTick:i32`; `dataBase:u32`; `a,b,c,d,e:f64` |
| 13 | Query-reply data | 8: `value:f64`; each reply's slice is checked independently |
| 14 | Height grid | Byte region: 64-byte header followed by f32 heights, as specified below |
| 15 | View sample directory | 32: `binding,validBits:u32`; `previousTick,currentTick:i32`; `previousBase,currentBase,columnCount,pad:u32` |
| 16 | Public view sample columns | 8: `value:f64`, previous/current slices lent by kind 15 |
| 17 | Candidate view transforms | 80: `binding,output,element,changed:u32`; 16 column-major `matrix:f32` values |
| 18 | Candidate view channels | 8: `value:f64`, targets and dirty positions fixed by metadata |
| 19 | Projection requests | 48: `id,binding,signal,flags,fieldBase,fieldCount,candidateBase,candidateCount,candidateWidth,resultBase,resultCapacity,pad:u32` |
| 20 | Projection channels | 16: `request,channel:u32`; `value:f64` |
| 21 | Committed RNG | 64: `binding,stream,algorithm,draws:u32`; six `state:f64` values |
| 22 | Candidate RNG | 64: same shape as kind 21 |
| 23 | View arrays (view lane) | 4: `value:f32`, each lent array's current values in declared order (host-written, never read back) |
| 24 | View batches (view lane) | 4: per declared batch, `total,first,changed,pad:u32`, then `capacity` column-major 16 × f32 matrices, then `capacity × itemSize` f32 attribute values |

Kind 14 has stride 1 and a byte capacity. Its header is
`originX,originZ,cellX,cellZ:f64; cols,rows,samplesOffset,pad:u32;
waterY:f64; validBits,pad:u32`. Cell dimensions must be positive and rows/cols
at least two. Samples are row-major f32 at the IO-relative samplesOffset, finite
and inside the same region. Compute `rows*cols*4` with checked arithmetic. Bit 0
means grid present; all other bits are reserved. Samples use bilinear interpolation on the original f32 lattice, with f64
arithmetic in the native sampler's order: lerp the two x pairs, then z. Both
boundaries are inclusive, selecting the last cell at its upper edge.
Outside-grid reads refuse; they
never consult page terrain implicitly. A sim/projection grid comes only from its
native world owner. H5 uses asynchronous requests for unavailable queries.

Standard-observation valid bits 0–4 respectively mean pose, health, ground,
walkable and line of sight present. Player valid bits 0–3 mean pose, health,
forward and intent present. Absent values are zero; the SDK must test the bit
before reading a group. View-sample bit 0 means previous/current columns present;
bit 1 permits interpolation. Binding flags are enabled=1 and due=2; all other
bits are reserved. Input phases are press=1, release=2, analogue=3. Query status
is ok=1, unavailable=2, refused=3; non-ok replies have no data payload. Other
numeric enums use their v1 operation/event ids where an operation exists; new
operations require an explicit defining table before admission can accept them.
A numeric field has present=0 or 1; absent values are zero and a guest read of
an absent field traps locally. A projection's candidateCount is at most eight;
candidateWidth equals its admitted field-row width. Each candidate occupies that
many kind-6 records beginning at candidateBase. Ordinary request fields begin at
fieldBase; both ranges are independently checked. Field ids and presence cannot
grant an undeclared read. View cannot emit sim commands or queries. Projection flags and query flags are
zero in 2.0. A changed transform has `changed=1`, otherwise zero. Kind 17's count equals its
admitted record count and header offset 72 equals the sum of changed flags;
identity fields must match the target assigned to that position. Kind 18 publishes
the complete declared channel bank or none: its count and header offset 76 are
both its capacity or both zero. Frozen targets are excluded by the host's host-owned
binding table even when the guest writes those positions.

A declared view program ([format/viewProgram.ts](../src/format/viewProgram.ts)) names where each bank value lands:
the camera, a lent look's parameter, a target's visibility, opacity, colour or uniform, a slot actor's visual field, one
copy's instanced attribute, a numeric cell its owner lends by id (`cell`, read by the owner after the frame), or one
parameter of a ground tell its owner lends (`tell`): a tell's channels are exactly one shape's parameters (ring
`x, z, radius, alpha`; lane `x, z, x1, z1, width, alpha`; wedge `x, z, yaw, reach, fill, alpha`), and on landing it
draws that shape draped on the terrain, or hides at an alpha of 0.01 or less; a negative alpha leaves the tell as it is for
that landing. `arrays` are numeric arrays the owner lends by id, written to kind 23 each scheduled call. `batches` are
instanced draws the owner lends by id: before a call the host writes each kind-24 record's total as its last landed total
with first and changed zero (a call that writes nothing keeps the draw); after it, a total above the draw's copies, a
changed count above the batch's capacity, a changed range past the total, a nonzero pad, a written matrix outside the
program's bounds or a non-finite attribute value refuses the whole frame. A landed batch draws `total` copies and
writes the `changed` copies from `first` (their matrices and, with an attribute, its first `itemSize` components).
engine `src/shared/engine/script/viewProgram.ts` engine `src/client/game/shardfile/clientViewProgram.ts`

### Query operation and reply records

Query ids 4 and 5 retain the v1 list ids; 8 through 11 are v2 query ids.
Flags are zero on request headers; only the bounded point-list continuation
records described below use flags=1. A request's atTick equals its issuing entry tick. A
nonzero target is an observed body to exclude, resolved to its stable identity
before queuing. Navigation, nearest-roster and point-sight requests use target zero. The a..g fields are:

| Op | Request | Successful reply |
|---|---|---|
| 4 walkable | x,y,z,radius,0,0,0; radius >= 0 | inline x,y,z,0,0; no data |
| 5 path | fromX,fromY,fromZ,toX,toY,toZ,radius; radius >= 0 | inline pointCount,0,0,0,0; data is flat xyz triples |
| 8 ray | origin xyz, unit direction xyz, maxDistance >= 0 | inline hit (0/1), point xyz, distance; hit data is normal xyz then body handle (0 absent); a miss is all zero with no data |
| 9 overlap | center xyz,radius > 0,0,0,0 | inline bodyCount,0,0,0,0; data is unique observed body handles |
| 12 grass | pointCount,0,0,0,0,0,0 followed by bounded x/z records | inline pointCount,0,0,0,0; data is ordered grass heights |
| 13 normal | same point-list format | inline pointCount,0,0,0,0; data is ordered terrain normal Y components |
| 10 nearest | origin xyz,radius >= 0,declaredRosterCode,0,0 | inline body handle, point xyz, horizontal distance; no match is five zeroes; no data |
| 11 sight | from xyz,to xyz,slack >= 0 | inline visible (0/1),0,0,0,0; no data |

Roster codes are positive signed-i32 stable declaration values, not transient
entity handles. Each binding's native capability supplies an ordered array of
its actual actors. Nearest skips dead actors, compares Math.hypot(dx,dz) with
strict distance < radius and retains the first source-order tie. It has no
implicit self exclusion. The result copies that actor's current position and
stable identity at afterBodies, then remaps the identity at delivery. Unknown
roster capabilities refuse; no species name or global actor book is inferred.
Point sight uses the existing WORLD-only lineOfSight segment/slack law,
excluding sensors. It is delayed advisory information. Original urgent reach,
eye/chest targeting, cover and 60 Hz contact remain with their native owners.

The reply's count is its scalar data length; dataBase is a record index into
kind 13, not a byte address. Unavailable/refused replies have zero inline and
data payloads. Answer stamps are absolute while saved and relative on the
wire; delivery must occur in a later eligible entry than afterBodies answered.
Pending request targets and answer bodies retain stable identities. Local
binding/body handles are resolved afresh when marshalling a reply; stale bodies
refuse the complete batch. Capacity failures never publish a partial prefix.

Request ids increase monotonically per stable binding; the u32 high-water mark
survives delivery and save/restore. Zero, reuse and wrap refuse. Each admitted
operation reserves its worst-case scalar reply capacity while pending or ready;
all reservations must fit the fixed bank. An oversized native answer returns
explicit status refused with no partial data.

After all module candidates validate, acceptance atomically consumes the
eligible delivered replies and queues new pure query work. World commands and
columns still commit at the next fixed step. One afterBodies resolver receives
all modules' requests in stable module/binding/id order; all reply batches
validate before any ring publishes. Excluded/inactive bindings retain their
undelivered replies. Query continuations retain pending/ready phases and ids;
restore validates them without querying the world or replaying an answer.

### Tick, ordering and overflow rules

The authoritative simulation remains 60 Hz. Wire ticks and sample/event stamps
are signed i32 **relative** to the header's exact integer f64 origin. The host
chooses `origin = floor(absoluteTick / 2^30)*2^30`; absolute tick is an integer
within JS's safe-integer range. Adjacent older samples may have negative relative
ticks. Refuse a stamp outside i32 instead of wrapping. Saved ticks/deadlines are
absolute exact integers; origin is marshalling state and is recomputed on load.
No timer duration, handle, sequence or count silently wraps. A sequence exhausting
u32 starts a new host-owned epoch only at a quiescent boundary; pending work is
first saved/drained or admission pauses with an explicit refusal.

Bindings execute in stable declared identity order, independently of transient
handle assignment. Player rows sort by their stable player identity; edges sort
by `(atTick, sequence)`, events by `(atTick, sequence, binding identity)`.
Input-edge sequence is its host-owned position in that sorted batch; duplicate
positions are refused. Each row's player/subject is resolved against that entry's
observed handles and capabilities. A player observation never grants ownership
of that body. Input stamps come from the authority, which bounds receipt lag to
six ticks: a claim outside that window stamps at its receipt (WASM-HOST H20). View dt, alpha, camera, tier and wall time are absent from sim
and sim-projection frames (their header dt/alpha/frame sequence are zero).

Sim divisors are six for 10 Hz or two for an explicitly approved 30 Hz binding.
An event decision row (abi '2.0') is the shard-owned sim row (WASM-HOST H8): it
steps at 10 Hz, or at 30 Hz with `tick: 30` and its written `tickReason`, and a
row with `inputs: true` reads up to eight seats (bank 7, its target first) and
their input edges (bank 8, up to 32) in a frame widened by those two banks.
Source: [format/decisionScripts.ts](../src/format/decisionScripts.ts),
[format/decision-frame-v2.ts](../src/format/decision-frame-v2.ts).

The seats are the cell's nearest to the row's body; the nearest stays the
target, so a script written for one player plays the same with many. A seat
that leaves keeps no handle and drops its pending edges. An edge row's
`action` word is one of: jump 1, dodge 2, hover 3, lock 4 (presses, phase 1),
sprint 5, crouch 6, heavy 7, secondary 8 (holds: phase 1 when they start, 2
when they end), and attack 9, a swing or shot start whose x, y are its aim's
world direction x and z. The ids are the contract and are never renumbered.
Source: engine `src/server/engine/script/scriptSeatsV2.ts` (H20).
All bindings in a sim module share its admitted divisor; a module runs only when
`absoluteTick % divisor == stableModuleOrdinal % divisor`. This ordinal is the
module's declared identity hashed (FNV-1a, engine `scriptOrdinalV2`, WASM-HOST
H21), never a load-order index, so a dedicated cell and the in-page server give a
module the same ticks whatever else they load. Per-seat 10 Hz projections start
each seat on a hashed turn of the six steps (engine `seatCadenceStart`); only
when the call happens moves, never its rate or its dt. Finer binding staggering
requires an explicit admitted binding count/policy, never a device-dependent
choice. Each binding receives its actual last/current successful sample stamps.
A missed call advances neither state nor RNG. Input/event stamps retain 60 Hz
precision even when the next script call is at 10 Hz.

### Outputs, queries and saved continuation

The host snapshots its input identity/length metadata outside memory, then enters
once per due module. Generated glue sets the running-binding hint before a
binding and checks its fuel slice at each boundary. The hint is advisory: on a
trap, accept it only if it names a due binding. Discard all module candidates;
restore image/globals and the original frame; re-step once with that binding
excluded. A second trap skips the module. Do not rerun successfully committed
world effects. Failures accumulate per module and the third disables it. A
healthy call does not erase failure history. A refusal around a guest (a refused
capture, a native event naming a retired actor, a refused return request, a read
of a channel its module never wrote) is such a strike, three in every ABI
(`SCRIPT_STRIKES`). It is thrown as a `ScriptFaultError`, which the sim host
contains around each step, body and player and the server worker around each
cell: one bad module stops only itself (WASM-HOST H24, H24b). Fuel stays the
only bound on a call (W2). No guest can refill fuel by calling
another export or invent a binding by rewriting its directory.

Validate every candidate column, command, capability, ownership reference,
integer, count and RNG continuation before staging anything. Preserve the v1
quotas: 32 commands per call, 128 per tick, four spawns and eight timers, enforced
by the host over all bindings/calls in its authority. A full output/request ring
refuses that call atomically; no partial prefix, truncation or overwrite of
pending work. Requests and replies use unique nonzero request ids scoped to the
stable binding. Their capacities are declared by host metadata and must fit the
fixed memory; no guest chooses an allocation size.

Sim commits the validated transaction at the next fixed step, retaining v1's
ordering. Queries are answered in that tick's `afterBodies` phase and delivered
to the next eligible sim entry, not synchronously. Pending queries, input/events,
staged commands, timers, columns, RNG and failure state belong to the saved host
continuation, keyed by stable identities. Restore validates and re-prepares it
without running init/start or replaying rewards. Contact goes through existing
60 Hz strike/held-melee owners, never through the query ring.

RNG algorithm 1 is the current `engine/core/rng.ts` Mulberry32 continuation:
state columns 0–2 are `state,initial,scrambledFork` (0/1); remaining columns zero.
Algorithm 2 is `engine/script/decision.ts`'s current seed/binding/instance/counter
mix: columns are `seedLo,seedHi,counter,logicalBindingId,instance,0`. Seeds and
Mulberry states are exact u32 values; logical ids/counters remain exact safe
integers in f64. Input draws is zero; a candidate reports its u32 draw count.
The host checks its next state/counter against that count and the pinned
algorithm, preserving initial/identity fields. Projections borrow the caller's
stream and commit its advance only with all channels; refusal rewinds the loan.
No random stream is reseeded because a transient handle changed.

The memory-only AS SDK `random(stream)` writes candidate continuations in kind
22, copied from kind 21 at entry. `format/scriptRngV2#prepareV2Rng` snapshots
the admitted binding/stream/algorithm tuple before entry and checks the complete
candidate bank against its reported draw counts. Inactive or excluded bindings
cannot advance. The native owner commits the copied candidates only with its
validated state/command transaction; refusal or a re-step advances no stream.

For explicit SpawnScript v2 effect declarations, kind-10 op25 is a finite
page output: target is the declared action id, a..d are its exact f64 operands,
and request/e/f are positive zero. The declared action grammar fixes arity;
unused operands are positive zero. World op14/23/24 use their existing concrete
player/mount/cell-field rights. All branches of a mixed bank validate before
any native operation; unknown ops or malformed suffixes refuse the whole bank.
The production actor owner stages commands in nondecreasing binding order,
retaining each binding's emitted order and the existing 32/128 quotas.

Only explicitly external/v2 staged records carry bounded six-word command
records inside the same native continuation. V1 staged/save bytes remain
unchanged. Native commit prepares the page bank for the original entered
post-update drain; it does not execute those page effects early. Actor pointers
are transient original declared-slot references, never saved or resolved again
mid-bank. In-memory f64 values preserve signed zero; JSON persistence retains
its existing numeric zero canonicalization.

Projection requests are synchronous, stateless and channel-only. Independent
requests may share one call; dependent requests require staged continuations,
never a reentrant guest callback. A failed batch publishes no channel or RNG
advance. Families are explicitly tagged sim or view: sim observations and ground
are renderer-free; view families cannot write simulation or durable columns.

Format 0.86 adds two opt-ins to a v2 return projection (WASM-HOST H13). A row
that declares `batch: {requests, rows}` answers up to that many independent
requests in one call, one reset and one crossing: per request its signal and a
slice of sparse field rows (kinds 4 and 6), each output tagged with its request
index; misses and replies scale with the requests. A row that declares
`queries: ['groundHeight']` gets miss, reply and reply-data banks (kinds 11 to
13), answered by its owner host, and is re-run for up to 8 rounds. Rows with
neither keep their frame. Weather reaction rows take an optional v2 candidate
beside their v1 witness, checked by the same schema.
Source: [format/returnProjectionV2.ts](../src/format/returnProjectionV2.ts).

A sim read (WASM-HOST H18, W18; section `sim/reads`) is how a sim-read value
leaves the view lane: whatever the sim reads of a body or a slot runs on the
server as a stateless v2 project module at the sim rate (10 Hz, or 30 Hz with
its reason). A `species` read asks once per live body of that species, its
fields the body's (`dt`, `alive`, `ground`, `x`, `y`, `z`, `yaw`, `seed`,
`scale`, `attackPhase`, `mem:<key>`, `has:<key>`), and writes its `yOffset`.
A `slot` read asks once for a slot a native owner lends, reading
`source:<name>` and writing `cell:<name>`. Each `carry` name is a field and a
channel `carry:<name>`, kept per body or slot and saved as a named column,
never guest memory. The page keeps its view modules for what it draws; the
server runs no view module.
Source: [format/sim-reads-v2.ts](../src/format/sim-reads-v2.ts).

### View persistence, interpolation and rate control

Each view binding receives its own previous/current sample ticks and declared
public columns. For divisor `d`, compute the delayed render tick
`relativeTick + alpha - d`, then clamp
`(renderTick - previousTick)/(currentTick - previousTick)` to [0,1]. Equal/missing
stamps hold the latest valid pose; there is no extrapolation. This handles
staggered modules without treating their samples as if they arrived every frame.
The fixed-step alpha is finite in [0,1]; view dt is finite and nonnegative.
It accumulates the existing paused/clamped presentation-clock deltas since the
last scheduled view call, including skipped display frames, rather than slowing
animation by dividing elapsed time with the call rate.
Neither value is ever passed to sim. There is no local-player prediction; the
native held-melee host applies the declared cancel/combo table at 60 Hz.

View memory persists, but output authority does not. Before upload, validate
complete changed transforms/channels against the host's declared targets and
translation/scale/shear bounds, then clamp admitted presentation ranges in place.
Set `needsUpdate` only after the whole frame validates. The host does not
re-enter that view module before the renderer consumes that frame's uploads. A trap/refusal uploads
nothing and freezes the identified binding at its last good GPU data; an invalid
hint freezes the module. Frozen output targets are excluded from future uploads.
After context loss, hide frozen bindings instead of uploading possibly damaged
CPU memory. Only a new lane (zone re-entry rebuilds it) recovers them;
view memory and rate counters never enter a gameplay save.

Rate policy is host-owned and client-only. Start at display rate; halve after
three successive scheduled calls whose **total** view cost (marshalling, guest,
validation and renderer adapter) exceeds the admitted view-time target. Never
schedule below 15 Hz while the display can supply 15 Hz; when it cannot, run on
every displayed frame. Recompute the halving limit when display rate changes.
At a reduced rate, recover one halving level after 120 successful scheduled calls
each below half the time target, then start a fresh window. A trap is a failure,
not a cheap recovery sample. Reset overrun/recovery windows on a rate change.
H0 establishes the time target; these thresholds specify the policy rather than
claiming a phone measurement. H14's ≤1 ms/20-binding acceptance remains separate.

H1–H6 rejection coverage must include forged lengths/offsets, arithmetic overflow,
NaN/reinterpret stores, unmetered paths, direct entry-to-entry fuel refill,
recursive/deep calls, hidden memory/global state, stale player handles, per-binding
sample stamps, ring overflow and mixed valid/invalid transaction output. No v1
fallback is permitted for a refused v2 binary, and no shipped v1 bytes change
merely because this additional contract is present.


### H4 native actor projection bindings

A lane-project request may be bound to an original actor callback by finite
actor-projection rows. Named ObservationColumnsV2 columns copy the original
actor memory, pose, explicit context and hit/request facts at that slot. Native
bearing, wrapped-heading and horizontal-distance columns retain the original
floating-point geometry observations. They perform no mutation or RNG draw.
AS returns channels; the binding validates the complete scalar/operation bank
before applying ordered native memory, pose, attack, motion, contact and sound
operations synchronously. It adds no staged actor command, persistent outbox,
clock, body or save envelope. The existing actor/group snapshot owns memory.

This is distinct from SimBatchV2's staged actor commands. Group decisions that
need AS-chosen queries must use the bounded H5 request/reply protocol and their
original group continuation; they are not silently implemented as synchronous
imports or as a second per-member clock.



H4 actor steps support explicit caller-dt rows as well as elapsed-clock rows.
Cadence checks precede all observation capture. Crowd and nearest-roster
columns are finite selectors over borrowed native owners; each due capture
queries a declared straggler distance once and scans each requested ordered
roster once, sharing the results across its scalar columns. Dead candidates
are skipped, horizontal distance is strict, and first-live ties are retained.
No whole-world frame is captured. A borrowed scratch point retains the
original absent-straggler observation law.

Actor navigation, look-position, confinement and positioned sound remain
ordered synchronous native operations. The original RNG is accepted only
after the complete output/port preflight. Optional memory channels do not
overwrite absent outputs. Page and native rows may differ in original dt,
timestamp and sound ownership while running the same selected AS law.

### H4 group-bank continuation values

Group-bank rows use the existing kind 2/3 original/candidate f64 columns. A
nullable finite number occupies a presence word plus a value (positive zero
when absent); booleans and enums use finite integer codes. Reference words are
explicit native-loan handles, zero for null, with group/slot/stable identity and
original wire spelling pinned outside Wasm. Ordered lists store count followed
by bounded handles and positive-zero unused words. They preserve dead-member
slots and original list order; only the existing owner despawns a slot.

Group candidate publication validates the complete typed bank and original
scope/reference loans first. It adds no saved clock or second continuation.
The AS claim helper reads and updates the same candidate bank, using the
original director's bounded held-member mask. It does not import a claim
callback or allocate tokens in another owner. Module admission and the active
module count are unchanged by this codec/helper prerequisite.

### Taming service commands (G484, G600 L9)

The command region's existing 64-byte records carry these operations.
`request` is zero, operands are finite f64, flags are exactly 0 or 1, and
all unused operand words are positive zero. Native binding metadata names
an exact taming service, herd or actor loan; numeric handles never become
saved identities. Unknown operations, unowned ids, wrong kinds, invalid
operands and over-quota suffixes refuse the entire bank before effects.

| Op | Target loan | Operands in order |
|---|---|---|
| 23 | taming service or mount | thrown flag; same existing dismount operation |
| 26 | herd | trust delta, has-alert flag, alert (0–100) |
| 27 | herd | alert ownership flag |
| 28 | herd | lead-away x, z |
| 29 | actor | breaking flag; native mount result returned to the same call |
| 30 | service | nonnegative hurt amount |
| 31 | actor | buck (0–1), direction (-1 or 1), rear (-1–1), kick, toss, yaw delta |
| 32 | service | adoption x, z, yaw, upgrade flag; returns the original adopted actor |
| 33 | actor | upgrade flag; original bond persistence and notification |
| 34 | herd | release stallion; no operands |
| 35 | actor | hide stallion; no operands |
| 36 | actor | retire previous companion; no operands |
| 37 | service | breaking presentation flag |
| 38 | service | notice id: trust=0, start=1, thrown=2 |
| 39 | service | player yaw, pitch (-pi/2–pi/2) |

`prepareV2WorldActions` borrows the existing riding/taming services,
preflights all loans and pins callables before returning ordered operations.
Each operation fences scope retirement and owner replacement again. It adds
no body, registry, clock, random stream or save owner. Mount refusal prevents
player-pose, entropy and continuation changes. Pose effects run before the
bond position/yaw capture; dismount, release, hide, retirement, adoption,
mounting and bond publication retain their original order in the same call.

`ReturnProgram.prepareWorld` lends the existing selected projection's
prepared channels, world actions and acceptance function. An optional RNG
loan is its original stream. The caller validates its complete continuation
and native bank before acceptance. Pure projection calls supply no action
rights. Nalati replaces its mounted executable with one ABI2 projection;
its original ABI1 witness remains inline, without a ninth executable.

### Ordered group projection transport (H4, G621 R10a)

GroupStepV2 in engine/script/groupStepV2 runs one reusable ABI2 projection
executable over a borrowed original group bank and ordered member slots. It
adds no group, actor, scheduler, clock, random stream or save owner. The native
owner calls prepare at its original group-decision or member-drive slot,
passing the admitted group identity/handle/signal, absolute tick, SAME state
bank, original member column owners and scoped reference loans. Death retains
its slot; only explicit native despawn removes it. Each reference includes the
actual AnimalSim body, stable wire id and original group/slot/identity. Foreign,
duplicate, replaced and retired loans refuse before publication.

format/scriptGroupStepV2 declares the finite bank, per-member observation
columns, member/output capacities, signal names and operation arities. Columns
are flattened by slot then lexicographic column name; groupStepColumnV2 returns
the zero-based flattened index and wire field ids are index+1. The generated
groupStepSourceV2 helper reads exactly those member columns. Parameters 0/1 are
the one-based declared signal and actual ordered slot count. The original H4
resolver supplies finite pose, memory, environment and context observations;
this runner never guesses species, member order or live owner paths.

The AS guest writes the existing candidate bank and bounded op25 records.
Declared member/reference operands resolve once to emitted actual body loans;
intents remain detached and ordered. Native callers preflight ALL concrete
operations, call validate, accept the complete state/RNG/query candidate, and
apply at the original slot. Every native effect must fence scope and concrete
service lifetime without retargeting an earlier emitted body after adoption.
Same-call mount/adopt/bond barriers require segments in that SAME native slot,
not a future-tick transaction. Existing group JSON codecs and continuation
owners stay authoritative; this transport creates no saved outbox or clock.

Optional query authority is the original QueryRingV2. Delivery and requests
are prepared together with state, original ai RNG and native reference loans.
AfterBodies resolution and next-tick delivery stay unchanged; capabilities,
ring revision, state, RNG methods and body identity are checked before accept.
Refused candidates advance neither group bank, random stream nor query ring.
This foundational runner does not activate a group simulation or add a
shipping module/admission row; pack and herd adoption own those changes.

### Bounded point queries (H5, G621 R10a)

Query operations 12 (grass height, metres) and 13 (terrain normal Y) carry
one ordered list of 1..16 x/z points chosen by AS. The original QueryRingV2
owns pending/ready state, afterBodies resolution and later-entry delivery.
V2QueryWorld lends the existing grass.grassHeightAt and ground.normalY native
owners; no active-page fallback, new terrain sampler or species lookup exists.
Missing authority returns refused. Non-finite samples, an out-of-range normal
component or a replaced native callable refuse before reply publication.

An ordinary 80-byte kind-11 header has flags=0, target=0, point count in a
and positive zero in b..g. It is immediately followed by ceil(count/3)
continuation records: same binding/id/op/issue tick, flags=1 and target=0.
Each continuation contains up to three x/z pairs in a..f; all unused words,
including g, are positive zero. Intake bounds and copies the entire logical
request before queuing it. Truncated, foreign, orphaned or malformed suffixes
cannot publish a prefix. There is no guest pointer in the queued request.

The guest queryPoints(op,id,pointer,count) writer reads at most 256 bytes from
aligned Wasm scratch beyond the host IO envelope. It allocates nothing and
bounds all output records before writing them. A maximum list uses seven wire
records but one native pending-request slot. Group-step layouts reserve seven
request records per logical pending slot; other callers must declare the same
appropriate wire capacity. Scalar reply reservations account for every point.
A successful reply has count in inline a and ordered samples in kind 13.
Pending/ready saves carry detached points, with no new save owner or clock;
legacy request/snapshot keys remain unchanged for operations without points.

Next-tick replies are appropriate where the consumer preserves its original
cadence or explicitly permits that delay (the pack spot/roam refresh). They
must not replace a same-call herd terrain/RNG barrier: that original native
slot uses a segmented group projection and explicit transient result columns.

### Shared group projection profiles (H4, G621 R10a)

A group-step declaration may add up to seven named profiles. The base bank,
columns, members, signals and actions form profile main; additional profiles
have their own exact finite versions of those rows. The executable, fuel,
output capacity, query banks and entered scope remain shared. Native input
profile selects only admitted metadata; unknown profiles and cross-profile
signals/operations refuse. The common layout reserves the maximum bank and
member-column capacity, while each call supplies and validates only its exact
original bank width. It does not pad or merge the group's saved JSON shape.

With extra profiles, parameter 2 is the zero-based profile ordinal (main is 0,
then declaration order). Parameters 0/1 remain the profile-local signal and
actual member count. Without profiles the original two-parameter layout is
unchanged. groupStepColumnV2 accepts an optional profile id; each profile's
per-member columns retain their own sorted order and field ids. A prepared
call pins its group, profile, signal, handle and tick before acceptance.

Profiles enable different group kinds to use one selected executable. This
transport does not independently publish a shipping module or replace the
existing programme owner. Shared legacy numeric projections and group calls
must borrow the SAME selected instance and common descriptor when adopted;
a matching hash alone is not permission for parallel runtime caches.

### Same-programme group loan (H4, G621 R10a)

A selected ReturnProjectionV2 descriptor may include groups, the admitted
GroupStepV2 declaration and its finite profiles. returnProjectionV2Layout
combines the numeric frame's capacities with the group maximums. The complete
immutable descriptor, including every profile, participates in the existing
ReturnProgram cache equality check. A conflicting declaration for an already
owned hash refuses before another instance can be constructed.

ReturnProgram.prepareGroup exists only for an explicitly selected group
programme. It borrows the SAME ReturnProjectionV2 ScriptModuleV2 instance and
entered scope used by project/prepareWorld. The original programme remains the
module owner; there is no second cache, initialization, clock or save owner.
GroupStepV2's optional native shared loan validates the exact executable bytes
and IO reservation with ScriptModuleV2.owns before reuse. This is a native
construction loan, not an authored object or callback route.

The common guest entry branches on input state count: numeric projections
have no state bank, while a group call carries its exact original bank width.
Each branch still enforces its own output quota and operation rights. Numeric
calls refuse group-state/query output; group calls refuse undeclared operations
or an over-quota bank even when the common physical bank is larger. Captures
cannot reenter the other side of the shared programme. Existing descriptors
without groups keep their original layout, compiler bytes and v1 behavior.

This API enables a coherent shared executable selection; it does not itself
activate pack/herd laws or change shipping admission rows. The producer must
supply the SAME complete selected descriptor to every numeric/group consumer,
preserve the inline ABI1 witness and prove the original numeric outputs/RNG.

### Native group sense columns (H4, G621 R10a)

ObservationColumnsV2 admits sense columns for visibility, hearing and
downwind. Hearing declares exactly four finite nonnegative radii in their
original order. The native V2SenseColumns loan supplies the original concrete
sense functions and SAME player Vector3 as the entered player owner. Capture
uses the current member x/z, original context.playerSpeed and time.t seconds;
it preserves each native callable's receiver and the declared sample order.
A missing actor samples zero. No RNG, cadence or continuation is created.

The actor vocabulary also exposes hp, maxHp, seed, stunned (0/1) and modSpeed
from the original body. These are finite samples, not setters. All sense
owners and suffix requirements are resolved before calling any sense; scope,
member, player and callable identity are checked during and after capture.
Retirement or replacement refuses publication of the detached column bank.

### Same-call native group result segments (H4, G621 R10a)

A group action may declare native result metadata with a finite kind and a
channel. Grass and normal consume exactly x/z; visibility, downwind, hearing
and claim consume exactly the declared member slot at operand zero. Hearing
also admits four ordered finite nonnegative radii. References, spare operands
and reflected method names are refused. Existing actions without this metadata
retain their original operation/save representation.

A prepared group call exposes prepareNative(originalOwners). This prepares a
finite native bank against the SAME entered scope and original ordered member
loans. It rejects a mixed undeclared suffix before accepting bank/RNG state or
executing a native prefix. Its accept validates everything, accepts the group
candidate once, then executes the native operations once in emitted order.
Scope, member, player, service and callable identity are fenced per operation.

Point results use the original ground.normalY or grass.grassHeightAt owner.
Conditional senses invoke only the emitted member and original native sensing
functions, using its current x/z, original player, speed and time in seconds.
No eager all-member sensing occurs. Claim borrows the original group director:
the page route performs AggressionService.register then Events.ask(ai.claim),
and the native route uses the original token WeakMap set/get/take sequence.
Neither route installs a new token authority or changes registration lifetime.

Results are detached finite {channel,value,member?} rows, valid only for this
call. The original native caller feeds them into existing source:result columns
and resumes the SAME selected programme at the original decision slot before
another RNG draw. Point results may be lent through member-zero/group input
columns. There is no saved result outbox, query replay, new cadence or clock.
Finite member effects are described below; steering/contact authority and
shipping pack/herd activation remain separate.

### Borrowing two original group RNG streams (H4, G621 R10a)

A group declaration may explicitly set randomStreams:2. Omitted declarations
retain their original one-stream layout. GroupStep.prepare borrows random as
stream 1 and optional contextRandom as stream 2 in the existing RNG banks.
These names grant no global stream: the native caller passes the actual owner
used at that original call slot. A pack may pass its context stream to random
for tick/drive and its shared initialization stream for a separate init call.
A herd may lend both distinct original owners during one group call.

The second loan requires the explicit two-stream declaration and a first loan;
aliasing both names to one Rng refuses. Each original continuation, callable and
identity is captured and validated before either advances. The complete state,
query and both RNG candidates pass preflight together; acceptance restores both
original owners once. Rejected output, stale draws, replacement or ancestor
retirement publishes neither bank nor the other RNG. The native JSON codecs
remain with the original group/population owners; there is no combined RNG save,
new random stream, replay, clock or selected executable created by this API.

### Native group references and nearest rosters (H4, G621 R10a)

A reference column names a declared binding and one finite field: present,
handle, x/y/z, yaw or alive. V2ColumnOwners.references borrows a named map of
original native body/prey loans or explicit null. Null samples zero; a missing
binding refuses. Columns are detached, with scoped map, row, body, identity and
handle fences. GroupStep requires every such loan to match its original
reference list; replacing a row, membership, wire or reference metadata before
acceptance refuses state/RNG publication.

The default GroupStepReferenceV2 body remains an AnimalSim whose entityId must
match. An explicit native pose:true loan carries an original CirclingPackPrey,
including crowd prey without AnimalSim storage. Its existing roster supplies
identity/wire and owns damage and saved JSON; no second identity registry or
body is created. Pose loans cannot impersonate this group's own member slots.
External reference slots are bounded to 0..4095 for crowd rosters; this group's
actual member/operation slots remain bounded to sixteen.

A native nearest result row declares {kind:nearest,roster,channel}; its three
operands are x,z,radius. prepareNative borrows the SAME references array and an
explicit native roster map. Every ordered roster loan must match a reference
before any native prefix. Selection scans the actual live bodies, uses strict
horizontal Math.hypot distance < radius, retains the first tie, and returns the
existing handle or zero. It excludes no body implicitly and resolves no kind,
species or global id. The caller lends its original candidate roster, such as
its existing cross-group member collection. Scalar results resume through the
same ephemeral result columns; pose columns read the original chosen loan.

### Ordered native group member effects (H4, G621 R10a)

The same group native bank admits finite member effects as well as result
requests. Every effect uses operand zero for the original member slot:
memory {key} consumes value; state {states} consumes a picklist index;
motion consumes yaw/speed/turn; look-position consumes x/y/z; look-weight
consumes weight. groupNativeWordsV2 defines exact arity. Authored keys select
only native actor memory, never reflected methods or object paths. Prototype
keys, invalid state names/indices, accessors and nonwritable memory refuse.

prepareNative preflights the complete mixed bank before accepting group/RNG
state or executing any prefix. It then applies native effects and result calls
in emitted order on the original body, memory and pose objects. Each operation
rechecks entered scope, original member and its concrete callable/owner; scope
retirement by an earlier native call prevents later member effects. Operations
never re-resolve or retarget the emitted actor. No new body, save or clock is
owned. Steering, pathfinding and contact are separate original authorities;
these member setters do not claim those operations.

A memory column may declare encoding:{kind:negative-infinity,part:value|valid}.
Only the original -Infinity sentinel encodes as value zero and valid zero.
Finite values, including signed zero, retain value and valid one; other
non-finite values refuse. Missing memory uses its original declared fallback.
The body is never normalized during capture. A native memory row with
encoding:negative-infinity consumes [slot,value,valid] and restores -Infinity
when valid is zero (requiring positive-zero value). Without encoding it uses
[slot,value]. This retains the original memory and snapshot bytes while the
AS bank remains finite; no field name or species-specific sentinel is hidden
in the transport.

### Preflighting the original native group codec (H4, G621 R10a)

GroupStep.prepare exposes readonly values: the SAME frozen decoded record
already prepared by GroupBankV2. It contains original reference wire strings,
enums, booleans and finite numbers before the original numeric bank changes.
There is no second decode, copy, continuation or publication in this getter.

The original group codec preflights this record before any bank/RNG acceptance.
For native field publication that must precede effects, compose the standalone
prepareGroupNativeV2(ready.operations,originalOwners): validate the group,
original codec and complete native bank, accept the group, publish the original
codec fields without callbacks, then run the prepared native bank in emitted
order. The convenience ready.prepareNative().accept() drains immediately after
group acceptance; it does not invent a native-codec commit callback or reorder
that original publication slot.

### Original native group steering context (H4, G621 R10a)

Native rows steer and path consume [member,yaw,speed,turn] and
[member,x,z,period] respectively; confine consumes [member]. Path declares a
result channel. The native contexts loan is the original per-member population
context array, aligned with the original observation owners. It must retain the
same context, player vector, RNG, time/delta and concrete methods through apply.
Missing confinement or a foreign context refuses before any operation prefix.

The prepared bank calls the original context methods with their original
receiver and emitted actor. Original native steering, hunt path cache and
confinement therefore retain their own continuation and wrappers. Reentry that
changes a current actor does not retarget later operations; method replacement
or entered-scope retirement prevents their execution. These rows introduce no
path cache, body, random stream, clock or saved owner. Contact and group
notifications remain separate native authorities.

### Native group reference effects (H4, G621 R10a)

Finite damage and stagger rows consume [referenceHandle,amount,dirX,dirZ]
and [referenceHandle,dirX,dirZ,strength]; health consumes [referenceHandle,hp].
The declared reference operand is zero and cannot be nullable. These effects
borrow the SAME original reference list as the group candidate. Foreign bodies,
unknown handles, member aliases, malformed arity or missing native methods
refuse the whole bank before state/RNG acceptance or any member/effect prefix.

Damage calls the original AnimalSim or explicit pose-prey applyDamage owner
with its original current position and horizontal direction. Stagger and health
require original AnimalSim storage; a pose-only crowd prey cannot borrow those
rights. The original native methods, body position and writable health storage
are preflighted and fenced, including after ancestor scope retirement.

Reference membership is checked before the first effect. Every operation then
retains the emitted body even if an earlier original native callback adopts a
new target or changes the roster. No later operation looks the handle up again.
Original body and crowd snapshot/restore owners retain all damage/death state;
there is no second combat pipeline, actor book, save envelope or event clock.

### Original native group ports and context effects (H4, G621 R10a)

GroupStepNativeOwnersV2<A> optionally lends {kind:pack|herd,owner} for the
original StalkerBrain<A> or GrazerBrain<A>. Their read-only groupPorts getters
return the SAME original guarded ports object; incompatible patterns refuse.
V2ActorColumnSlot<A>, V2ColumnOwners<A> and GroupStepContextV2<A> preserve the
concrete native/page actor type (default AnimalSim), including contravariant
page callbacks. Native preparation resolves the emitted actor through the
original typed source and group roster before preparing callbacks. No cast,
callback wrapping, replacement body or separate group authority is introduced.

Finite member rows include start-attack [slot,seconds], cancel-attack [slot],
sound {cues} [slot,index], contact [slot,radius], pass-through [slot,boolean]
and hurt [slot,amount]. Contact uses original pack bite or herd chargeContact;
sound and hurt use the original per-call context. Event {events} consumes
[index,x,z]; knockdown consumes [x,z,strength]. Missing optional original
notification callbacks retain their original no-op behavior. Authored rows
contain only finite names/operands, never callbacks or reflected selectors.

A group-aware claim retains an explicitly lent original director: original
pack ports register the emitted body, then the SAME context claims it, with a
lifetime fence between those calls. This compatibility operation does not choose
a dynamic per-cap group director; that separate group-claim binding must supply
the AS-selected cap and attacking member mask before pack adoption.

Environment {field:playerMounted|playerCrouched,channel} consumes no operands.
It calls the original group ports environment function only at its emitted
native slot and returns the selected strict boolean as zero/one. Crouch requires
the original herd environment. This preserves reads after contact/reentrant
effects rather than eagerly sampling them before the call.

All native branches preflight the complete bank, original group/member-array,
context, methods and receivers before publication. Each operation then rechecks
scope and concrete callable identity; earlier adoption cannot retarget later
emitted body operations. The original group, body, reward and saved owners and
native call order remain authoritative. Group notifications, member adoption
and dynamic token selection are not implemented by these contact rows.

### Native group notifications, queries and tokens (H4, G621 R10a)

The same concrete herd loan admits notify-state {states} [index], notify-flight
[boolean], notify-beaten [referenceHandle], append-member [referenceHandle],
and scare {channel} [referenceHandle,radius]. Notifications call the original
onStallionState/onFlight/onBeaten properties with the original group receiver
and argument. State indices resolve through the defining guarded-stallion state
set; boolean operands are strict zero/one. Missing optional original callbacks
remain optional. The original native codec publishes its prepared fields before
these notifications. An earlier callback may release the current leader; the
beaten callback still receives the original emitted actor reference. Append
changes only the SAME members array, adding the original actor once. Following
stallion/state publication remains at the caller's original resume barrier.

GroupStepReferenceV2<A> and the native owner reference list preserve the concrete
actor subtype for herd callbacks/adoption. The binder resolves that original
reference during preparation, never by looking up the current leader at apply.
Scare calls the SAME original scarePack port and returns its boolean result.

Nearest-group {channel} [x,z,radius] calls the original pack findPrey or herd
findThreat method at its emitted slot, retaining its receiver, ordered query
policy and current memberships. Null/absent returns handle zero; a returned body
must match an original captured reference or refuses. Existing nearest {roster}
remains unchanged. Group sensing result rows use the SAME original group ports
and per-call context player directly, without a copied/augmented senses object.
Standalone senses loans remain available for callers without a concrete group.

Group-claim {channel} [member,cap,attackingMask] bounds cap to 0..128 and the mask
to the original ordered roster of at most sixteen members. AS chooses the cap
and attacking mask. GroupBrain.borrowGroupDirector(cap,attackingRefs) uses its
SAME existing per-cap cache, sweep and held tokens; it introduces no other book.
It accepts legacy minimal GroupMember types as well as native/page animals.
The prepared operation calls that original helper, original pack register,
then original context claim with a lifetime fence between native calls. Token
allocation/sweep happens only at apply, after all state/RNG/native preflight.
Original group JSON snapshots and per-cap token identity remain authoritative.

randomStreams:2 is capacity, not a requirement to invent a second owner. Each
call already lends only the present original streams: shared-only init/public
signals can run before a local context RNG exists, while tick/drive borrow both
when they use both. Reading an absent stream refuses without advancing the
original owner. No per-signal metadata, fake stream or earlier construction is
needed to retain that lifecycle.
