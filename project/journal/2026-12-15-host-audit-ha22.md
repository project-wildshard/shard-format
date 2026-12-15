# HOST-AUDIT HA22: registeredJson's fixed names, first cut

Lane ha22, off v0.116.0. HA22 is done when `registeredJson.ts` lists no
exact file name and no pattern carries a zone noun.

## Census first

The ha-format7 count (Nal 37, Pine 27, DW 25, Nine 9) came from the engine
pins' tars. This one reads every head the API serves (30 on 2026-12-15:
catalogue live, preview, staging, each channel's raw and migrated hash and
the three channel catalogues), by the logical names in each `shard.json`'s
`files`. 114 fixed names: 104 still carried (Nal 37, Pine 33, DW 33,
Nine 11, Far 3, Dunes 2, with overlaps), 10 carried by no head. The
pattern prefixes `world/foliage/` and `world/piers/` match no file on any
head. The table, per name and per pending upload, is in meta
`support/host-audit/W4-ha22.md`.

## What goes

- **Ten names no head carries**, with their platform families:
  `actors/page-life`, `actors/shelter`, `data/physics.generated`,
  `look/creature-looks` (the family keeps `actors/species-looks`),
  `quests/finds`, `quests/forest-story`, `quests/native-story`,
  `quests/steps`, `sim/keeper` and `look/fish-draw` (that one stays
  admitted by the draw pattern below). Their schemas stay: other readers and
  json-schema's named table use them.
- **The two zone-noun prefixes**, `world/foliage/` and `world/piers/`.
- **Twenty names a generic family already covers**, same contract
  source, so no head reads differently: the fourteen `scenes/<id>` names,
  `directors/main`, the three `world/cards/<id>` names (now
  `world/(fields|cards)/<id>`, the field contract) and the two left
  `look/<id>-draw` names (a new `look/<id>-draw.json` pattern, as the
  platform family already had).

`registered-json-fixed-names.test.ts` holds the 84 names a served head
still carries as a list that only shrinks, a zone-noun check on every
pattern and prefix, and the freed names' contracts.

## Left

The 84 wait for uploads (W4-ha22 says which). `bag.finds` has no file
family now: its engine reader (`clientFinds.ts`) and the format kind are
dead. Delete them with HA19's `quests.zone-kinds` work.
