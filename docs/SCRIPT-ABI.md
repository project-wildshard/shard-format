# Script ABI v2 — as built

**What a shard may declare, and which engine host runs it:** [RUNTIME-CONTRACT.md](RUNTIME-CONTRACT.md).

A shard's only runtime code is AssemblyScript compiled to Wasm. ABI v2 is
the one contract between such a module and the engine: the module imports
only its memory, meters its own fuel, and reads and writes one fixed frame
its host lays out. Engine host code lives in the engine repo and the
authoring SDK in sharddev; this doc names their files by repo and path,
with no line numbers, since they move.

> WASM-HOST H13 ported every shard script to v2 and deleted ABI v0 (the
> old numeric lane) and v1 (event decisions over `ws_read`/`ws_list`
> imports) from the engine (Jake, W5 and W16; engine `6021d1372`); old
> script state restarts from its declared start (W17). What of v0 and v1
> still lives in shard-format or sharddev is named where it lives.

Written as the v2 end state on 2026-12-06 (WASM-HOST H12, third pass)
against engine `c0b9f4fee`, shard-format `d77fbca` and sharddev `1eaa8f84`;
checked after the cutover on 2026-12-07 against engine `46669905e`,
shard-format `c80cbcb` and sharddev `41bf7d21`.
The event decision contract was first reviewed at singleplayer `74cc3361d`
(2026-10-17, G484(b)); the design and future feature ownership are recorded
in G484 (meta `project/archive/MULTI-REPO-SAGA/decisions/`). The plan is
meta `docs/plans-jake/2026-10-20-opus-wasm-host-PLAN.md`; its W numbers
are Jake's decisions.

## Words

One word per concept, used the same way throughout.

| Word | Means |
|---|---|
| module | One admitted Wasm file, named by its SHA-256 |
| row | A declaration in a section that names a module |
| lane | What a module does: `sim`, `project` or `view` |
| host | The engine owner that runs a lane's modules |
| binding | One thing a host calls a module for |
| call | One entry into a module, under one fuel budget |
| frame | The I/O area the host writes before a call |
| region | One kind in the frame's directory (code: bank) |
| block | A function body or loop body, charged on entry |
| fuel | The instruction budget of one call |
| miss | A read or query the frame could not answer |
| round | One step of a call; a miss asks for another |
| strike | One fault counted against a module |
| tick | One 60 Hz fixed step of the sim |
| cell | One zone's world on the server |
| seat | One player in a cell |
| edge | One input press or release of a seat |

## Superseded picks (WASM-HOST H12)

Jake's WASM-HOST decisions (meta plan, `## Decisions`) replace these
older picks.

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

## Lanes

| Lane | Entry | Rate | Memory | Runs on |
|---|---|---|---|---|
| sim | `ws_step` | 10 or 30 Hz | rewound | the server |
| project | `ws_project` | when asked | rewound | the server; page |
| view | `ws_view` | per frame | kept | the page |

