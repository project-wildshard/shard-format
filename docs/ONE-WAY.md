# One way: M1 inventory and ceilings

> Written by: Codex
> State: the ratchet reads today's mains and every engine pin, 2026-11-24
> (FORMAT-PRUNE FP42; the frozen M1 snapshot let a rise on main pass).
> HOST-AUDIT HA1 (Claude, 2026-12-08) dropped the J367 (7) exclusions and
> added the one-user section, file-family and zone-noun counters.

There is one shard format. `src/tools/one-way-baseline.json` records the
ceilings and the corpus JSON digests. A drop is allowed; a rise or a new
counter needs a fix, never a raised ceiling.

## Sources and identity

- Engine and SDK: each sibling's fetched `origin/main` (its checked-out head
  when there is none); CI checks out both mains. M1 recorded engine
  `df1554054fa5` (v0.1.23) and SDK `537b9f15f7c2`.
- Format: the current checkout's sources, docs, root Markdown and workspace
  package sources/docs; corpus JSON is inventoried separately.
- Git inputs come from immutable objects, excluding loose edits. Every blob
  is checked against its Git object hash before decoding.
- Product tarballs are every pin in that engine revision's catalogue (no
  slug list in code); the kinds the literal counter knows come from them.
  Each must match its SHA-256 and exact byte length. Cached pins are read
  without writing a cache; public mirrors provide a fallback.
- Corpus identities hash each shard's path-sorted JSON path/text list.
  Binary assets and validation reports are excluded from this text digest;
  product archive hashes separately cover the complete products.

## Counts and removal rows

Ceilings as of 2026-11-24 (the five HOST-AUDIT counters 2026-12-08), M1's
in brackets. Removal rows are meta's FORMAT-PRUNE rows, and HOST-AUDIT's
for its five counters.

| Counter | Ceiling | Removal row |
|---|---:|---|
| engine.kind-literals | 10 (24) | FP42; the rest are kit species and non-creature names |
| engine.kit-registrations | 0 (2) | done |
| engine.look-fallbacks | 0 (1) | done |
| engine.temperament-guesses | 0 (1) | done |
| engine.grid-pointer-references | 1 (21) | FP44 |
| sdk.grid-pointer-references | 0 (0) | done |
| format.grid-pointer-references | 5 (5) | FP44 |
| engine.access-gate-references | 0 (80) | done |
| engine.dangerous-gates | 0 (4) | done |
| sdk.engine-kit-imports | 0 (4) | done |
| sdk.old-kind-source-rows | 0 (6) | done (FP45) |
| engine.kind-keyed-tables | 0 (2) | done |
| format.kind-keyed-tables | 0 (1) | done |
| engine.retired-vocabulary | 0 (908) | done (FP46) |
| format.retired-vocabulary | 0 (198) | done (FP46) |
| sdk.retired-vocabulary | 0 (84) | done (FP46) |
| products.rows-without-look | 0 (0) | done |
| products.repeated-manifest-fields | 7 (12) | FP47 |
| products.single-shard-server-hosts | 15 (41) | HOST-AUDIT, below |
| products.single-shard-page-features | 27 (30) | HOST-AUDIT, below |
| products.single-shard-sections | 16 (new) | HOST-AUDIT, below |
| products.single-shard-file-families | 67 (new) | HOST-AUDIT, below |
| format.zone-noun-names | 7 (new) | HOST-AUDIT, below |
| corpus.rows-without-look | 0 (0) | done |
| corpus.repeated-manifest-fields | 9 (11) | FP47 |

## Scope and exclusions

Mechanism counters include runtime src and workspace package src. Tests,
specs and directories named test, __tests__ or e2e are excluded from these
counters. Vocabulary counters include source tests, docs and root Markdown,
except a format migration step, the deprecations and their tests, which
name the old shape they rewrite;
camelCase boundaries are split before matching. Corpus payloads do not count
as authored wording. Dependencies, build output, binaries, caches, journals
and Git metadata are excluded.

The SDK old-row counter reads authored rows.json and species.json inputs.
It counts an old-label species with variants while its body or temperament
is absent. A complete explicit row may keep its kind label; a preset name
is not an old-row expansion. The engine literal counter counts quoted labels
drawn from every pinned native, page and open species row.

