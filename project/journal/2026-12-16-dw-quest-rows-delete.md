# D30: Driftwood's three page kinds go

Lane dw-quest-rows. deletes-22 left `quest.continuation`, `quest.world`
and `quest.reference` registered because Driftwood's on build still
wrote them. Now a page row's `entry` stands all three (b9f4071e, the
cherry-pick of main-side c1e1d7be), and Driftwood's `entries` build
writes none, so they leave the client plan here as `quest.composition`
did in D20.

Same shape as D20: the kinds go from `ClientFeatureSchema` and both
written types; their feature sides and runtime-hosts rows stay, since
the engine derives rows of those kinds (engine patch 21). The four old
noFileChange entries for the 0.118 `table` change now name the removal
under `quests.zone-kinds`, and two `quest_reference` paths are added.
Gate: 133 of 133 named. `pageFile` and `pageRow` had no other reader.

Also fixed: the runtime-contract test still counted 32 native hosts
after D29 removed two.