- **sim** steps state the sim owns, at 10 Hz (divisor 6), or 30 Hz
  (divisor 2) with a written `tickReason` (W9). It runs only in server
  code: a dedicated cell or the page's in-page server worker, which boot
  the same `openCellWorld`. The same admitted bytes and the same frame
  give identical outputs in Node and in WebKit (WASM-HOST H17, engine
  `test/script-trace-replay.test.ts`). No client-only value (wall clock,
  frame `dt`, display rate, tier, camera, `Math.random`) reaches a sim
  call (`test/sim-inputs.test.ts`). A numeric module whose host is on the
  page (a client script, the chapter director's page copy) uses the same
  lane there and writes nothing the sim reads.
- **project** is a stateless call-and-return inside a host's own code:
  the host writes a request, the module answers channels, and the host
  uses them in the same call. A family the sim reads runs on the server
  (`.native`); a `.page` family computes only page-local values, and one
  that computes a gameplay number needs a `.native` twin (H23).
- **view** is client-only: it runs per displayed frame, keeps its memory
  between frames, is never saved and freezes on a trap. The server admits
  no view module (H18).
- **bake** is not a lane. Generators (`shard.config.ts`, `generators/`)
  run at build time in Node; only what they output ships, and no bake
  module is admitted.

Before every sim and project call (and every round of one), the host
restores the module's whole memory image and every mutable global it
captured after `ws_init`, so no byte survives between calls; state a
module keeps lives in host-owned columns outside its memory (H3, H7).

## Where a shard declares scripts

| Section | Lane | Host (engine) |
|---|---|---|
| `sim/scripts` | sim | decision rows, `DecisionHost` |
| `sim/modules` | sim | numeric modules, `ScriptHost` |
| `actors/spawn-scripts` | sim | spawn scripts, `SpawnScript` |
| `actors/return-scripts` | project | return projections, `ReturnProgram` |
| `sim/reads` | project | sim reads, `installSimReads` |
| `view/modules` | view | view programs, `ViewLane` |
| `combat/encounters` `brain` | in-step | encounter brains (0.113) |

A group step (H4) is a return projection row that declares `groups`: its
host borrows the same module for its group calls. Each kind has its own
section below. A section's admission and its full field list are in
[SHARDFILE.md](SHARDFILE.md) and RUNTIME-CONTRACT §5.

## Authoring, compilation and admission

Authors write AssemblyScript in `behaviour/*.as` and never write a memory
offset: sharddev generates the frame code. The pinned toolchain is
AssemblyScript 0.28.20 and Binaryen 132.0.0.

| Build entry (sharddev) | Makes |
|---|---|
| `buildDecisionScripts` | `sim/scripts` rows, `abi: '2.0'` |
| `compileNumericScript` | a `sim/modules` module from `onTick` |
| `compileScriptV2` | any lane, from source over `as/wsV2.ts` |

- `buildDecisionScripts(project, rows, registries, options)` inspects all
  authored AS, requires the exported `on…` handlers to match `on`, writes
  the bindings (`decisionScriptBindingsV2.ts`: `Read`, `Do`, `State`,
  `Params`, `Clock`, `Event`, `List`, `Input` and the id namespaces),
  compiles with `compileScriptV2` over the decision frame and names the
  module `behaviour/<id>.wasm`. The source counts against an explicit
  line ceiling (`asLineCeiling`, or legacy lines / 10).
- `compileNumericScript(entry, sources, { pages })`
  (`numericScriptV2.ts`) compiles a source that exports
  `onTick(): void` against `./sdk/as/wsNumeric`: `input(i)`, `inputs()`,
  `events()`, `eventType(i)`, `eventTarget(i)`, `eventValue(i)`,
  `effect(op, a, b, c, d)`, `query(kind, a…g)` with `reply(i)`, and
  `state(i)` / `setState(i, v)` over 16 slots. A generator passes it as
  `ctx.compileNumericScript` and declares the module in `sim/modules`.
- `compileScriptV2(source, { lane, maximumPages, ioBytes })`
  (`bake/compileScriptV2.ts`) keeps the lane's one work entry, `ws_init`
  and the getters. Return projections and group steps compile through it
  (`as/groupStepV2.ts`, `as/groupBankV2.ts`).

Every module carries metadata (`ScriptArtifactV2Schema`): abi 2, minor 0,
compiler revision 1, admission revision 1, its hash, lane, fixed page
count and full I/O byte length. Unknown revisions refuse; nothing falls
back to another compiler or admission path. `admitScriptV2(bytes,
{ lane, ioBytes })` ([scriptAdmissionV2.ts](../src/format/scriptAdmissionV2.ts))
reads the bytes without running them; a hash alone is not admission, and
a refused module is never instantiated. What admission checks is under
[Exports and entry order](#exports-and-entry-order).

### Declared side (SERVER-PARITY SS7)

A row's `side` is `"sim"` or `"view"`; a v2 module's lane maps onto SS2's
side words (`SCRIPT_V2_LANE_SIDES` in `script-sides.ts`):

| Lane | Side word | Where it runs |
|---|---|---|
| `sim` | `server` | the server's hosts only |
| `project` | `both` | both; the server owns the gameplay |
| `view` | `view` | the page only |

An `abi: '2.0'` decision row is `side: "sim"` where a server host runs it
(`sim/scripts`, spawn scripts), and may be `side: "view"` where the page
runs it (a page-only feature's return program, such as an ambient row;
HOST-AUDIT HA27 follow-up). A view row keeps the view rules and takes no
30 Hz tick and no input edges. Admission refuses:

- a `view` row with any command but `timer`, `cue` or `channel` (a row rule
  in `decisionScripts.ts`);
- a page-only feature's program (`page.life`'s `program.script`) that is
  not, value for value, its `actors/return-scripts` row;
- a `sim` row that a page-only feature runs, since no server host runs it.
  One forest shard's live product is the one exception:
  `SCRIPT_SIDE_GRANDFATHER` (`script-side-grandfather.ts`) names it by
  slug, source hash and script id (its `life` script), and both
  validators admit it with a warning. SERVER-PARITY SS11 moves that
  shard's page half to a `view` row and deletes the entry;
- a `view` row in `sim/scripts`;
- a program that runs a `view` return row's module anywhere but a
  page-only host's program path (`PAGE_ONLY_PROGRAM_HOSTS`, SS12). The
  server drops view rows before it lends return modules (engine
  `serverReturnRows`).

Both validators run these product checks once the sections are read. The
cell's load path runs them again (engine `scriptSidesAtLoad.ts`, H23), so
a shard that slipped past cook is refused, not run half.

## Fuel

A module meters itself. Each work entry sets a private fuel global from
its `fuel` argument once, every block subtracts its charge on entry, a
block that would go below zero traps inside Wasm, and the entry returns
what is left; the host accepts only `0 <= left <= budget`. No guest
function is imported, so no call leaves Wasm to pay.

Each block is precharged its **longest path** through its control flow
(WASM-HOST H2c), not every instruction it holds: an if/else or a switch
pays for its longest arm. An arm a call may skip (an `if` or `else` arm,
the fall-through after a `br_if`, the join after an `end`) may carry its
own charge, priced at its own longest path, so a call that skips it does
not pay for it. Admission takes any charge at least its price
([script-fuel-path-v2.ts](../src/format/script-fuel-path-v2.ts),
[scriptFuelV2.ts](../src/format/scriptFuelV2.ts)); the compiler splits an
arm where its own path reaches its lane's floor (`V2_SPLIT_FLOORS`: views
136, sims and projections 512). Every shipped module reads at most 1.96×
its executed instructions at p99 (meta `support/wasm-host/H2C-RATIOS`).
sharddev's build meter (`bake/v2Fuel.ts`) still charges each block its
whole instruction count (`v2BlockCosts`), which admission takes as at
least the price; it has not adopted `v2PathCosts`.

Fuel is a count, not time. Each host gives a call its budget:

| Host | Per call | Per tick |
|---|---|---|
| decision rows | 400,000 (cap 2M) | 2,000,000 (cap 8M) |
| spawn scripts | 2,000,000 | 8,000,000 |
| numeric modules | 2,000,000 | 8,000,000 a level |
| return projections, sim reads | 400,000 | — |
| views, group steps, sim batches | the row's `fuel` | — |

