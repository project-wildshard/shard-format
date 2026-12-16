# ha13: the generic grass-field row

`world.meadow` and `world/meadow.json` are Nalati's one-zone names. As
with ha12-3's scene page, the way out is a successor row that names the
same document, before any inner rework (the celled culler stays a later
step). `world.grass-field` takes the meadow's `file`; the field itself
moves to `world/population-fields/<id>` with the old exact name's
contract (`PopulationFieldSchema`). Both are view-side, as the meadow is.

The variant goes last in `ClientFeatureSchema` (index 57, after the
scene page), so other lanes' lock rows keep their indexes. `clientPlan.ts`
sits at the 300-line cap, so the row shares the scene page's line and
comment. The one-way audit test's meadow fixture now names the widened
family pattern. Additive, for 0.118; the deletes wait on Nalati serving
the new row (switch `scenes`).
