# ha12-2: folder families for the biome page, building sites and the cave

Lane ha12-2. Four of HA12's Pine names are files a row already names:
the plan row's `file` (the forest page), the page's `buildings.sites`,
the page's `cave.file` (the cave interior) and the cave interior's `file`
(the cave's shell). So, as gaps-2 found for the weather files, the HA22
folder move is enough for the names: `world/biome-pages/<id>`,
`world/building-sites/<id>`, `world/interior-shells/<id>` and
`world/interiors/<id>`, each with the old exact name's contract. "cave"
is a zone noun under HA22's rule, hence `interiors` and
`interior-shells`; `biome-pages` is the deprecation's own word.

The page words stay deprecated: `pages.biome-page` and
`pages.cave-interior` now also find a file in the new folders, so moving
a file does not hide it from its D step. The kind `world.forest-page`
itself is not a file and stays until the scene-page port.
