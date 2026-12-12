# HOST-AUDIT W4: the forest floor needs no scatter reader (lane w4-renderer)

Meta W4.md listed HA12 as blocked on the page renderer's drawing half, G28 scatter first. Reading Pine's floor
changed that: `world/floor.json` is an authored bake (splat, canopy, trail and pond tests in Pine's own
generator), so a seeded `world/pages` scatter row can never carry it. Its generic home already exists:
`world/scenes` placements of owned scene models, drawn instanced (Pine's stumps and logs go that way).
What stood in the way was two small things, both here:

- `world/forest-page` `ground` is optional. Without it the page draws no floor cover of its own, and its
  lanterns name the appearance book their glow texture is in (`lanterns.appearance`); a check refuses a page
  with neither. Breaks entry: noFileChange, the check only admits more.
- `world/scenes` surfaces take `lookProperties` (alpha cut, roughness, metalness, depth offset), set on the
  look's own mapped material, as a cover appearance's kinds set them. Without the alpha cut the ferns draw
  as quads.

Proven with Pine's `floor` switch (scratch clone): tick-equal on every leg of w3-ports.sh. The seeded G28
reader still has no user, so it isn't built (HD5).

## Graph inputs, celled culls and mover owners (lane w4-renderer-2)

Moving the floor into scene rows left three things still: a back-light tint and a fade centre that a page field wrote as
params, and the field's 32 m cull cells. Two graph inputs take the params' place, `keyLightColour` (the sky rig's key
colour before intensity, any place, so an ambient stage can read it) and `viewerPosition` (the player); a scene
placement's `cull` takes `cells: { size, pad }`, mirrored in the placement page text path.

For HA13, a `world/movers` row may name its drawn owner (`view`: a scene object with its order, visibility and mooring
look, or a scene chain), which is all Driftwood's `world.movers` plan row carried. A chain's owner is a chain, and only
a chain's.
