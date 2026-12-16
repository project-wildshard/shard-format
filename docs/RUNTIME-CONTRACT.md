# Runtime contract: what a shard may declare

> Written by: Claude

> **State:** living, 2026-11-16. TC-E7 adds the item-use flag contract; engine support is a separate pending change.
> The engine host columns were copied from engine `8f613824` (SHARD-AUTHORING SA19).

A shard is data. A shard file never carries code that engine imports: it declares names, and engine runs only the
**host-owned hosts** compiled into it, on the page (the browser client) and on the server (rooms, and the worker that runs
the server's code inside every page, offline included). This page lists every name a shard may declare, which engine
host serves it, and what validation refuses. An agent can read it without reading engine.

Read with [SHARDFILE.md](SHARDFILE.md) (the fields inside each section), [SCRIPT-ABI.md](SCRIPT-ABI.md) (the Wasm
scripts) and [PLATFORM-FILE-FAMILIES.md](PLATFORM-FILE-FAMILIES.md) (the named files).

Words: **page** is the game's web client; **server** is rooms and the offline worker; **both** means engine's shared
code, run by both sides; **shard-format** means the host parses the section with this package's schema. **Validation**
is shard-format's check of a shard file, which runs on the author's machine, in the API and in engine; every "refused"
below is validation (or engine's load, where named) failing.

## Creature skin variants

A `platform.skin` look keeps its required `parameters.skin` hash. It may also
name `parameters.variants`, a library JSON file with
`{ "version": 1, "skins": { "variant-id": "skin-json-hash" } }`.
The table contains 1 to 64 entries and names every variant of that look's species
exactly. Each key is 1 to 128 characters. Its dependencies are exactly the unique
skin JSON hashes, including the default skin. Each skin JSON depends on exactly
its declared GLB. Multiple variants may share one skin.

Admission checks every distinct skin's real GLB, cost, sockets and clips. A table's
skins share their family, skeleton, joint/clip/socket names and material bindings;
geometry, rest offsets and animation samples may differ. Canonical object order
does not affect the material comparison. Missing entries or bytes, extra entries
or dependencies, incompatible contracts and a missing library root refuse.
Existing looks without a table retain their single skin.

## Generated and hand-kept

Every table below between `generated` markers comes from this package's code, through `node src/tools/runtime-contract.ts write`.
`src/tools/runtime-contract.test.ts` fails when the page differs from the code. Two columns are engine's alone and are
hand-kept in [`src/tools/runtime-hosts.json`](../src/tools/runtime-hosts.json): a section's **Engine host** (engine
`scripts/host-ruler/roots.mjs` `SECTION_HOSTS`) and a kind's **Page host** and **Reads sections** (engine
`src/client/game/shardfile/clientPlan.ts` `CLIENT_FEATURES`). The test fails when that file misses a section or a kind
this package defines, or names one it doesn't. It cannot see an engine host that was renamed: when engine changes either
table, copy it again and rerun `write`. The follow-up that closes this gap is an engine check (HOST-RULER) that reads
`@wildshard/shard-format/runtime-hosts.json` (it ships in the package) from the pinned shard-format and fails when `SECTION_HOSTS` or `CLIENT_FEATURES` differ from it.

The **Users** columns (HOST-AUDIT HA23) say which engine-pinned shards use a section, a kind, a server host or a
named-file family: up to three by slug, else a count of all with the first three. They come from
[`src/tools/contract-users.json`](../src/tools/contract-users.json), which `node src/tools/contract-users.ts write`
measures from engine's `test/pins/shardfiles.json` at its origin/main and the pinned tars (the pins are not in this
repo, so the page reads the record, and a clean copy rebuilds the page from it). Re-measure when engine moves a pin.

## 1. Sections

A section is one file, `sections/<name>.json` in the shard file folder, listed in `shard.json` `sections[]` with its
schema id. Every section is at version 1: the schema id is exactly `wildshard:<name>@1`. A shard may list at most 256
sections; together they may not pass `sourceBytes` (section 7). There are no custom sections.

**Holds** says what the file contains. A **root** section is a slice of the shard file's root fields (the tables in
[SHARDFILE.md](SHARDFILE.md)): `{ "tiles": …, "far": … }`, `{ "rows": { "species": … } }` or `{ "runtime": { "spawns": … } }`,
and nothing else. A **plain value** section holds its own schema's value, defined in `src/format/platformDataSections.ts`.