Looks come from both actors/species and look/materials rows. Server hosts
come from addressed native-assembly documents; page features come from
client/plan. Repeated manifest fields count unique field names, rather than
all appearances across shards.

No page kind, server host, section or file family is excluded: HOST-AUDIT
HA1 dropped J367 (7)'s `world.*`, `view.*` and `page.life` exclusions
(SILLY-LIST S54), which hid a third of the one-user kinds, so the page
ceiling rose once, from 23 to 28, at the change of definition. It rose
again, to 29, on a recount, not a new use (2026-12-09): a page kind the
engine stands from a product's files with no plan row is invisible here,
and the grassland zone's `population.wildlife` was one (the engine's
fallback for a product shipping `actors/wildlife.json`, `actors/sheep.json`
and `actors/sheep.bin`). Its upload 14 names the row, so it counts. Distinct
users are catalogue shard names; repeating a host within one shard never
supplies another user. Corpus copies do not become
extra runtime users: their row, section and manifest counts are separate.

## HOST-AUDIT: the five one-user counters

Meta's HOST-AUDIT plan (`docs/plans-jake/0review-2026-10-22-opus-host-audit-PLAN.md`)
keeps one count, five counters that only fall. Each landed row lowers
its ceilings by the names it removes; HA24 closes at 0, or at names Jake
kept as a KEEP row in its SILLY-LIST. `one-way.test.ts` prints all five
on every run (`host-audit <counter>: <count> (ceiling <n>)`).

| Counter | Ceiling | What counts |
|---|---:|---|
| products.single-shard-server-hosts | 15 | a server host one shard names |
| products.single-shard-page-features | 27 | a `client/plan` kind |
| products.single-shard-sections | 16 | a `sections/<name>.json` |
| products.single-shard-file-families | 67 | a registered family |
| format.zone-noun-names | 7 | a format name with a zone noun |

On engine `bc7d86bdc` (the Wave 3 pin: forest r26 and island r20
pinned) the page count is 27 (`page.life` and `world.ambient-life`
left with HA16) and the family count 67 (`actors/shelter` left with
HA15), so the ceilings dropped to them (HA24, 2026-12-11).
On engine `76f56fd73` (2026-12-15) the four read 13 hosts, 24 page
kinds, 15 sections and 61 families; the ceilings stay until the
trains in flight settle the pins.

`node src/tools/ha24-report.ts [<engine checkout>] [--fresh <dir>]` is
HA24's done-when, measured: every one-user name left with the row that
removes it (`ha24-rows.ts`), the KEEP candidates apart, the template
(the starter shard `wildshard new` copies) using no name of its own,
and with `--fresh` a built shard folder adding no name the pins lack.
It exits 0 only when all hold.

- **Users** are the engine pins (`test/pins/shardfiles.json`, 27 shards
  at engine `9712e7a90`), read from each pinned shard file: its
  `sections/*.json` members, its `client/plan` kinds, its server hosts,
  and its named JSON files (`shard.json` `files` and `admission.server`),
  each matched to a family by name and defining schema as validation
  admits it (`platformFileFamily`).
- **Zone nouns** are the words of each pinned shard's slug and display
  name (`shard.json` `identity`), plus `kurgan` and `titan` from
  engine's `lint/engine-words.json` seed. A word that also names a
  generic thing (`far`, `sky`, `stack`, `open`, `plot`, `night` ...)
  counts only beside another word of its zone (`open plot`). The
  names searched are each `src/format/<module>.ts` (its
  package export), each name it exports and each `pattern:` of a
  named-file family. Words such as forest, cabin and meadow are not a
  slug or a name, so they are not counted here.

### What removes them

Rows are HOST-AUDIT's; S numbers are its SILLY-LIST. A name a second
shard starts to use also leaves the count.

- **HA6** (S11): section `look/keyed-sky`.
- **HA7** (S17, S18): kind `look.painterly`; sections `look/toon`,
  `look/colour-functions`; family `look/post`.
- **HA9** (S10, S64): families `world/weather-fx`, `world/rain`,
  `world/weather-observations`.
