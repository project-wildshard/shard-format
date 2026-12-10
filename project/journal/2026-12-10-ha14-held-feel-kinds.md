# HA14: the field-less ranged feel kind deprecated (lane w2-nalati)

HOST-AUDIT Wave 2, for the wave's one format cut (0.110). A zone's port met `held.cosmetics` and `held.ranged-feel`:
`client/plan` kinds with no fields, whose data is already rows (`held/finishes` `cosmetics`, a weapon row's
`equipment.rangedFeel`). Engine `plan/w2-nalati` now installs each from its rows when a plan does not name it.

Here: deprecation `held.ranged-feel` beside `held.ranged-page` (`format-migration-items.ts`), counted when a client or
server plan names that kind (the cosmetics kind already is HA30's `progress.cosmetics-kind`, so it is
not counted twice: Codex r1); SHARDFILE.md's HA14 paragraph says why there is no migration: a chain step that drops the kind would
strand an engine that still needs it (the "fills, never moves" rule). Additive: no schema, no field, the lock's
deprecation list grows by one. The D steps delete both kinds once no kept file names them.

Users in the pinned products: one zone names both, one names the feel; both carry the rows.
