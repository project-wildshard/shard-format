# ha11-pine: a folder family for the cover appearance book

Lane ha11-pine. Pine's `look/cover-appearance.json` (the undergrowth,
lantern, end-grain and glow textures and the cover kinds' materials) is
never read by its exact name: every reader takes the name a row gives,
a surface's `map.appearance` and the biome page's `ground.appearance`
and `lanterns.appearance`, through the engine's `folderCoverAppearance`.
So, as ha12-2 found for the page files, a folder family is the whole way
out: `look/appearances/<id>`, with the old name's contract.

`look/cover-appearances` would have been the obvious folder, but HA22's
zone-noun rule reads `\bcove` in "cover", so the folder drops the word.
No engine change; the exact name goes once no served head carries it.