- **HA10** (S40): family `world/water`.
- **HA11** (S14, S15, S16): sections `models/island-library`,
  `collections/displays`; families `models/fixed-geometry`,
  `people/cards`, `models/cover-phone`, `models/cover-desktop`,
  `models/gear-book`, `models/shape-book`, `models/cloud-specimen`,
  `look/cover-appearance`, `geometry/fixed-kits`; zone nouns: module
  `islandLibrary` and its three `ResolvedIslandLibrary*` exports.
- **HA12** (S3, S37; S36 and S64 have no row yet, the forest's G1 rebuild
  takes them): kind `world.forest-page` (deleted: `world.scene-page`); section `world/physics`;
  families `world/forest-page`, `world/floor`, `world/building-sites`,
  `world/crag-cave`, `world/cave-interior`, `data/physics.generated`.
- **HA13** (S12, S13, S14, S35, S39): kinds `world.dressing` (deleted: `world/scenes` `dressing`),
  `world.baked`, `world.meadow` (deleted: `world.grass-field`), `world.bind-sets`, `world.movers`;
  families `world/dressing-pages/0`, `world/dressing-pages/1`,
  `world/dressing-phone`, `world/dressing-desktop`,
  `world/island/plan-*`, `world/building-life`,
  `world/cover-composition`, `world/meadow`; zone noun: the
  `world/island/plan-*` pattern.
- **HA14** (S6, S28, S29, S31, S32): kind `held.ranged-page`;
  sections `held/equipment`, `held/gear`, `held/loadout`,
  `held/melee`; families `weapons/bow-page`, `weapons/rifle-page`,
  `weapons/sabre`, `weapons/spear`, `held/slots`, `weapons/jian-row`,
  `models/held-cards`, `client/ranged-page`.