<!-- generated:sections -->
| Section | Schema | Holds | Engine host | Users |
| --- | --- | --- | --- | --- |
| `actors/creatures` | `wildshard:actors/creatures@1` | root `creatures` | `installDeclaredBrains` (server) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `actors/crowds` | `wildshard:actors/crowds@1` | root `crowds` | `prepareDeclaredCrowds` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `actors/moves` | `wildshard:actors/moves@1` | plain value | `ActorMoveRunner` (server), `parseActorMoves` (shard-format) | 6 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `actors/npcs` | `wildshard:actors/npcs@1` | root `questNpcs` | `installDeclaredQuestHost` (server) | 4 of 27 (driftwood-isle, far-reach, pine-hollow …) |
| `actors/return-scripts` | `wildshard:actors/return-scripts@1` | plain value | `ReturnProgram` (both), `parseDecisionScripts` (shard-format) | 4 of 27 (driftwood-isle, nalati-grasslands, nine-dragon-stack …) |
| `actors/senses` | `wildshard:actors/senses@1` | plain value | none: HOST-AUDIT HA20 (G14): read by the engine's senses host (species hearing, close range, alert and lose timers, cover the player hides in, stance, noise, ambush, safe volumes that bar or push foes) and the page's crouch answer and touch crouch disc (`crouchDisc`). On a product with `actors/senses` the old `player/stealth` host stands down. | nalati-grasslands |
| `actors/spawn-scripts` | `wildshard:actors/spawn-scripts@1` | plain value | `SpawnScript` (server), `parseSpawnScript` (shard-format) | nalati-grasslands, pine-hollow |
| `actors/spawns` | `wildshard:actors/spawns@1` | root `runtime.spawns` | `installDeclaredBrains` (server) | driftwood-isle, nalati-grasslands, pine-hollow |
| `actors/species` | `wildshard:actors/species@1` | root `rows.species` | `speciesResolver` (server), `clientSpeciesLooks` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `actors/strikes` | `wildshard:actors/strikes@1` | plain value | none: Consumed by the runtime's explicitly imported creature host. | 4 of 27 (driftwood-isle, far-reach, pine-hollow …) |
| `audio/audio` | `wildshard:audio/audio@1` | root `audio` | `installDeclaredAudio` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `client/plan` | `wildshard:client/plan@1` | plain value | `installClientPhase` (page) | 24 of 27 (driftwood-isle, far-reach, glowfen …) |
| `collections/displays` | `wildshard:collections/displays@1` | plain value | `CollectionCatalogue` (page) | driftwood-isle |
| `combat/encounters` | `wildshard:combat/encounters@1` | root `encounters`, `elites` | `createShardfileSim` (server) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `combat/items` | `wildshard:combat/items@1` | root `items` | `installDeclaredItems` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `combat/strikes` | `wildshard:combat/strikes@1` | root `rows.strikes` | `createShardfileSim` (server) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `economy/ledger` | `wildshard:economy/ledger@1` | root `ledger` | `Ledger` (both), `installLedgerEmitter` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `economy/loot` | `wildshard:economy/loot@1` | root `rows.loot` | `declaredLootPresentation` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `explore/catalogue` | `wildshard:explore/catalogue@1` | plain value | `explorerRoster` (page) | 6 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `held/arms` | `wildshard:held/arms@1` | plain value | `HeldClaims` (page), `HeldView` (page) | driftwood-isle, nine-dragon-stack |
| `held/equipment` | `wildshard:held/equipment@1` | plain value | `HeldEquipment` (page) | pine-hollow |
| `held/finishes` | `wildshard:held/finishes@1` | plain value | `HeldFinishes` (page) | nalati-grasslands, pine-hollow |
| `held/gear` | `wildshard:held/gear@1` | plain value | `heldGear` (page) | pine-hollow |
| `held/loadout` | `wildshard:held/loadout@1` | plain value | `installHeldLoadout` (page) | pine-hollow |
| `held/melee` | `wildshard:held/melee@1` | plain value | none: Read by a native world whose plan names no item.swept host (engine, meta ONE-FORMAT OF22d2); until then each shard's item.swept host reads its server policy file. | — |
| `look/colour-functions` | `wildshard:look/colour-functions@1` | plain value | `materialColourGraph` (page) | nalati-grasslands |
| `look/keyed-sky` | `wildshard:look/keyed-sky@1` | plain value | `keyedSkyBackdrop` (page) | — |
| `look/look` | `wildshard:look/look@1` | root `look`, `presentation` | `shardfileLook` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `look/map` | `wildshard:look/map@1` | root `map` | `reserveMapImage` (page) | 23 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `look/materials` | `wildshard:look/materials@1` | root `rows.looks` | `clientMaterials` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `look/painted` | `wildshard:look/painted@1` | plain value | `productPaintedLook` (page) | far-reach, sunscar-dunes |
| `look/toon` | `wildshard:look/toon@1` | plain value | `toonLook` (page) | driftwood-isle |
| `models/baked-blocks` | `wildshard:models/baked-blocks@1` | plain value | `IslandLibrary` (page) | — |
| `models/displays` | `wildshard:models/displays@1` | plain value | `CollectionCatalogue` (page) | — |
| `models/island-library` | `wildshard:models/island-library@1` | plain value | `IslandLibrary` (page) | driftwood-isle |
| `models/library` | `wildshard:models/library@1` | plain value | none: HOST-AUDIT HA11 (G6): read by the engine's one model path (lods, far cards, shadow proxies, sockets, colliders) once its reader lands (the E step); until then admission checks the rows and nothing else reads them. | — |
| `player/levels` | `wildshard:player/levels@1` | plain value | none: HOST-AUDIT HA30 (G19): one level and XP row (top level, XP per level, band labels, con colours, XP sources), read by the engine's progression once its reader lands (the E step); until then admission checks the row and nothing else reads it. | — |
| `player/stealth` | `wildshard:player/stealth@1` | plain value | `StealthController` (page), `StealthRowsSchema` (shard-format) | nalati-grasslands |
| `quests/directors` | `wildshard:quests/directors@1` | root `directors` | `DirectorStageLane` (both) | far-reach, nine-dragon-stack, sunscar-dunes |
| `quests/host` | `wildshard:quests/host@1` | root `questHost` | `installDeclaredQuestHost` (server) | 4 of 27 (driftwood-isle, far-reach, pine-hollow …) |
| `quests/quests` | `wildshard:quests/quests@1` | root `quests` | `DeclaredQuests` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `server/boss` | `wildshard:server/boss@1` | plain value | `prepareNativeAssembly` (server) | nalati-grasslands, pine-hollow |
| `server/patrol` | `wildshard:server/patrol@1` | plain value | `prepareNativeAssembly` (server) | nalati-grasslands |
| `server/plan` | `wildshard:server/plan@1` | plain value | `serverPlan` (server) | 24 of 27 (driftwood-isle, far-reach, glowfen …) |
| `server/quest` | `wildshard:server/quest@1` | plain value | `prepareNativeAssembly` (server) | driftwood-isle, pine-hollow |
| `server/riding` | `wildshard:server/riding@1` | plain value | `prepareNativeAssembly` (server) | nalati-grasslands |
| `server/world` | `wildshard:server/world@1` | plain value | `prepareNativeAssembly` (server) | driftwood-isle, nalati-grasslands, pine-hollow |
| `sim/bodies` | `wildshard:sim/bodies@1` | plain value | `DeclaredBodyOps` (server), `DeclaredBodyOpsSchema` (shard-format) | driftwood-isle |
| `sim/client-channels` | `wildshard:sim/client-channels@1` | root `clientChannels` | `ClientScriptViews` (page) | 5 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `sim/client-scripts` | `wildshard:sim/client-scripts@1` | root `clientScripts` | `createShardfileClientScripts` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `sim/hooks` | `wildshard:sim/hooks@1` | root `hooks` | `createShardfileScriptLane` (server) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `sim/modules` | `wildshard:sim/modules@1` | plain value | `SimModulesSchema` (shard-format), `admitScriptContract` (shard-format) | 6 of 27 (brasscap-mesa, driftwood-isle, glowfen …) |
| `sim/plumbing` | `wildshard:sim/plumbing@1` | root `plumbing` | `installDeclaredPlumbing` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `sim/reads` | `wildshard:sim/reads@1` | plain value | `installSimReads` (server), `SimReadsV2Schema` (shard-format) | nalati-grasslands |
| `sim/runtime-plan` | `wildshard:sim/runtime-plan@1` | plain value | `prepareProductRuntimePlan` (server) | far-reach, sunscar-dunes |
| `sim/scripts` | `wildshard:sim/scripts@1` | plain value | `DecisionHost` (server), `parseDecisionScripts` (shard-format) | 7 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `sim/sim` | `wildshard:sim/sim@1` | root `sim` | `createShardfileScriptLane` (server) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `state/migrations` | `wildshard:state/migrations@1` | root `migrations` | `logicalStateFromLane` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `state/modes` | `wildshard:state/modes@1` | root `modes` | `playerModes` (both) | 5 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `state/state` | `wildshard:state/state@1` | root `state` | `numericScriptState` (server) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `ui/card` | `wildshard:ui/card@1` | root `accent` | none: Discovery metadata; no per-shard executable implementation. | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `ui/compendium` | `wildshard:ui/compendium@1` | root `rows.compendiums` | `declaredProductCompendium` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `ui/completion` | `wildshard:ui/completion@1` | plain value | `installCompletion` (page) | driftwood-isle, mirror-salt, mossgate |
| `ui/level` | `wildshard:ui/level@1` | root `manifest` | none: Metadata read by another host. | 7 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `ui/strings` | `wildshard:ui/strings@1` | plain value | none: Read by an explicitly imported consumer, not executed. | 6 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `ui/ui` | `wildshard:ui/ui@1` | root `ui`, `targets`, `widgets` | `mountDeclaredUi` (page), `installDeclaredTargets` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `view/modules` | `wildshard:view/modules@1` | plain value | `ViewModulesSchema` (shard-format), `admitScriptContract` (shard-format) | 4 of 27 (driftwood-isle, nalati-grasslands, nine-dragon-stack …) |
| `world/collision` | `wildshard:world/collision@1` | root `meshCollision` | `installShardfileColliders` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/days` | `wildshard:world/days@1` | root `rows.days` | `declaredDay` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/edge` | `wildshard:world/edge@1` | root `edge`, `entryways`, `edgeObservations` | `createPortalTraversal` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/movers` | `wildshard:world/movers@1` | root `movers` | `createComposedMoverHost` (server), `installClientMoverOwners` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/native-collision` | `wildshard:world/native-collision@1` | plain value | none: HOST-AUDIT HA11: a native world's collision bake (floor and solids), read by its server world's bake (bake.rows names it). | pine-hollow |
| `world/navigation` | `wildshard:world/navigation@1` | root `navigation` | `installProductNavigation` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/pages` | `wildshard:world/pages@1` | plain value | none: HOST-AUDIT HA12 and HA13 (G1): read by the engine's page path (layers in one column, interiors with their own light and muted weather, roof cover, backdrop pages never collided, shadow flags by tag, scatter and lamp maps designed) once its reader lands (the E step); until then admission checks the rows and nothing else reads them. | — |
| `world/physics` | `wildshard:world/physics@1` | plain value | none: Handed to the runtime's explicitly imported native host. | — |
| `world/props` | `wildshard:world/props@1` | root `props` | `propColliderDescriptors` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/scenes` | `wildshard:world/scenes@1` | plain value | `installWorldScenes` (page) | 6 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `world/spawn` | `wildshard:world/spawn@1` | root `spawn` | none: Level admission metadata. | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/tags` | `wildshard:world/tags@1` | plain value | none: HOST-AUDIT HA8 (G12): read by the engine's tag query once its reader lands (the E step); until then admission checks the tags and nothing else reads them. | nalati-grasslands, pine-hollow |
| `world/targets` | `wildshard:world/targets@1` | plain value | `WorldTargetHost` (both) | 5 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/terrain` | `wildshard:world/terrain@1` | root `terrain`, `nativeGround` | `clientGround` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/tiles` | `wildshard:world/tiles@1` | root `tiles`, `far`, `near`, `ring` | `clientTileViews` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/traversal` | `wildshard:world/traversal@1` | root `traversal` | `createPortalTraversal` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/trees` | `wildshard:world/trees@1` | plain value | `productTreeSet` (page), `placeForestPageModels` (page) | nalati-grasslands, pine-hollow |
| `world/vehicles` | `wildshard:world/vehicles@1` | plain value | none: Read by the vehicle runtime (meta MIRROR-SALT-ZONE MSZ6 to MSZ9); until then the engine runs each dock as its steer carry (`vehicleCarryMovers`). | mirror-salt |
| `world/water` | `wildshard:world/water@1` | root `water`, `falls` | `installClientWater` (page), `shardfileWater` (page) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/waypoints` | `wildshard:world/waypoints@1` | plain value | none: HOST-AUDIT HA29 (G26, G21): read by the engine's one placement path (respawn, checkpoints, travel, the saved place) once its reader lands (the E step); until then admission checks the posts and nothing else reads them. | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
| `world/weather` | `wildshard:world/weather@1` | root `rows.weather` | `declaredWeather` (both) | 27 of 27 (brasscap-mesa, driftwood-isle, far-reach …) |
<!-- /generated:sections -->

