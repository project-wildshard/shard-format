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
