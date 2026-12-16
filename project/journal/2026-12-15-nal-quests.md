# nal-quests: Nalati's chapter view on the quest table

Lane nal-quests (HOST-AUDIT HA19). Nalati's last four quest names are
the chapter view: the `quest.chapter-view` plan row and the three files
it reads, `quests/content.json` (the view), `quests/chapters.json` (its
chapters' presentation) and `quests/carried.json` (the kokpar goat).

The quest table gains one member per file, each in the file's own
schema, as dw-quests did for Driftwood's page: `chapterViews`,
`chapterStories`, `carriedProps`. The view row's `entry` names the
owners the plan row named (arena, fight, taming), so the row installs by
itself. The view's `story` and `carried` name the other two rows.

Nalati has no `server/quest` section and no composition, so no `frame`
and no `secret`: its server is the chapters host, which reads the view
row where it read the content file. Nothing here needs a `servers` row.

The engine stands a view row's entry as a `quest.chapter-view` row that
names the table row, as it stands a page's composition. So the plan
kind now names its two files or its `table` row, once, as
`quest.continuation` and `quest.world` do. At the quest-kinds delete the
kind goes with the others and the derived row becomes the engine's own
type, beside gaps' `DerivedPageRow`.

## The delete (plan/nal-quests-delete, not applied)

`quest.chapter-view` names only its table row (`table`, required), and
`quests/content`, `chapters` and `carried` leave the registered JSON.
The page-word list (`quests.zone-files`) still names them as retired
files. Apply after Nalati ships with `quests` on and the engine's delete.