An `itemActions` row under `targets` may declare `setsFlag`, a single flag id
present in `quests.flags`. For example, a lantern refill scene may name
`"setsFlag": "chest.opened"`. Unknown flag references fail validation.
The receiving host must set it only for the player whose item use it accepts;
walking near the prompt does not raise it. A row without this optional field
keeps its previous behavior. Engine implementation and the two-player proof
remain TEMPLATE-E2E TC-E7; the schema alone does not close that row.

A species may declare ordered `harvest` entries with `item`, positive integer
`count`, and an optional list of `variants`. Omitting `variants` matches every
admitted variant; an empty harvest list yields nothing. A declaration holds at
most 64 entries and 64 total item units before selectors reduce delivery.
Variant selectors must name that species' variants, including its older
producer contract's spawn-only variants. Full shard admission also requires
each item in `items.catalogue`. Both species contracts use the same
`harvestRows` schema; producer content and engine consumption remain
ONE-FORMAT OF31b2 and OF31b3.

A journal icon may declare `image` with an admitted raster image hash or the
existing bounded inert SVG sketch envelope. Raster images must be in the
charged library closure with kind `image`; inline SVG uses the existing
sketch raster CPU/GPU measurement and is counted once per distinct source.
An image may set `tint: "currentColor"` to use its alpha as a mask painted
by the sticker's inherited CSS color. Omit it to retain image colors.
Selectors keep their current entry-kind and match-kind behavior. An image
row cannot also declare a legacy glyph. Older glyph rows remain accepted
until ONE-FORMAT OF31c2 replaces their producer and runtime path; this
schema addition alone does not enable image rendering in an older engine.