- **HA15** (S8, S26, S27): kind `population.wildlife`; families
  `actors/elites` (deleted, HA15: a fight's
  rows ride its encounter's `elite` piece),
  `actors/shelter`, `actors/sheep`, `actors/wildlife`,
  `sim/population-metadata`, `look/creature-looks`
  (`sim/enemy-placement` deleted at island r22; `actors/roster`,
  `poses/monkey` and `sim/returns` deleted after the `creatures`
  uploads of the forest and the island, lane ha15).
- **HA16** (S19, S20, S38): kinds `page.life`, `quest.views`,
  `world.ambient-life`.
- **HA17** (S1, S63): every host deleted (`riding.roster`: the boot
  rows' `roster`; `riding.trample` and `riding.environment`: the plan's
  `environment` brain; `riding.groups`: the plan's `groups` runner;
  `riding.hunt`: the plan's `hunt`; `riding.elites` and
  `riding.elites-ready`: the plan's `elites`), and section
  `server/riding` with its last host
  (kinds `riding.session`, `taming.entry` and families
  `riding/session`, `riding/mounted-figure`, `sim/taming-poses`
  deleted: the species `mount` session carries them).
- **HA18** (S2, S5, S7, S42, S43): hosts `boss.arena`,
  `boss.open-arena`, `boss.ground`; kinds `arena-room.entry`,
  `timed.encounters`, `elite.construct`, `elite.entry`; families
  `combat/room-entry`, `combat/titan-fight`, `combat/titan-geometry`,
  `combat/timed-encounters`, `combat/roaming`, `quests/wake-boss`
  (S22 names it too); zone nouns: the two `combat/titan-*` patterns.
  Not in SILLY-LIST, HA4 gives them a verdict: host `encounter.patrol`
  and section `server/patrol` (the grassland).
- **HA19** (S21–S24, S44): hosts `quest.chapter`, `quest.kill-steps`;
  kinds `quest.spawns`, `quest.chapter-view`,
  `quest.continuation`, `quest.reference`, `quest.world`, `bag.finds`;
  families `quests/runtime`, `quests/forest-story`,
  `quests/native-spots`, `quests/contracts`, `quests/discovery`,
  `quests/hints`, `quests/interaction-source`, `quests/carried`,
  `quests/chapters`, `quests/content`, `quests/finds`.
- **HA20** (S33): kind `stealth.entry` (deleted, lane ha20: `play.entry`); section `player/stealth` (deleted, lane ha20-2: `actors/senses`).
- **HA21** or **HA29** (S45): kind `state.adventure` (deleted, lane ha21: `state.records`).
- **HA30** (S30): kind `held.cosmetics`.
- **KEEP candidates**, generic in shape with one user today (SILLY-LIST
  "Checked and found generic"): kinds `portal.ride` (S47) and
  `fx.trail`; sections `sim/bodies`, `sim/reads`, `world/vehicles`. A
  second user lowers the count; HA24 asks Jake for the rest.
- **No SILLY-LIST row yet** (HA4 gives each a verdict): families
  `audio/scene` (the grassland) and `world/(casts|fabric)` (the stack).

**0.120.0 (lane deletes-final)** takes every built delete at once:
HA7's four, HA9's and HA10's families, HA11's sections and book
families (`models/fixed-geometry`, `people/cards`, `geometry/fixed-kits`
keep only their folders), HA12's four families and `world.forest-page`,
HA13's kinds and the island's fixed names, HA14's held names, HA15's
families and `population.wildlife`, every HA17 host with
`server/riding`, HA18's `timed.encounters`, `elite.construct` and
`elite.entry`, HA19's `quest.spawns`, `quest.composition`,
`server/quest` and the chapter view's files, HA20's two, HA21's
`state.adventure`, `audio/scene`, `debug.expose` and
`world/(casts|fabric)` (folder `world/welds`). Lane deletes-22 adds
HA19's six one-zone quest files (the forest's `quests/contracts`,
`native-spots`, `runtime`; the island's `quests/discovery`, `hints`,
`interaction-source`) and the `quest.chapter` and `quest.kill-steps`
hosts (the quest table's `servers` row stands both in the engine).
Lane dw-quest-rows adds the island's page kinds (`quest.continuation`,
`quest.world`, `quest.reference`): a page row's `entry` stands them
(`continuation`, `world`, `referenceOwner`), and the island's
`entries` build writes none. Lane enc-home adds HA18's last fight
names: hosts `boss.arena`, `boss.open-arena`, `boss.ground` and
`encounter.patrol`, sections `server/boss` and `server/patrol`, kind
`arena-room.entry` and the exact files `combat/room-entry`,
`titan-fight`, `titan-geometry`, `timed-encounters` and `roaming`. A
fight's `combat/encounters` row holds its host as its `stand` (and a
room fight's entry as its `page`), and its files sit under the
`combat/rooms`, `fights`, `fight-geometry`, `schedules` and `roaming`
folders; the grassland's and forest's `encounters` builds write them so.

HA2's dead names (S49–S51) have no user, so no counter here holds them
and no ceiling moves as they go. The format has deleted the `world/field`
section and the `actors/projection` and `actors/creature-install`
families, then (once engine main no longer installed them) the page
kinds `boss.held`, `boss.spawned` and `held.claims.enter` and the
`waterField` module. The four retired `population.*` hosts wait: engine
main's `prepareAssemblyFeature` guard (`RETIRED_HOSTS`) still names
them and narrows to nothing without them, so they go in the commit
after engine drops that guard. `combat.targets` and
`population.wildlife` stay: no shard writes them, but engine stands both
rows itself (`withDeclaredWildlife`, OF38c's listless targets), so they
leave with HA3 and HA15.

## Relation to the November 15 audit

The audit surveyed older commits and local output. Both inventories find
two registrations, one look fallback, twelve repeated manifest names and
41 single-shard server hosts. The page count is 30 after the stated J367
exclusions. Exact vocabulary ceilings are 908 / 198 / 84, replacing the
audit's approximate 840 / 190 / 85. Every pinned open species now has a look,
including the Template boar; its historical omission cannot raise a ceiling.

## Updating the inventory

Lower a ceiling after its removal row lands; never increase it to pass.
Update corpus JSON identities alongside the corpus source change.
The normal Node test discovery includes one-way.test.ts. CI checks out the
engine and SDK mains into lane scratch before the check, so a rise on either
main turns this repo's CI red: fix it on that main. Local worktrees find
sibling checkouts through Git's common directory and read their fetched main.
WS_ONE_WAY_ENGINE_ROOT and WS_ONE_WAY_SDK_ROOT override their locations;
WS_ONE_WAY_ENGINE_REVISION and WS_ONE_WAY_SDK_REVISION select branch proofs.
The comparison rejects any rise or unrecorded corpus identity. The fault
drills use committed temporary Git snapshots, and each planted change fails
only its own counter; one plants a kind literal on a fixture's newest main.