Sources: engine `server/engine/script/decision.ts`,
`server/game/population/spawnScript.ts`, `shared/engine/script/host.ts`
with [scriptLimits.ts](../src/format/scriptLimits.ts),
`shared/game/population/returnProjectionV2.ts`. Running out refuses that
call and is a strike (see [Faults](#faults-and-strikes)), never the cell.
Priced on the MacBook, a whole 8M tick is 0.13 to 0.38 ms (meta
`support/wasm-host/H21-SCRIPT-BUDGET`).

## Decision rows (`sim/scripts`)

An event decision row is a sim module that hears events and emits
commands. Its host, `DecisionHost` (engine
`server/engine/script/decision.ts`), keeps the row's scheduler, declared
state, timers, RNG counter and command checks; `DecisionModuleV2`
(`shared/engine/script/decisionModuleV2.ts`) runs one binding per call
through the module.

A row declares `id`, `abi: '2.0'`, `side` (`'sim'`, or `'view'` for a
page-run row), `module`, `source`,
`binding`, `pages` (1 to 4), `onFail`, `on` (its events), `tick`, and its
`reads`, `commands`, `state`, `params` and aliases (`actors`, `moves`,
`strikes`, `fields`, `flags`, `zones`, `spots`, `targets`, `spawns`,
`signals`, `facts`, `rewards`, `channels`, `cues`, `timers`).
`tick: 30` needs `tickReason`; `inputs: true` adds the seat and edge
regions ([decisionScripts.ts](../src/format/decisionScripts.ts)).

**The decision frame** ([decision-frame-v2.ts](../src/format/decision-frame-v2.ts))
starts at I/O offset 0, so its size follows from the pages alone:

| Region | Kind | Capacity |
|---|---|---|
| bindings | 1 | 1 |
| state, candidate state | 2, 3 | 16 |
| parameters | 4 | 32 |
| players (`inputs` rows) | 7 | 8 |
| input edges (`inputs` rows) | 8 | 32 |
| events | 9 | 16 |
| commands | 10 | 32 |
| misses | 11 | 32 |
| replies, reply data | 12, 13 | 128, 512 |
| RNG, candidate RNG | 21, 22 | 1 |

**Reads are misses answered in rounds.** A read the frame cannot answer
yet is a miss: the guest records it (op, a, b) in region 11 and goes on
with zero. A round with a miss, trapped or not, is answered by the host's
own checked read or list (region 12: op, a, b, value; list values in
region 13; list replies keyed 1000 + list op), and the call steps again
from the rewound image. A round with no miss is final: its state and
commands publish, or its trap is the call's failure. A call has at most 16
rounds (`DECISION_V2_ROUNDS`), and they share its one fuel budget: each
round runs on what the earlier rounds left, the tick is charged their sum
(a trapped round all it was given, since the fuel global is private), and
a call whose rounds spend it all fails like any fuel refusal (engine
`test/decision-v2-round-fuel.test.ts`). `random()` draws inside Wasm from
region 21 (algorithm 2, below), so it never misses.

**Calls and commits.** The host drains up to 16 events per binding per
call, calls bindings in ascending binding id, at most 64 calls a tick, and
stages the call's commands, state, timers and RNG together; the **next
tick** commits them. Every command and state value is checked before the
call's changes stage; a trap or refusal stages nothing, and its consumed
events are not retried.

### Events

Ids are [script-abi-ids.ts](../src/format/script-abi-ids.ts)'s
`SCRIPT_EVENTS` (the decision id file keeps its name); handler
arguments come from the generated bindings.

| Id | Handler | Delivered when |
|---|---|---|
| 1 | `onStart()` | the binding activates |
| 2 | `onTick(dt)` | every `tick` period: 1, 2, 5, 10 or 30 Hz |
| 3 | `onTimer(timer)` | a declared timer's deadline |
| 4 | `onZoneEnter(zone, actor)` | an actor enters a quest region |
| 5 | `onZoneLeave(zone, actor)` | an actor leaves it |
| 6 | `onInteract(target, player, verb)` | a seat uses a picked target |
| 7 | `onHit(by, amount, hpShare)` | an actor takes damage |
| 8 | `onThreshold(index)` | an encounter phase changes |
| 9 | `onDeath(by)` | an actor dies |
| 10 | `onMoveDone(move, ok)` | a move ends |
| 11 | `onStrikeDone(strike, hit)` | a strike ends or is refused |
| 12 | `onFlag(flag, value)` | a world flag changes |
| 13 | `onSignal(signal, value, source)` | a signal, or a mover ends |
| 14 | `onStrikeTarget(…)` | never: no producer yet |
| 15 | `onPlayerJoin(player)` | the binding activates for a seat |
| 16 | `onPlayerLeave(player)` | it deactivates for that seat |
| 17 | `onSpawned(spawn)` | a spawn script's spawn commits |
| 18 | `onStop()` | the binding deactivates |
| 19 | `onPartBroken(volume)` | a brain-hooked creature breaks one |
| 20 | `onWake(seconds)` | its slept cell seats a player (H25) |
| 21–23 | senses `noticed`, `seen`, `lost` [actor, player] | a foe senses a player (HA20; ABI 2) |
| 24 | `weather:state` [weather, state, cell or 0] | a weather row or its cell changes state (HA9; ABI 2) |
| 25 | `weather:strike` [weather, strike, x, z] | a climate strike falls (HA9; ABI 2) |
| 30–32 | field, cue, channel | never: view ids, a sim row refuses |

`wake` (W27) reaches a subscribed binding once, at its next call, with the
seconds its cell slept (`world.slept`); timers keep counting sim ticks,
and the script decides its own catch-up. A hit's last value is the mask of
the row's `tags` the hit carried. Unsubscribed events are ignored;
disabling a binding cancels its staged work and timers but lets queued
lifecycle events drain. Sources: engine
`server/game/shardfile/decisions.ts`, `server/engine/script/decision.ts`,
`server/game/population/spawnScript.ts`.

### Reads

Only reads listed in the row's `reads` may run. The host checks finite
arguments, declared ids and observed actor handles. Binding-owned actors
are observed from the start; event actors, `nearestPlayer` and actor or
player lists extend what the call may observe. Observing a body never
grants ownership of it.

| Id | Read | Answer |
|---|---|---|
| 1–3 | `x`, `y`, `z(actor)` | position |
| 4 | `yaw(actor)` | yaw |
| 5 | `hpShare(actor)` | health over max health |
| 6 | `alive(actor)` | 0 or 1 |
| 7 | `field(actor, field)` | a declared public numeric field |
| 8 | `distance(actor, target)` | horizontal xz distance |
| 9 | `nearestPlayer(actor)` | the nearest living seat, or 0 |
| 10 | `flag(flag)` | a world flag |
| 11 | `timerLeft(timer)` | seconds left on a declared timer |
| 12 | `random()` | a seeded draw, inside Wasm |
| 13 | `actorInZone(actor, zone)` | 0 or 1, circular xz region |
| 14 | `playersInZone(zone)` | seats in a quest region |
| 15 | `moving(actor)` | whether a move runs |
| 16 | `strikeState(actor)` | 0 idle … 4 cooldown |
| 17 | `playerFlag(player, flag)` | a seat's decision-owned flag |
| 18 | `spawnGroupAlive(spawn)` | live members of a spawn group |
| 19 | `bearing(actor, target)` | `atan2(dx, dz)` |
| 20–25 | `bodyX` … `bodyVisible(body)` | a declared body's pose |
| 26 | `playerIntent(axis)` | the seat's move intent, x or z |
| 27–30 | world reads | ABI 2: light, water, weather share, night |
| 31 | `weatherChannel(channel)` | ABI 2: 0–1; overcast, rain, wet, wind, fog |

`strikeState` is 0 idle, 1 windup, 2 active, 3 recover, 4 cooldown. An
encounter binding's `nearestPlayer` is 0 outside its arena. Body reads
(`bodyX`, `bodyY`, `bodyZ`, `bodyAlive`, `bodyYaw`, `bodyVisible`) and
`playerIntent` come from the declared body owner (engine
`server/game/quest/bodyOps.ts`).

| Id | List | Answer, at most 96 values |
|---|---|---|
| 1 | `actorsInZone(zone)` | non-player handles, ascending |
| 2 | `playersWithin(actor, radius)` | seats within a 3D radius |
| 3 | `groundHeight(x, z)` | one y |
| 4 | `nearestWalkable(x, z)` | an xyz triple, or none |
| 5 | `path(actor, target)` | up to 32 xyz points |
| 6 | `radial(yaw, radius)` | `[sin(yaw)·r, cos(yaw)·r]` |
| 7 | `declaredFloor(x, z)` | one y over declared bodies |

Ground and navigation xz stay within ±250; `path` uses the agent's body
radius and a search bound of 128. A decision row has no ray or overlap
read: a group step asks for those through the query ring
([Query operation and reply records](#query-operation-and-reply-records)).

### Commands

The row's `commands` is a whitelist; ids, finite values, owned actors,
observed targets and each mechanic's bounds are checked before the call's
commands stage. A command record is region 10's
`binding, op, target, request, a…f`; a decision command uses `a`, `b`,
`c`.

| Id | Command | What it does |
|---|---|---|
| 1 | `move(actor, move, target)` | starts a declared move |
| 2 | `strike(actor, strike, target)` | starts a declared strike |
| 3 | `stop(actor)` | stops a move, cancels a windup |
| 4 | `field(actor, field, value)` | sets a public numeric field |
| 5 | `spawn(spawn)` | spawns a declared slot (spawn scripts) |
| 6 | `despawn(actor)` | retires a bound body (spawn scripts) |
| 7 | `flag(playerOr0, flag, bool)` | sets a world or seat flag |
| 8 | `timer(timer, seconds)` | sets a timer; 0 cancels |
| 9 | `signal(signal, value)` | raises a declared signal |
| 10 | `grant(playerOr0, fact)` | grants a ledger fact once |
| 11 | `reward(playerOr0, reward)` | gives a declared reward once |
| 12 | `cue(actorOr0, cue)` | a `decision.cue:<id>` view call |
| 13 | `channel(channel, value)` | a standing channel view call |
| 14 | `impulse` | refused at install: no owner |
| 15 | `encounter(verb, value)` | 1 phase, 2 win, 3 fail |
| 16 | `weather` | refused at install: no owner |
| 17–22 | `body.*`, `collider.enabled` | declared bodies and colliders |
| 23 | `lockable(actor, on)` | lock-on allowed or not |
| 24 | `heal(actor, hp)` | heals its own actor |
| 25 | `pull(player, metres, actor)` | pulls a seat toward it |
| 26 | `root(player, seconds)` | roots a seat |
| 27 | `ability(actor, strike)` | picks a brain's next ability |
| 28 | `actorChannel(actor, index, v)` | sets actor channel 0–3 to 0–1 |
| 29 | `camp.goal(camp, x, z, r)` | ABI 2: a camp's wander goal; r 0 lets go |
| 30 | `camp.centre(camp, x, z)` | ABI 2: a grouped camp's centre |
| 100–105 | `view.*` | never: a sim row refuses them |

Body commands are `body.spawn` 17, `body.teleport` 18, `collider.enabled`
19, `body.place` 20, `body.visible` 21 and `body.retire` 22 (engine
`bodyOps.ts`). Listing a refused command (14, 16, 100–105) refuses the
row at install even if it never runs. A `brain` binding (CC59) hooks a
brain-owned creature: the brain keeps its body, so the row may not move,
strike or stop it. There is no mover command: a mover is native and
driven by motion data.

### Where each output reaches the page (WASM-HOST H22)

A cell runs every sim script, so an output reaches a player only on the
wire. Each row names its path and the engine test that seats pages on a
room and sees it arrive. A *view* is a view call (a `NetView`, by name);
a *row* is an entity row of the animal, script, state or flag class.

| Command (id) | Reaches the page as | Proof (engine test) |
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
| body.* 17 to 22 | the prop's own `script:<id>` row | barrel-grid |
| lockable 23, actorChannel 28 | animal row fields 25 to 29 | actor-channels |
| heal 24 | animal row (hp), as strike 2 | script-outputs-page |
| pull 25, root 26 | player motion; `effect.root` status | net-status-effects |
| ability 27 | animal row, strike tell view | net-ability-tell |
| view.* 100 to 105 | page side only: a sim row refuses them | none |
| view.worldField 106 | `script` field; page wiring next | world-fields-view |

| Other output | Reaches the page as | Proof (engine test) |
|---|---|---|
| state, fields (regions 2, 6) | as field 4 | net-pose-inputs |
| world impulse 14 | player motion, through the player loan | none on a cell |
| world dismount 23 | `dismount` ride event | net-ride |
| world ignite 24 | the cell field owner's own rows | none on a cell |
| world taming 26 to 39 | horse rows and owned lines | served-lead-taming |
| page output op25 | the elite page bank: page-run only | none on a cell |
| view module (`ws_view`) | runs on the page itself | none |

A signal moves only what the sim owns; a mover it moves is its own
`script:<id>` row. A cue view's args are where its actor stood, or none
for actor 0; a channel names its `clientChannels` id and value and
stands, so a page that joins later hears the last value. No pin script
emits `cue` today, and the one `channel` user is an island shard's
returns program, so no pin page presents either yet.

No pin declares a world action or an op25 page output yet, and a cell
lends no owner for them: `nativeAssemblyHosts.ts` installs spawn scripts
with no world loans, and `eliteFeature.ts` builds elites with no page
effect owner. A script that declares one is refused at install, never
dropped. The port that first declares one lends its owner and adds its
page test, as the taming owner did.

### Bindings: bodies, lifetimes and ids

A row's `binding` is exactly one of `{encounter: id}`, `{quest: id}`,
`{zone: id}`, `{shard: true}`, `{spawnGroup: id}`, `{brain: id}` or
`{happening: id}` (HOST-AUDIT HA19). It
chooses the lifetime; the row's `actors` aliases choose the bodies it
controls.

| Binding | Active when |
|---|---|
| encounter | its boss state is `fight` |
| quest | started and not complete |
| zone | a seat is inside the declared region |
| shard | always, while installed |
| spawn group | one binding per declared actor, actor-scoped slots |
| brain | it rides its brain-owned creature (CC59) |
| happening | its `quests/quests` happening runs (its `active` flag is up) |
| borrowed body | the body's controller says it fights |

An encounter's self is its entity handle; other kinds use self 0, so
actor- and player-scoped slots need an encounter or spawn group self. An
actor has at most one decision controller; native actors must have
`brain: null`, and borrowed actors resolve to existing spawn declarations
(engine `server/game/shardfile/borrowedDecisions.ts`). Aliases resolve
through the platform's registries, never row order: the player handle is
`0x7fffffff`, 0 means no target, timers are sorted names from id 1, and
binding ids are row index + 1 with instance 0, so row order is part of a
binding's identity, its RNG stream and its save
([decisionBindings.ts](../src/format/decisionBindings.ts)).

### Limits and failures

| Limit | Built |
|---|---|
| rate | every 6th tick (10 Hz); 30 Hz rows every 2nd |
| calls | ≤ 64 binding calls a tick, ascending binding id |
| rows, modules | ≤ 64 rows, ≤ 9 modules a product |
| events | ≤ 16 a call; the rest carried, no total cap |
| commands | ≤ 32 a call, ≤ 128 a tick; excess refuses the call |
| spawns, timers | ≤ 4 spawns, ≤ 8 timer commands a call |
| state, params | ≤ 16 declared slots, ≤ 32 finite parameters |
| rounds | ≤ 16 a call |
| failures | the 3rd failed call disables the binding |

A call is due only with queued events, or for an `inputs` row with
waiting edges. On disable, the row's `onFail` runs once: `hold` leaves the
mechanics alone, `reset` stops owned actors and retries an encounter,
`skip` stops owned actors without advancing a quest or encounter. A later
`start` clears failures and resets slots, timers and RNG; a plain stop and
start keeps healthy state.

### State, saves and determinism

Durable script state is only the declared bool, i32 and f64 slots, stored
by name per binding and checked after every call and on restore. The host
saves tick, binding and script identities, the `stateVersion`, named
slots, timers left, RNG counters, failures, enabled state, pending events,
last-call tick and staged commands. It never saves guest memory or
globals. Restore checks and re-prepares staged work without calling Wasm,
and needs the same `stateVersion`.

A seat's book part saved under an older script contract throws
`ScriptStateMismatchError`: the part restarts from its declared start and
the seat sits with the rest of its doc (WASM-HOST H7, W17). A v2 lane's
part holds its declared state slots: one island director's fell from
136,976 characters to 5,797. Loading never replays `start`, rewards or
presentation edges.

Time is integer ticks; timers use tick deadlines and `Clock.dt` is elapsed
sim time. The seed is `[identity.seed >>> 0, 0]`, mixed with binding id,
instance and the saved draw counter (RNG algorithm 2, below). A failed
call advances no draw. A module imports no clock, entropy or host call;
the same bytes, binding identities, event order and read answers give the
same outputs.

## Numeric modules (`sim/modules`)

A numeric host keeps the call it always made: an input row, events,
effect records and queries. Its v2 module runs one call per entry over the
numeric frame ([numeric-frame-v2.ts](../src/format/numeric-frame-v2.ts)):

| Region | Kind | Capacity |
|---|---|---|
| bindings | 1 | 1 |
| state, candidate state | 2, 3 | 16 |
| inputs (field = input index) | 6 | 32 |
| events | 9 | 32 |
| effect records | 10 | 128 |
| query misses | 11 | 16 |
| replies, reply data | 12, 13 | 16, 1,536 |

What a module kept in its memory between calls it now keeps in the 16
state slots, which its host owns, saves and restores. A query the frame
cannot answer is a miss (its kind and seven inputs); the host answers each
from its own query port (the reply data holds the request, then the
answer) and steps the call again, up to 8 rounds (`NUMERIC_V2_ROUNDS`). A
refused query traps. The hosts are the script lane and its composition,
item hooks, the chapter director, species brains, mover drivers and client
scripts (engine `shared/engine/script/host.ts`,
`numericModuleV2.ts`); `sim/modules` holds at most 64 rows, each a sim
module over this frame for its pages. A host picks v2 when the module
exports `ws_step` (`numericModuleIsV2`) and refuses any other.

## Spawn scripts (`actors/spawn-scripts`)

A spawn script runs an owned sim batch (engine
`server/engine/script/ownedSimBatchV2.ts`) over its own decision host:
the host keeps state, RNG, staged commands and timers, the batch keeps the
saved input queue and the Wasm call. A group binding creates only its own
slot through its recipe, species and site rows; declared strikes bind the
fixed-step strike runner (engine `scriptStrikes.ts`). The batch steps at
its divisor on its stagger ordinal (below) and sees up to 8 seats and
their edges (H20). Saves are H7's declared columns: pending events,
timers, RNG and failures, never guest memory
(`test/spawn-script-v2-queries.test.ts`). Named encounters (elites, G473)
use the same owner ([eliteFeature.ts](../src/format/eliteFeature.ts)).

## Return projections (`actors/return-scripts`)

A return projection is a project module its host calls inside its own
code: engine `ReturnProgram` (`shared/game/population/returnProgram.ts`)
over `ReturnProjectionV2`. The host writes a signal, its observations and
up to eight candidates; the module answers declared channels in the same
call. It has no clock, no saved state and no actor writes of its own; an
RNG it uses is the caller's stream, lent for the call and rewound on
refusal. Only declared channels publish; unknown or invalid ones refuse
the call ([returnProjectionV2.ts](../src/format/returnProjectionV2.ts)).

| Method | Answers |
|---|---|
| `project(signal, observations)` | one request |
| `prepareBatch(requests)` | many independent requests |
| `prepareWorld(…)` | one request with world actions |
| `prepareGroup(…)` | a group step (H4) |

- **Batching** (format 0.86, R1-17). A row that declares
  `batch: { requests, rows }` (2 to 64 requests, 1 to 8,192 rows) answers
  up to `requests` independent requests in one call: one reset, one
  crossing. Each request has three parameters (its signal, first field
  row and row count) and its fields as sparse rows; each output carries
  its request index. A host that has many requests on one tick calls
  `prepareBatch` (engine `quest/serverChapters.ts`, the chapter round;
  `weather/reactions.ts`, the weather broadcast). A batch never takes a
  random stream.
- **Ground height** (format 0.86). A row that declares
  `queries: ['groundHeight']` gets miss, reply and reply-data regions
  (11 to 13). A height the frame does not answer is a miss (query kind 3,
  x, z); the owner host answers from its own ground, never the page's
  terrain, and runs the request again, up to 8 rounds.
- **Sides.** `.native` families run on the server and own the gameplay;
  `.page` families compute page-local values only (format
  `d77fbca`: page-only v2 return projections). A `view` return row runs
  only on a page-only host's program path (SS12).

An island shard uses return projections for scheduling, return
eligibility and terrain retry; a forest shard's `behaviour/life.as` for
its forest rules on the page (`arrival`, `carcass`, `guide`, at most
10 Hz); the island's `perchScore` and `perchHeight` and the forest's
`shelterScore` and `shelterPlace` score sites
in batches of eight candidates. A candidate record is not an actor handle:
`field(0, id)` reads the request, `field(n, id)` candidate `n − 1`.
Native and page factories share one admitted module in one owner scope;
a conflicting declaration for the same module refuses, and so does a
return module row that is not ABI 2 or a return program with no `v2`
(engine `shared/game/population/returnProgram.ts`).

### Owned elite programs (G473, G484)

Named encounters use the same `SpawnScript` owner as population
directors. A `spawnGroup` catalogue assigns one actor-scoped binding to
each declared slot. Guest spawn commands may create only their own slot;
group liveness counts the bound living bodies, and detached rivals leave
the group. A guest starts an attack with `strike`, observes it with
`strikeState` and cancels it with `stop`. Native authorities keep all
identity, physics, damage and retirement; no shard TypeScript is accepted.
See engine `server/game/population/spawnScript.ts`,
`server/game/population/scriptStrikes.ts` and
[elite admission](../src/format/eliteFeature.ts).

## In-step encounter brains (`combat/encounters` `brain`, 0.113)

HOST-AUDIT HA18. A fight whose law steers every step (a cut that lands on
the step its attack crosses the hit point, a hit weighed by where it
landed) can't run on a decision row, which the host calls at 10 Hz and
applies on the next step. An encounter row may name a `brain` instead: a
module the encounter calls inside the fixed step for its own body
([encounter-brain.ts](../src/format/encounter-brain.ts)).

- **Transport.** A return projection's v2 frame: the brain's `program`
  is an `actors/return-scripts` row. The entry is the signal; the
  `memory` slots and the call's inputs (`BRAIN_FIELDS`: the body, its
  head, the target, the floor under each, the hit point, the marks, the
  add slots) are fields; a memory slot's new value is the channel of its
  name, and verb `i` is channels `verb.i` and `verb.i.1` to `verb.i.5`
  (`BRAIN_VERBS`, at most 24 a call). `brainFields` and `brainChannels`
  list what the row must declare; a brain whose names pass the frame's
  256 fields or 256 channels is refused. A `view` verb names how many
  numbers the page view is called with (a `more` verb after it carries
  those past the third); `present` says whether the body stands. Not the numeric `ScriptHost` an elite script uses: its
  32 inputs, 16 state slots and all-misses rounds can't carry a fight's
  memory or keep its draws in order.
- **Entries** (`BRAIN_ENTRIES`): `reset`, `intro`, `begin`, `phase`,
  `victory` and `update` from the encounter's own lifecycle; `think` on
  the row's cadence with the seconds since the last; `act` every step;
  `hit` from the encounter's damage answer, which writes one
  `multiplier` verb (none is a refusal: no damage).
- **Same step.** Verbs apply in the order written, before the step goes
  on. A `contact` verb resolves the indexed strike from the body and, on
  a hit, hurts and shoves the target.
- **Random.** The borrowed RNG bank lends the host's shared creature
  stream (a Mulberry32 state, the one every other brain draws) for the
  call and takes back what the module advanced it to, so a law moved
  into a brain draws in program order and leaves every later draw where
  it was.
- **State.** `memory` is host columns, saved with the encounter's
  continuation and rewound with it; the module's own memory is restored
  before every call.
- **Floor and hazards.** A `floor` is a deformable heightfield the
  `pile`, `drain` and `clear` verbs change and the floor fields read;
  a `drive: 'brain'` hazard is placed each step by the `hazard` verb,
  its contact native (a ring's band, a jump clearance, a push; once,
  every or by chance). A burn on the encounter's own body is the
  brain's `wound` verb, under its own clock and guard.
- **Long entries.** An entry that writes more than one call holds ends
  with `again`: the host applies what it wrote and calls the same entry
  with the next `stage`, so the split falls where the law has no draw.
- **Pieces (0.114).** A fight whose body is no creature names what it
  needs, each optional, so a brain without them keeps its frame:
  `body: 'posed'` (a specimen posed by channel, its weak point a sphere
  the arrows find, its health the brain's), `track` (the first n adds' x and z
  as fields), `mount` (the `mounted` field, `dismount`, `steed`),
  `weather` (the `storm` field, `bolt`, `sky`), a spreading `field` and
  wandering `movers` (rows file and stepping program, the brain lights,
  steps and gates them), and a `prompt` (its press the `tie` entry).
  Their fields come after the add slots; verbs 31 to 47. `memory` may
  hold 192 slots, for a fight whose old projected laws move in whole.

## Sim reads (`sim/reads`, WASM-HOST H18)

A sim read is how a value the sim reads leaves the view lane (W18):
whatever the sim reads of a body or a slot runs on the server as a
stateless project module at the sim rate, 10 Hz or 30 Hz with its reason.

- A `species` read asks once per live body of that species, up to its
  `count`; its fields are the body's (`dt`, `alive`, `ground`, `x`, `y`,
  `z`, `yaw`, `seed`, `scale`, `attackPhase`, `mem:<key>`, `has:<key>`)
  and it writes `yOffset`, the body's height over its ground, which the sim
  reads (its y, weak-point hits, snapshots).
- A `slot` read asks once for a slot a native owner lends by name
  (`lendSimReadSlot`), reading `source:<name>` and writing `cell:<name>`.
- Each `carry` name is a field and a channel `carry:<name>`, kept per body
  or slot and saved as a named column, never guest memory (H7).

The server runs each read on its stagger ordinal; a refusal is the
module's strike, and after three the sim keeps its last values. The page
keeps its own view modules for what it draws. Sources:
[sim-reads-v2.ts](../src/format/sim-reads-v2.ts), engine
`server/game/shardfile/simReads.ts` and its sim-reads test.
The engine still reads the section with its own schema
(`simReads.ts`), not yet `SimReadsV2Schema`.

## The server: rate, seats, budget and checks

A dedicated cell (engine `cellHost.ts` → `dedicatedRoom.ts` →
`openWorld.ts`) and the in-page server worker open the same world through
`openCellWorld`, so every sim and project call that feeds the sim runs in
server code. One worker steps its awake cells in turn on one 60 Hz clock
and drops its backlog after 3 late steps.

- **Stagger.** All bindings of a sim module share its divisor; the module
  runs on ticks where `tick % divisor == ordinal % divisor`. The ordinal
  is the module's declared identity hashed (FNV-1a, engine
  `scriptOrdinalV2`, `server/engine/script/scriptStagger.ts`), never a
  load-order index, so a cell and the in-page server give a module the
  same ticks whatever else they load. Per-seat 10 Hz projections (riding,
  polearm, stealth, the arena door) start each new seat on a hashed turn
  of the six steps (`seatCadenceStart`, from its cadence and player id),
  so seats that arrive together do not all project on one step; only when
  the call happens moves, never its rate or its dt (H21).
- **Seats and edges** (H20, W28). A row with `inputs: true`, and every
  owned sim batch, sees up to 8 seats of its cell, nearest its body first,
  the nearest as its target, so a script written for one player plays the
  same with many. Each seat's stepped commands become press and release
  edges, an attack carrying its aim; an edge is stamped with its claimed
  tick inside a 6-tick window, else with its receipt
  (`server/engine/script/scriptSeatsV2.ts`). A seat that leaves keeps no
  handle and drops its pending edges. Quotas stay per module and per cell,
  never per seat. The in-page server fills one seat.
- **Budget** (H21, W26). The bar is p99 ≤ 1 ms of script time per cell
  per 60 Hz tick with 32 seats in it, modules staggered. Each awake cell's
  reading and `/metrics` carry its script time
  (`wildshard_cell_script_seconds`: mean, p99, max and steady p99). Read on
  engine `f2373e9ad` with 32 bots per pin, the grassland shard's steady
  p99 is 0.41 to 0.61 ms and the forest shard's 0.20 to 0.35 ms, and
  every other pin is under it
  (meta `support/wasm-host/H21-PROFILE-2026-12-06.md`). The page's bar is
  W12's: p99 ≤ 1 ms a frame for 20 bindings, read at 0.92 ms on the iOS
  Simulator (H14).
- **Parity** (H23, W18). Engine `test/script-parity.test.ts` boots every
  pin as a cell does, with a module census armed (`scriptCensus.ts`), and
  fails when a `sim` row has no server owner that instantiated it, a
  server owner admitted a `view` module, a view program moves an object a
  player stands on, or a `.page` family that computes a gameplay number
  has no `.native` twin. Open gaps are exact `KNOWN` lines naming their
  row.
- **ABI census** (H13). Engine `test/script-abi-census.test.ts` reads
  every pin's sections and blobs and fails on any program row without v2,
  any `sim/scripts` row that is not `abi: '2.0'`, any return module that
  is not ABI 2 and any blob that exports `on_tick`.
  Its `KNOWN` list has been empty since the cutover's re-pins, so every
  pin stays at ABI 2.

### Faults and strikes

A trap, a refused output, running out of fuel and a refusal around a guest
(a refused capture, a native event naming a retired actor, a refused
return request, a read of a channel its module never wrote) are each one
strike on that module; the third disables it (`SCRIPT_STRIKES`). A healthy
call does not clear earlier strikes. A refusal around a guest is thrown as
a `ScriptFaultError`, which the sim host contains around each step, body
and seat, and the worker around each cell: one bad module stops only
itself (WASM-HOST H24, H24b; engine `shared/engine/script/scriptFault.ts`,
`test/dedicated-bad-module.test.ts`). Any other throw still ends the
process. On the server, return projections of different shards hold
separate memories. Fuel is the only bound on a call (W2): there is no
wall-clock limit.

### Saves on the server

The dedicated server saves no world state (C7): a process restart, a
release or a new upload restarts every cell-owned script from its
declared start. Only per-seat script state persists, as declared slots in
the seat's player doc (H7). The in-page server alone saves its region
(engine `grid/durability.ts`).

## Gaps between the design and code

These are findings, not promises:

- **Interaction.** Native simulation routes picker-selected interactions
  to the decision owner; G484's first-script proof is still owed.
- **Membership.** `player.join` and `player.leave` fire on binding
  lifetime changes, not network joins. `strike.target` has no producer.
- **Refused commands.** `impulse` and `weather` refuse at install; view
  ids 100–105 have no adapter after Z9 (weather field tables supply eased
  presentation state with no script). On the v2 view lane, 103
  (`sounds`) lands as a command record; 106 (`worldFields`) has its
  lane records and its field write (`world-fields-view` tests the
  adapter directly), and the page's wiring is still to come.
- **Saves.** Format admission checks migration chains, but decision
  restore needs the exact `stateVersion` and runs no migration.
- **Bounds.** 16 events bound one call, not the queue. `hold` does not
  freeze a running move; `skip` does not advance story state.

## ABI v2 wire contract (WASM-HOST H0b)

The rest of this doc is the byte contract every v2 host and module share:
encoding, exports, the frame's header and regions, queries, ticks,
outputs, RNG and the view lane, then the group step (H4) details. The
frame kinds above (decision, numeric, projection) are fixed layouts of
these regions. `admitScriptV2` verifies actual bytes before execution;
the structural reader or fuel inspector alone grants nothing.

The host supplies the full host-owned I/O byte length (656 for the header
and directory alone), which the compiler also uses to place its static
data and stack outside the wire area. The engine primitive
(`shared/engine/script/moduleV2.ts`) admits one sim or project lane per
instance and rewinds the whole image and globals before every call;
output checks belong to each host. A native owner reads a row's v2
declaration as strict versioned metadata, verifies and copies the bytes,
admits that copy with its lane, I/O size and revisions, compiles the same
copy, then calls the getters and `ws_init`. Refusal never instantiates a
guest; there is no Developer switch (removed in singleplayer
`2cfb0ffc52`).

sharddev's build-only `compileDualScriptV2`
(`test/compileDualScriptV2.ts`, exercised by `bake/script-v2-dual.test.ts`)
still compiles one source for both ABIs and checks that the v1 bytes stay
the same, though the engine no longer runs v1.

### Encoding, authority and memory

All multibyte values are little-endian. `u16` occupies two bytes,
`u32`/`i32` occupy four bytes, `f32` four,
and `f64` eight; bool columns are f64 0 or 1. Durable numeric columns are f64,
including integers, so every valid i32/f64 state slot round-trips without narrowing
or normalizing negative zero. Values must be
finite; integer and declared range checks precede commit. Handles are positive
local i32 values, zero means absent. The host maps them to stable declared
identities; a wire handle is never the identity stored in a save. This preserves
identities that exceed 32 bits and permits remapping on restore.

There is one fixed, unshared memory per admitted module **per lane**, imported
as `env.memory`, with equal initial/maximum page counts. Sim/projection and view
never share memory. A page is 65,536 bytes; admission permits the existing 1–4
page range, preferring one page. The compiler reserves the entire IO range
outside its static data and heap. The host computes its size before instantiation:
`end = align16(io + 128 + kinds*24)` (22 kinds; the view lane's directory has 24) followed by each aligned region's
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
| 24 | View batches (view lane) | 4: per declared batch, `total,first,changed,pad:u32`, then `capacity` column-major 16 × f32 matrices, then `capacity × itemSize` f32 attribute values (`itemSize` the sum of the batch's attributes' sizes, 0 to 8) |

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
numeric enums use the decision command and event ids where an operation exists; new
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
A batch with `attributes` (one or two, HOST-AUDIT HA16) writes each copy's values as the attributes' components in order
(a posed draw's `aAnim` then its second pose attribute): the record's `itemSize` is their sum, at most 8, and the host
writes the first attribute's `itemSize` components from the copy's first values and the second's from the rest. A
batch's `draw` names an instanced draw its owner lends, or one of the program's own `draws` (HA16): a posed library's
draw of up to `capacity` copies the host builds, adds to the scene and lends under that id.
`sounds` (HOST-AUDIT HA16) are the cues a frame may play: the rows name each cue id once and a `capacity`, and the
host sizes kind 10 at that many records (64 bytes each; with `worldFields`, below, the two capacities summed; none
without either). Before each call the host zeroes kind
10's directory count and header offset 56; after it, both must be equal and at most the capacity. A sound is a command
record with binding 0 (bindings and targets are zero-based), op `VIEW_SOUND.op` (103, the command table's
`view.sound`; its v1 record has no reader since WASM-HOST H13), target the cue's index in `sounds.cues`, request zero
and operands `x, y, z, gain, at, 0`, all finite: `at` 1 plays the cue once at the world point (x, y, z), `at` 0 plays
it unplaced with x, y and z zero; `gain` is 0 to `VIEW_SOUND.gainMax` (4). The host validates every record with the
rest of the frame, so one record outside these rules refuses the whole frame before anything lands; a landed frame
plays its sounds in record order. A cue id resolves through the shard's audio cues as every cue row's does; one the
client cannot play is silent.
`worldFields` (HOST-AUDIT HA7, Wave 2, `view-world-field.ts`) let a frame write the shard's `script` world fields: the
rows give a `capacity` (1 to `VIEW_WORLD_FIELD.capacity`, 64) and the host lends kind 10 the sum of `sounds.capacity`
and `worldFields.capacity`, one pool carrying the ids those rows name (103 with `sounds`, 106 with `worldFields`): a
frame may spend it on either id, and a record naming any other id refuses the frame. The records fit inside
`budget.ioBytes`. The engine has the lane's records and the field write (16adba2e1); its page's wiring of
`worldFields` to the lane is still to come. A write is a command record from a binding the lane holds, op 106
(`view.worldField`), target the field's place in `look.fields` (0 first), request zero and operands `channel, x, z,
radius, value, mode`, all finite: the cells of that channel whose centres lie within `radius` metres (at most 256) of
(x, z), and always the cell holding (x, z), are set to `value` (mode 0), raised to at least it (1) or lowered to at most
it (2), `value` held to 0 to 1, each relaxing back to the
row's `rest` over its `relax`. Records land in order after the frame validates, a frozen binding's skipped. One that
names a row that is not `script`, a channel the row lacks, another mode or a radius out of range writes nothing.
engine `src/shared/engine/script/viewProgram.ts` engine `src/client/game/shardfile/clientViewProgram.ts`

### Query operation and reply records

Query ids 4 and 5 are the decision list ids; 8 through 13 are query-ring ids.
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
columns still commit at the next tick. One afterBodies resolver receives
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
integer, count and RNG continuation before staging anything. Keep the decision
quotas: 32 commands per call, 128 per tick, four spawns and eight timers, enforced
by the host over all bindings/calls in its authority. A full output/request ring
refuses that call atomically; no partial prefix, truncation or overwrite of
pending work. Requests and replies use unique nonzero request ids scoped to the
stable binding. Their capacities are declared by host metadata and must fit the
fixed memory; no guest chooses an allocation size.

Sim commits the validated transaction at the next tick, in the decision host's
order. Queries are answered in that tick's `afterBodies` phase and delivered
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
records inside the same native continuation. Native commit prepares the page bank for the original entered
post-update drain; it does not execute those page effects early. Actor pointers
are transient original declared-slot references, never saved or resolved again
mid-bank. In-memory f64 values preserve signed zero; JSON persistence retains
its existing numeric zero canonicalization.

Projection requests are synchronous, stateless and channel-only. Independent
requests may share one call; dependent requests require staged continuations,
never a reentrant guest callback. A failed batch publishes no channel or RNG
advance. Families are explicitly tagged sim or view: sim observations and ground
are renderer-free; view families cannot write simulation or durable columns.

Batching, ground-height queries and sim reads are described above, under
[Return projections](#return-projections-actorsreturn-scripts) and
[Sim reads](#sim-reads-simreads-wasm-host-h18).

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
sample stamps, ring overflow and mixed valid/invalid transaction output. No
fallback to another ABI is permitted for a refused v2 binary.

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
rights. One grassland shard replaces its mounted executable with one
ABI2 projection, witness-free since sdk 0.9.19.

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
without groups keep their original layout and compiler bytes.

This API enables a coherent shared executable selection; it does not itself
activate pack/herd laws or change shipping admission rows. The producer must
supply the SAME complete selected descriptor to every numeric/group consumer
and prove the original numeric outputs/RNG.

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