A gameplay species row may declare the boolean `capExempt`. It is absent
from look-only metadata. Strike rows and melee swings may declare `debris`
with a required `default` effect and up to 64 unique `overrides`. Each
override names a target species row id and an `effect`. Effects declare
`surface` (`shell`, `wood` or `sand`), integer `count` from 0 to 64,
`atFeet` and `sparks` booleans. The `rows` and `speciesPrograms` readers and full
item admission reject unknown target species ids; standalone strikes
check syntax without inventing a catalogue. Native runtime-plan metadata
retains its separate interpreter admission. Runtime support and older
source conversion remain ONE-FORMAT OF31d2 and OF31d3.

Manifest and native-hunt `fight` metadata may declare `capExemptTags`:
up to 512 unique exact dotted strings, each at most 521 characters.
Punctuation is literal, including `*`. The `incomingCapPolicy` compiler
lowers older aliases once, preserving request, state, effect and
environment-hit tags. When both fields exist, admission requires identical
sets. Species `capExempt` booleans override this conditional policy;
absence retains it. This contract alone does not add support to older
engine readers.

## 2. `client/plan` kinds

`client/plan` is `{ "version": 1, "features": [ … ] }`, at most 64 features. Each feature's `kind` picks one
compiled-in page host; a feature never names a module, owner or property path. The server's code ignores `client/plan`
except for the five reads engine's server-parity audit lists (HS6 moves them into native-assembly rows).

**Side** comes from `src/format/feature-sides.ts`: `view` draws on the page and writes no gameplay; `both` means the
server owns the gameplay and the page draws it, and **Server host** names the server installer. A kind with no side
is refused ("Unsided content kind"). **Reads sections** must be present in the shard file, or engine's load refuses
("Missing feature section"), with four exceptions: `world.updates` without a `toon-look` row, `held.claims.prepare` with
a `source`, and `content.catalogue` without finishes need none; `species.program` with a `catalogue` needs
`look/hull-book`.

<!-- generated:kinds -->
| Kind | Side | Server host | Page host | Reads sections | Users |
| --- | --- | --- | --- | --- | --- |
| `arena-room.entry` | view | — | `installArenaRoomEntry` | — | nalati-grasslands |
| `audio.cues` | view | — | `installClientCues` | `world/scenes` | far-reach, nalati-grasslands, pine-hollow |
| `audio.scene` | view | — | `enterClientAudioScene`, `installClientAudioScene` | — | 19 of 27 (nalati-grasslands, nine-dragon-stack, open-plot-alien-plain …) |
| `bag.finds` | view | — | `installClientFinds` | — | — |
| `boss.telegraph` | view | — | `installClientBossTelegraph` | `sim/runtime-plan`, `actors/strikes` | far-reach, sunscar-dunes |
| `combat.targets` | both | `heldArms` | `installCombatTargets` | — | — |
| `content.catalogue` | both | `loadout` | `installClientCatalogue` | `held/finishes` | driftwood-isle, nalati-grasslands, pine-hollow |
| `debug.expose` | view | — | `SceneDressing` | — | nalati-grasslands |
| `elite.construct` | both | `windElite` | `installClientEliteConstruction` | — | nalati-grasslands |
| `elite.entry` | both | `windElite` | `installClientEliteEntry` | — | nalati-grasslands |
| `fx.trail` | view | — | `installClientTrails` | `world/scenes` | far-reach |
| `held.claims.install` | both | `heldArms` | `installHeldClaimsEntry` | — | driftwood-isle, nalati-grasslands |
| `held.claims.prepare` | both | `heldArms` | `prepareHeldClaimsEntry` | `held/arms` | driftwood-isle, nalati-grasslands |
| `held.cosmetics` | view | — | `installClientCosmeticFinishes` | `held/finishes` | — |
| `held.melee` | both | `melee` | `enterClientHeldMelee`, `installClientHeldMelee` | `look/painted` | far-reach, sunscar-dunes |
| `held.ranged-feel` | view | — | `installHeldRangedFeel` | — | — |
| `held.ranged-page` | both | `heldRanged` | `installEntryRangedPage`, `prepareRangedPage` | `held/finishes` | pine-hollow |
| `light.emitters` | view | — | `installLightEmitters` | `world/scenes` | glowfen, sunscar-dunes |
| `look.painterly` | view | — | `setPainterlyLook` | — | nalati-grasslands |
| `motion.channels` | view | — | `installSceneMotion` | `world/scenes` | far-reach, sunscar-dunes |
| `page.life` | view | — | `installClientPageLife` | — | — |
| `play.entry` | view | — | `installClientPlayEntry` | — | — |
| `player.enter` | both | `fallFloor` | `enterClientPlayer`, `installClientPlayerEnter` | — | far-reach, sunscar-dunes |
| `population.wildlife` | view | — | `clientWildlife`, `installClientWildlife` | — | nalati-grasslands |
| `portal.ride` | both | `portalRide` | `installDeclaredPortalRide` | — | nine-dragon-stack |
| `practice.course` | view | — | `installPracticeCourse` | — | nalati-grasslands, nine-dragon-stack |
| `quest.chapter-view` | view | — | `installEntryChapterView` | — | nalati-grasslands |
| `quest.composition` | both | `questComposition` | `installEntryQuestComposition` | — | driftwood-isle, pine-hollow |
| `quest.continuation` | both | `keepsakes` | `installQuestContinuationFile` | — | driftwood-isle |
| `quest.page` | both | `questHost` | `finishClientQuestPage`, `installClientQuestPage` | `world/scenes`, `world/targets`, `look/painted` | far-reach, sunscar-dunes |
| `quest.reference` | both | `places` | `installEntryQuestReference` | — | driftwood-isle |
| `quest.spawns` | view | — | `installDeclaredQuestSpawns`, `publishEntryOwner` | — | pine-hollow |
| `quest.views` | view | — | `installEntryQuestViews` | `world/scenes` | — |
| `quest.world` | both | `places` | `prepareQuestWorldEntry` | — | driftwood-isle |
| `riding.session` | view | — | `installClientRiding` | — | nalati-grasslands |
| `state.adventure` | both | `saves` | `installClientAdventurePersistence` | — | nalati-grasslands |
| `state.records` | both | `saves` | `installClientAdventurePersistence` | — | — |
| `stealth.entry` | both | `stealth` | `installClientStealthEntry`, `prepareClientStealthEntry` | — | nalati-grasslands |
| `strings.register` | view | — | `levelRegistrations.strings` | `ui/strings` | 6 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `taming.entry` | view | — | `installTamingEntry` | — | nalati-grasslands |
| `timed.encounters` | both | `slots` | `installClientTimedEncounters` | — | nalati-grasslands |
| `view.program` | both | `poseViews` | `installViewProgram` | `view/modules` | 4 of 27 (driftwood-isle, nalati-grasslands, nine-dragon-stack …) |
| `weather.fields` | view | — | `installWeatherFields` | — | — |
| `weather.forest` | view | — | `installClientForestWeather` | — | nalati-grasslands, pine-hollow |
| `world.ambient-life` | both | `harvest` | `installClientAmbientLife` | — | — |
| `world.assembly` | both | `collision` | `installClientWorldAssembly` | `world/scenes` | driftwood-isle, nalati-grasslands, nine-dragon-stack |
| `world.baked` | both | `collision` | `installClientBakedTiles` | — | driftwood-isle |
| `world.bind-sets` | view | — | `bindEnteredClientPlaceSets` | — | driftwood-isle |
| `world.dressing` | both | `collision` | `SceneDressing` | `world/scenes` | nalati-grasslands |
| `world.forest-page` | both | `collision` | `enterClientForestPage`, `installClientForestPage` | — | pine-hollow |
| `world.grass-field` | view | — | `installClientMeadow` | — | — |
| `world.meadow` | view | — | `installClientMeadow` | — | nalati-grasslands |
| `world.movers` | both | `movers` | `installClientMoverOwners` | `world/movers` | — |
| `world.paths` | both | `collision` | `installClientPathRamps` | — | driftwood-isle, nalati-grasslands |
| `world.runtime-hooks` | both | `fallFloor` | `installClientRuntimeHooks` | — | driftwood-isle, nine-dragon-stack |
| `world.scene-page` | both | `collision` | `enterClientForestPage`, `installClientForestPage` | — | — |
| `world.scenes` | both | `collision` | `StreamingCamera`, `cameraCone`, `followResidentTiles`, `installWorldScenes`, `noteTileBytes`, `productTileRing`, `residentTiles` | `world/scenes` | 4 of 27 (driftwood-isle, far-reach, nalati-grasslands …) |
| `world.sets` | view | — | `installClientPlaceSets` | — | 4 of 27 (driftwood-isle, nalati-grasslands, nine-dragon-stack …) |
| `world.updates` | view | — | `installWorldUpdates` | `look/toon` | 19 of 27 (driftwood-isle, nalati-grasslands, open-plot-alien-plain …) |
| `world.water` | view | — | `installClientWaterSurfaces` | — | driftwood-isle, nalati-grasslands |
<!-- /generated:kinds -->

