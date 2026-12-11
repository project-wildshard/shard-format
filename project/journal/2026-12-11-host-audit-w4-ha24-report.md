# HA24, measured: what is left of the one-user names

Lane w4-ha24 (HOST-AUDIT Wave 4), 2026-12-11.

HA24's done-when has three legs. Two of them are counts, and until now
the only way to read them was `one-way.test.ts`'s five numbers, which
give how many but not which, nor who still holds each. So
`src/tools/ha24-report.ts` reads the engine pins the way
`contract-users.ts` does and lists every one-user section, plan kind,
server host and file family with the shard that uses it and the
HOST-AUDIT row that removes it (`ha24-rows.ts`, transcribed from
ONE-WAY's "What removes them"). KEEP candidates are listed apart: they
close HA24 only when Jake keeps them or a second shard uses them.
`world/tags` joined them: Pine is its only user, and it is G12 itself.

The third leg, "a fresh `wildshard new` shard uses G1 to G12 with no new
section", is two checks: the template's pinned product (`mossgate`
r32) uses no name no other pinned shard uses, and `--fresh <dir>` reads
a built shard folder and lists any name no pin uses. Both pass today:
`wildshard new` on @wildshard/cli 0.10.9 built 36 sections, no
`client/plan`, and added nothing.

On engine `bc7d86bdc` (Wave 3's pin) the report finds 119 names left
plus 6 KEEP candidates. HA19 holds 20, HA18 15, HA17 14, HA13 13, HA14
12, HA11 11, HA15 10, HA12 8. Two counts had fallen without their
ceilings following: the page kinds are 27 (`page.life` and
`world.ambient-life` went with Pine r26 and Driftwood r20) and the
families 67 (`actors/shelter`), so the baseline drops to them.
