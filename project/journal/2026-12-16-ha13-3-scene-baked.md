# HA13 (lane ha13-3): baked tiles live in world/scenes

`world.baked` was a one-zone kind (Driftwood) whose rows are the baked
tile sets a scene draws. They move as rows into the generic
`world/scenes` section, `bakedTiles` (same schema, same bounds), and the
engine stands the baked feature from the section, as it stands the
dressing from `dressing`. No successor kind. The tier selection tiers a
scene's baked rows as it tiers the plan's, so a phone still downloads
only its tier's tiles, lightmaps, wear and plans. For 0.118.
