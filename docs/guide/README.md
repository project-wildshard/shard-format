# Primitives guide

> Written by: Claude
> **State:** living, 2026-12-09 (meta HOST-AUDIT HA23: one page per
> primitive with its rows, an SDK example, a JSON example and a live
> user).

A shard is built from generic primitives, each one section (or a few
fields) any shard switches on with rows. The G numbers are the
HOST-AUDIT plan's (meta
`docs/plans-jake/0review-2026-10-22-opus-host-audit-PLAN.md`, *The
generic features*). Each page says what the primitive is for, its
rows and refusals, a sharddev SDK example (`world.*` or `extend`, from
sharddev `packages/sdk/GUIDE.md`), a JSON example, and which shard
uses it today. [SHARDFILE.md](../SHARDFILE.md) holds every field.

Every JSON example parses with its section's Valibot schema. Checks
that read across sections (a camp's species is declared, a tag is
declared in `world/tags`) run at admission on a whole shard, not on
one example.

## In the format

| G   | Primitive                                 | Section              |
|-----|-------------------------------------------|----------------------|
| G1  | [Scene pages](pages.md)                   | `world/pages`        |
| G2  | [Day clock and sky](days.md)              | `world/days`         |
| G3  | [Weather](weather.md)                     | `world/weather`      |
| G4  | [Water](water.md)                         | `world/water`        |
| G5  | [Look style](look-style.md)               | `look/look`          |
| G6  | [Model library](models.md)                | `models/library`     |
| G7  | [Item templates](items.md)                | `combat/items`       |
| G8  | [Creatures, camps](creatures.md)          | `actors/creatures`   |
| G9  | [Mounts](mount.md)                        | `actors/species`     |
| G10 | [Boss, arena, tells](boss-fights.md)      | `combat/encounters`  |
| G11 | [Quest table](quests.md)                  | `quests/quests`      |
| G12 | [Tags on placed things](tags.md)          | `world/tags`         |
| G13 | [Views in shard WASM](views.md)           | `view/modules`       |
| G14 | [Senses and stealth](senses.md)           | `actors/senses`      |
| G16 | [Movers, rides, vehicles](movers.md)      | `world/vehicles`     |
| G19 | [Levels and XP](levels.md)                | `player/levels`      |
| G21 | [Respawn, checkpoints](waypoints.md)      | `world/waypoints`    |
| G25 | [HUD widgets](widgets.md)                 | `ui/ui` `widgets`    |
| G26 | [Placement and saves](waypoints.md)       | `world/waypoints`    |

G16 also covers `world/movers` and `portal.ride`, on the same page.

## In part, or designed and admitted

The format admits these fields; the engine does not read them all
yet.

| G   | Primitive                            | Where                       |
|-----|--------------------------------------|-----------------------------|
| G15 | [Movement modes](creatures.md)       | camp `moves` (creatures)    |
| G17 | [Courses and records](quests.md)     | `quests.races` only         |
| G27 | [Image chain, screen](look-style.md) | `look.style.chain`          |
| G28 | [Scatter](pages.md)                  | `world/pages` `scatter`     |
| G30 | [Light bakes, fields](look-style.md) | `look.fields`, `lampMaps`   |
| G31 | [Combat rules](items.md)             | strike and species `rules`  |

## Not in the format yet

- **G15, the player's half**: movement modes a player switches into
  (glide, board, swim) wait for S59's rename; only the creature
  modes and the touch `verbs` per mode (G25) exist.
- **G17 records and medals**: a race files its time as a fact; a
  record table and medal tiers wait for a shard that needs them.
- **G29 effects and particles**: designed only; no silly code waits
  on it, so it comes with phase 3's port plans.
- G18 (interactables, puzzles), G20 (NPCs, schedules), G22 (camera,
  cutscenes), G23 (status effects past timed effects) and G24 (audio
  states) are left to phase 3's port plans.