### `world.assembly` stages

A `world.assembly` feature's `rows.stages[]` each carry a `kind`, sided the same way. A stage that places solids is
`both`, built on the server by the `collision` bake.

<!-- generated:stages -->
| Stage | Side | Server host |
| --- | --- | --- |
| `ambient-flock` | view | — |
| `arena-room` | both | `arenaRoom` |
| `drawn-models` | view | — |
| `dressing` | both | `collision` |
| `dressing-anchor` | both | `collision` |
| `dressing-piece` | both | `collision` |
| `entry` | both | `collision` |
| `fixed-draws` | view | — |
| `group` | both | `collision` |
| `mesh` | both | `collision` |
| `painted-reseed` | view | — |
| `painted-world` | view | — |
| `place` | both | `collision` |
| `rope-chain` | both | `ropeDecks` |
| `rope-deck` | both | `ropeDecks` |
| `site` | both | `collision` |
| `streamed-cover` | view | — |
| `water-surface` | view | — |
<!-- /generated:stages -->

## 3. Server-class files

`server/native-assembly.json` is a shard's native runtime plan; any other `server/<name>.json` is plain rows the plan
reads (J90). They ship only in `shard.json` `admission.server`: never in `files`, a section or a pack, so no page can
fetch one (J91). The plan's `features[]` each name a server host:

<!-- generated:server -->
`server/native-assembly.json` `features[].host`, 39 hosts:

| Host | Users |
| --- | --- |
| `ammunition` | — |
| `boss.arena` | nalati-grasslands |
| `boss.ground` | pine-hollow |
| `boss.open-arena` | nalati-grasslands |
| `collision` | — |
| `collision.pieces` | — |
| `combat.motion` | — |
| `commands` | — |
| `day.declared` | — |
| `day.keyed-sky` | — |
| `day.toon` | — |
| `decisions` | — |
| `encounter.patrol` | nalati-grasslands |
| `grapple` | — |
| `held.arms` | — |
| `item.ranged` | — |
| `item.swept` | — |
| `loadout` | — |
| `population.elites` | — |
| `population.elites-ready` | — |
| `population.environment` | — |
| `population.roster` | — |
| `population.spawn-script` | — |
| `portal.ride` | — |
| `quest.chapter` | driftwood-isle |
| `quest.composition` | driftwood-isle, pine-hollow |
| `quest.kill-steps` | driftwood-isle |
| `riding.elites` | nalati-grasslands |
| `riding.elites-ready` | nalati-grasslands |
| `riding.environment` | nalati-grasslands |
| `riding.groups` | nalati-grasslands |
| `riding.hunt` | nalati-grasslands |
| `riding.roster` | nalati-grasslands |
| `riding.taming` | — |
| `riding.trample` | nalati-grasslands |
| `water.field` | — |
| `water.sea` | — |
| `weather.native` | — |
| `weather.program` | — |

`sim/runtime-plan` `kind`: `held-melee`.
<!-- /generated:server -->

A shard with neither plan runs on engine's data cell, which builds its world from the sections alone.

## 4. Named files

A JSON file in `files` with a `name` must match a registered family, and validation runs that family's defining schema
on it. An unregistered name is refused ("Unregistered named JSON"), and `custom/` names are retired. Unnamed files
(GLB, KTX2, audio, Wasm, tiles, binaries, images) are referenced by hash from the sections. How a family is admitted:
[PLATFORM-FILE-FAMILIES.md](PLATFORM-FILE-FAMILIES.md). **Defining schema** is the registry's schema id, which keeps the old
`@wildshard/format` spelling; it is a string, not an import path (import from `@wildshard/shard-format`).

