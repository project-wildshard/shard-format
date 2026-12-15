# HA19 runtime parts in the quest table (lane ha19-2)

Pine's `quests/runtime.json` was one 47 KB document holding seven
different things. The engine reads only five of them: the step rules,
the death rows, the readings, the lead (server walk and page look) and
the interactables table. `policy`, `events`, `pageDeaths` and `content`
are admitted but read by nothing, so they need no home and go with the
file.

The five get quest table rows (`stepRules`, `deaths`, `readings`,
`leads`, `interactions`), one each, in the engine's own words. The
schemas moved to `quest-runtime-parts.ts` so the table can name them
without a cycle (the runtime document reads `quests.ts`, which reads the
table). An interactable's kind and look are plain words: the kit the
engine reads them with owns `lever` and `sluice`, never the table, and a
test holds that.

The server composition row gains `steps`, `deaths`, `readings` and
`lead` reads (it had `table`), and a page kit can say `table` instead of
naming the runtime file. All additive, for 0.117.

The runtime document re-exports the table rows, because the package
exports named modules only and the engine reads them through it.

The server quest section holds its own copy of the composition row
(`quest-server.ts`); it learns the four runtime reads too.