<!-- generated:families -->
| Name pattern | Defining schema | Users |
| --- | --- | --- |
| `^server\/native-assembly\.json$` | `@wildshard/format/nativeAssembly#NativeAssemblySchema` | — |
| `^server\/[a-z0-9][a-z0-9.-]*\.json$` | `@wildshard/format/nativeAssembly#NativeAssemblyDataSchema` | driftwood-isle, nalati-grasslands, pine-hollow |
| `^quests\/runtime\.json$` | `@wildshard/format/questRuntime#QuestRuntimeDocumentSchema` | pine-hollow |
| `^quests\/content\.json$` | `@wildshard/format/questPageComposition#ChapterViewSchema` | nalati-grasslands |
| `^poses\/monkey\.json$` | `@wildshard/format/mixedPopulation#PerchBodyFileSchema` | driftwood-isle |
| `^quests\/interaction-source\.json$` | `@wildshard/format/questInteractionSource#QuestInteractionSourceSchema` | driftwood-isle |
| `^(?:sim\/population-metadata\|world\/habitats\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/populationEnvironment#PopulationHabitatSchema` | nalati-grasslands |
| `^sim\/taming-poses\.json$` | `@wildshard/format/populationRoster#TamingPoseFileSchema` | nalati-grasslands |
| `^quests\/native-spots\.json$` | `@wildshard/format/nativeQuestComposition#NativeQuestServiceSpotsSchema` | pine-hollow |
| `^quests\/contracts\.json$` | `@wildshard/format/contracts#ContractCatalogueSchema` | pine-hollow |
| `^quests\/discovery\.json$` | `@wildshard/format/questStory#AdventureContentSchema` | driftwood-isle |
| `^quests\/hints\.json$` | `@wildshard/format/questSteps#QuestHintRowsSchema` | driftwood-isle |
| `^quests\/carried\.json$` | `@wildshard/format/questSteps#CarriedQuestSchema` | nalati-grasslands |
| `^sim\/returns\.json$` | `@wildshard/format/namedJsonContracts#PageReturnRowsSchema` | driftwood-isle |
| `^actors\/roster\.json$` | `@wildshard/format/populationRoster#NativePopulationRowsSchema` | pine-hollow |
| `^actors\/elites\.json$` | `@wildshard/format/eliteFeature#EliteFeatureSchema` | pine-hollow |
| `^actors\/sheep\.json$` | `@wildshard/format/speciesActorsFile#SpeciesActorsFileSchema` | nalati-grasslands |
| `^look\/crowd-bodies\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$` | `@wildshard/format/speciesActorsFile#CrowdBodySchema` | nalati-grasslands |
| `^(?:actors\/wildlife\|actors\/populations\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/wildlifePopulation#WildlifePopulationSchema` | nalati-grasslands |
| `^combat\/(?:roaming\|roaming\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/roamingCombat#RoamingCombatSchema` | — |
| `^client\/ranged-page\.json$` | `@wildshard/format/rangedPage#RangedPageSchema` | pine-hollow |
| `^combat\/(?:room-entry\|rooms\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/arenaRoomDocument#ArenaRoomDocumentSchema` | — |
| `^combat\/(?:timed-encounters\|schedules\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/encounterRows#TimedEncountersSchema` | — |
| `^combat\/(?:titan-fight\|fights\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/arenaScriptRows#ArenaScriptFightFileSchema` | — |
| `^combat\/(?:titan-geometry\|fight-geometry\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/arenaScriptRows#ArenaScriptGeometrySchema` | — |
| `^models\/(?:cloud-specimen\|cloud-specimens\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/encounterRows#CloudSpecimenSchema` | nalati-grasslands |
| `^riding\/mounted-figure\.json$` | `@wildshard/format/mountedSpecimenRows#MountedSpecimenSeatSchema` | nalati-grasslands |
| `^riding\/session\.json$` | `@wildshard/format/riding#ClientRidingSessionSchema` | nalati-grasslands |
| `^geometry\/fixed-kits(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})?\.json$` | `@wildshard/format/practiceCourseRows#FixedPracticeFileSchema` | nine-dragon-stack |
| `^models\/fixed-geometry(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})?\.json$` | `@wildshard/format/islandLibrary#FixedGeometryGroupsSchema` | driftwood-isle |
| `^models\/(?:cover-phone\|specimen-books\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/specimenCatalogue#SpecimenBookSchema` | nalati-grasslands |
| `^models\/cover-desktop\.json$` | `@wildshard/format/specimenCatalogue#SpecimenBookSchema` | nalati-grasslands |
| `^models\/gear-book\.json$` | `@wildshard/format/specimenCatalogue#SpecimenBookSchema` | nalati-grasslands |
| `^models\/held-cards\.json$` | `@wildshard/format/heldArms#HeldGraphCardsSchema` | nine-dragon-stack |
| `^look\/(?:cover-appearance\|appearances\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/coverAppearance#CoverAppearanceSchema` | pine-hollow |
| `^world\/(?:island\/plan-(?:phone\|desktop)\|baked-plans\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/bakedTiles#BakedPlacementPlanSchema` | driftwood-isle |
| `^people\/cards(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})?\.json$` | `@wildshard/format/questFigures#KitFigureCardsSchema` | driftwood-isle |
| `^world\/(?:building-life\|building-lives\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/buildings#BuildingLifeDocumentSchema` | driftwood-isle |
| `^world\/(?:cover-composition\|compositions\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/streamedCover#CoverCompositionSchema` | driftwood-isle |
| `^models\/(?:shape-book\|fixed-draws\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/fixedDraws#FixedDrawRowsSchema` | nalati-grasslands |
| `^quests\/chapters\.json$` | `@wildshard/format/questStory#ChapterStoryPresentationSchema` | nalati-grasslands |
| `^world\/weather\.json$` | `@wildshard/format/weatherBundle#WeatherDocumentSchema` | nalati-grasslands, pine-hollow |
| `^audio\/(?:scene\|scenes\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/audioScene#AudioSceneSchema` | nalati-grasslands |
| `^look\/post\.json$` | `@wildshard/format/postGraphLook#PostGraphLookSchema` | nalati-grasslands |
| `^world\/scene-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$` | `@wildshard/format/worldScenePages#WorldScenePageSchema` | driftwood-isle, pine-hollow |
| `^world\/(?:sources\/bakes\|bake-sources\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/sceneSources#SceneBakeSourceSchema` | far-reach, sunscar-dunes |
| `^world\/sources\/(?!bakes\.json$)[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$` | `@wildshard/format/sceneSources#SceneModelSourceSchema` | far-reach, sunscar-dunes |
| `^world\/(?:casts\|fabric\|welds\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/worldSceneWeld#WorldSceneWeldSchema` | nine-dragon-stack |
| `^world\/placement-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$` | `@wildshard/format/worldScenePlacement#WorldScenePlacementPageSchema` | driftwood-isle, nine-dragon-stack, pine-hollow |
| `^(?:scenes\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\|world\/scenes\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\|world\/portals\/scene)\.json$` | `@wildshard/format/clientChannels#WorldSceneSchema` | 5 of 27 (driftwood-isle, far-reach, nine-dragon-stack …) |
| `^world\/(?:fields\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\|cards\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\|portals\/sparks)\.json$` | `@wildshard/format/sceneBuffers#SceneBuffersSchema` | far-reach, nine-dragon-stack, sunscar-dunes |
| `^models\/world-scenes(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})?\.json$` | `@wildshard/format/worldSceneModels#WorldSceneModelsSchema` | driftwood-isle, nine-dragon-stack, pine-hollow |
| `^quests\/achievements\.json$` | `@wildshard/format/achievementCounters#AchievementCounterDataSchema` | driftwood-isle, pine-hollow |
| `^people\/catalogue(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})?\.json$` | `@wildshard/format/figures#FigureCatalogueSchema` | driftwood-isle, pine-hollow |
| `^quests\/page-composition\.json$` | `@wildshard/format/questPageComposition#QuestPageCompositionSchema` | driftwood-isle, pine-hollow |
| `^quests\/stall\.json$` | `@wildshard/format/namedJsonContracts#QuestTraderSchema` | driftwood-isle, pine-hollow |
| `^(?:actors\/species-looks\|look\/creature-books\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/speciesLooks#PackedCreatureLooksSchema` | nalati-grasslands |
| `^look\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,173}-draw\.json$` | `@wildshard/format/namedJsonContracts#PosedLibrarySchema` | driftwood-isle, pine-hollow |
| `^quests\/story\.json$` | `@wildshard/format/questStory#QuestStorySchema` | driftwood-isle, pine-hollow |
| `^quests\/chapter-director\.json$` | `@wildshard/format/chapterDirector#ChapterDirectorSchema` | driftwood-isle, pine-hollow |
| `^quests\/(?:trader\|mill-door\|lanterns)\.json$` | `@wildshard/format/questInteractions#QuestPageInteractionsSchema` | driftwood-isle, pine-hollow |
| `^quests\/services\.json$` | `@wildshard/format/questSteps#QuestServiceActionsSchema` | driftwood-isle, pine-hollow |
| `^directors\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$` | `@wildshard/format/directorDocument#DirectorDocumentSchema` | driftwood-isle, pine-hollow |
| `^quests\/panels\.json$` | `@wildshard/format/panelTemplate#QuestPanelCatalogueSchema` | nalati-grasslands, pine-hollow |
| `^world\/forest-weather\.json$` | `@wildshard/format/forestWeather#ForestWeatherSchema` | nalati-grasslands, pine-hollow |
| `^quests\/persistence\.json$` | `@wildshard/format/namedJsonContracts#AdventurePersistenceSchema` | nalati-grasslands, pine-hollow |
| `^world\/(?:weather-fx\|weather-effects\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/weatherEffects#WeatherEffectsSchema` | nalati-grasslands |
| `^world\/(?:rain\|rains\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/rainPresentation#RainPresentationSchema` | pine-hollow |
| `^world\/(?:weather-observations\|weather-observations\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/rangedPage#ForestWeatherObservationSchema` | pine-hollow |
| `^world\/(?:dressing-pages\/0\|scatter-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/sceneDressing#SceneScatterPageSchema` | nalati-grasslands |
| `^world\/dressing-pages\/1\.json$` | `@wildshard/format/sceneDressing#SceneScatterPageSchema` | nalati-grasslands |
| `^world\/(?:dressing-phone\|dressings\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/sceneDressing#SceneDressingSchema` | nalati-grasslands |
| `^world\/dressing-desktop\.json$` | `@wildshard/format/sceneDressing#SceneDressingSchema` | nalati-grasslands |
| `^world\/(?:crag-cave\|interior-shells\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/caveInterior#CaveFileSchema` | pine-hollow |
| `^world\/(?:cave-interior\|interiors\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/caveInterior#CaveInteriorSchema` | pine-hollow |
| `^world\/(?:forest-page\|biome-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/forestPage#ForestPageSchema` | pine-hollow |
| `^world\/(?:building-sites\|building-sites\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/forestPage#LivingPageSitesSchema` | pine-hollow |
| `^world\/(?:meadow\|population-fields\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/populationEnvironment#PopulationFieldSchema` | nalati-grasslands |
| `^world\/(?:water\|waters\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179})\.json$` | `@wildshard/format/waterWorld#WaterWorldSchema` | nalati-grasslands |
| `^weapons\/bow-page\.json$` | `@wildshard/format/weaponProfiles#HeldBowFileSchema` | nalati-grasslands |
| `^weapons\/rifle-page\.json$` | `@wildshard/format/weaponProfiles#HeldFirearmPageSchema` | nalati-grasslands |
| `^weapons\/sabre\.json$` | `@wildshard/format/heldWeaponDocuments#BladeDocumentSchema` | nalati-grasslands |
| `^weapons\/spear\.json$` | `@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema` | nalati-grasslands |
| `^held\/slots\.json$` | `@wildshard/format/heldWeaponDocuments#HeldSlotsDocumentSchema` | nalati-grasslands |
| `^weapons\/jian-row\.json$` | `@wildshard/format/heldJianDocument#HeldJianDocumentSchema` | nine-dragon-stack |
| `^items\/held\/bow\/[a-z0-9][a-z0-9_.-]{0,127}\.json$` | `@wildshard/format/weaponProfiles#HeldBowFileSchema` | — |
| `^items\/held\/firearm\/[a-z0-9][a-z0-9_.-]{0,127}\.json$` | `@wildshard/format/heldClassDocuments#HeldFirearmDocumentSchema` | — |
| `^items\/held\/launcher\/[a-z0-9][a-z0-9_.-]{0,127}\.json$` | `@wildshard/format/heldClassDocuments#HeldLauncherDocumentSchema` | — |
| `^items\/held\/blade\/[a-z0-9][a-z0-9_.-]{0,127}\.json$` | `@wildshard/format/heldWeaponDocuments#BladeDocumentSchema` | — |
| `^items\/held\/polearm\/[a-z0-9][a-z0-9_.-]{0,127}\.json$` | `@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema` | — |
| `^items\/held\/grapple\/[a-z0-9][a-z0-9_.-]{0,127}\.json$` | `@wildshard/format/heldGrappleDocument#HeldGrappleDocumentSchema` | — |
<!-- /generated:families -->

## 5. Scripts

A shard's only code is Wasm, compiled from AssemblyScript by the SDK and admitted by reading its bytes, never by
running them. Every module speaks ABI v2 ([SCRIPT-ABI.md](SCRIPT-ABI.md)): it imports only its memory, meters its own
fuel, and runs in one lane, `sim`, `project` or `view`. Scripts are declared in:

| Where | Lane | What runs it | Side |
|---|---|---|---|
| `sim/scripts` (`abi: '2.0'`, `side: "sim"`) | sim | engine's decision host | server |
| `sim/modules` | sim | a numeric host (script lane, item hook, director, brain, mover, client script) | where its host runs |
| `actors/spawn-scripts` | sim | engine's spawn script host | server |
| `actors/return-scripts` | project | engine's return program; `.page` rows run on the page | both |
| `sim/reads` | project | engine's sim reads, at the sim rate | server |
| `view/modules` | view | the page's view program (the `view.program` kind) | view |

A `view` row may command only `timer`, `cue` and `channel`. A `sim` row that only a page-only feature runs is refused
(Pine's live shard is the one grandfathered exception), and the server admits no `view` module. Admission refuses
function imports, `memory.grow`, tables, start sections, passive data, indirect calls, bulk operations and SIMD. Engine
enforces these call limits at run time (numbers and sources in SCRIPT-ABI.md's fuel and decision limits tables): a
decision call gets 400,000 fuel and a decision tick 2,000,000; at most 64 binding calls per decision tick; at most 16
events delivered and 32 commands per call, 128 commands per tick; at most 4 spawns and 8 timers per call; the third
failed call disables a binding, and the third strike a module.

WASM-HOST H13 deleted ABI 0 and 1 from the engine, and H18 the server's view modules. The format still parses a
`sim/scripts` row's `abi: "1.0"` and an ABI 0 module in `sim/sim`, `sim/hooks` or `sim/client-scripts`; the engine
refuses both (a `1.0` row runs only under an external v2 runner, which never calls its module).

## 6. Budgets

A shard declares its own ceilings in `shard.json` `admission`, and validation holds its measured costs to them:

- `budgets`: `library` (`resident`, `compressed`, optional `downloadAllowance`), `sim` (`resident`, `compressed`),
  `overlap`, and optional `client`. SHARDFILE.md gives the platform caps (library resident ≤25 MB, wire ≤8 MB; sim
  resident ≤25 MB, critical wire ≤2 MB).
- `serverBudget`: `tickMicros` ≤16,666, `memory` ≤25 MB, `entities` ≤10,000, `commandsPerTick` ≤1,024.
- `authorCaps`: `players` 1 to 32, in-cell `speed` 0 to 15 m/s.

The page's memory caps (`src/format/memoryGates.json`) are in report-only mode until SHARD-PLATFORM closes: memory
checks print their numbers and do not refuse.

## 7. Limits held as constants

<!-- generated:limits -->
| Limit | Value | Means | Constant |
| --- | --- | --- | --- |
| `sourceBytes` | 2000000 | bytes of canonical `shard.json` source; also all sections together | `SHARDFILE_ADMISSION_LIMITS` |
| `files` | 4096 | file rows | `SHARDFILE_ADMISSION_LIMITS` |
| `commons` | 1024 | commons references | `SHARDFILE_ADMISSION_LIMITS` |
| `stateFields` | 128 | state fields per scope | `SHARDFILE_ADMISSION_LIMITS` |
| `waterBodies` | 64 | water bodies | `SHARDFILE_ADMISSION_LIMITS` |
| `idCharacters` | 128 | characters in an id or name | `SHARDFILE_ADMISSION_LIMITS` |
| `textCharacters` | 4096 | characters of free text | `SHARDFILE_ADMISSION_LIMITS` |
| `wireBytes` | 256000000 | distinct declared download bytes, commons included | `SHARDFILE_ADMISSION_LIMITS` |
| `major` | 1 | script ABI v1 major version | `SCRIPT_LAYOUT` |
| `slotBytes` | 8 | bytes per slot (one f64) | `SCRIPT_LAYOUT` |
| `header` | 8 | header slots | `SCRIPT_LAYOUT` |
| `state` | 16 | declared state slots per script | `SCRIPT_LAYOUT` |
| `params` | 32 | declared parameters per script | `SCRIPT_LAYOUT` |
| `events` | 16 | events delivered per call | `SCRIPT_LAYOUT` |
| `eventWidth` | 6 | slots per event | `SCRIPT_LAYOUT` |
| `commands` | 32 | commands per call | `SCRIPT_LAYOUT` |
| `commandWidth` | 5 | slots per command | `SCRIPT_LAYOUT` |
| `fixedHz` | 60 | fixed simulation steps per second | `SCRIPT_LAYOUT` |
| `decisionDivisor` | 6 | steps per decision tick (60 / 6 = 10 Hz) | `SCRIPT_LAYOUT` |
| `maximumPages` | 4 | 64 KiB memory pages per v1 module | `SCRIPT_LAYOUT` |
| `version` | 0 | core script ABI version (v0) | `SCRIPT_ABI` |
| `assemblyscript` | 0.28.20 | pinned AssemblyScript compiler | `SCRIPT_ABI` |
| `binaryen` | 132.0.0 | pinned Binaryen | `SCRIPT_ABI` |
| `maxBytes` | 262144 | bytes per Wasm module | `SCRIPT_ABI` |
| `memoryPages` | 64 | 64 KiB memory pages per v0 module | `SCRIPT_ABI` |
| `maxFunctions` | 512 | functions and types per module | `SCRIPT_ABI` |
| `maxGlobals` | 128 | globals per module | `SCRIPT_ABI` |
| `maxLocals` | 1024 | locals per function | `SCRIPT_ABI` |
| `callDepth` | 64 | call depth | `SCRIPT_ABI` |
<!-- /generated:limits -->

## 8. What is refused

- A section name not in section 1, or a schema id other than `wildshard:<name>@1`; a section path other than
  `sections/<name>.json`; a duplicate section.
- A `client/plan` kind not in section 2, a kind or `world.assembly` stage with no side, or a feature field its schema
  doesn't list (every feature schema is strict).
- A native-assembly host not in section 3; a server file that is also a client file.
- A named JSON file outside section 4; any `custom/` name.
- Runtime TypeScript: `runtime.files` must be empty and `runtime.lines` 0, so no shard ships code engine imports.
- Anything that isn't plain bounded JSON: no module URLs, callbacks, fallbacks or simulation owners, in any section or
  plan.
- A Wasm module outside the admitted instruction set, or a script on the wrong side (section 5).
- A shard file over a limit in section 7 or a budget in section 6 (memory checks report only, for now).
- `sdk: "0.3"` without `cook.json` (author preparation: run `wildshard prepare`).
