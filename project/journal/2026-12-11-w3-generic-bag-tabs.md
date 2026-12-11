# ha28-hud-rows, revision 2: every bag tab

Lane w3-generic (HOST-AUDIT Wave 3), 2026-12-11.

Nine Dragon's 0.0.17 lost its PACK tab. Its manifest says `bag.tabs:
['map', 'gear']`, and the repair turned that into two `tab` rows. But
the fixed bag never filtered by `bag.tabs` on a live page: a grid page
boots the shell manifest (`gridPageShell`), which carries no `bag`, so
the engine's `BagMenu` got `tabs: undefined` and drew every tab its data
filled (the pack with slots, the feats with progress rows, the finds
with a view). Declared rows replace that with "only the panels a row
opens", so two rows hid the pack. Small-looks fixed Nine by hand with a
`tab.pack` row (0.0.18).

So the repair now writes all five of the fixed bag's tabs (map 0, gear
10, finds 20, pack 30, feats 40) whenever `bag.tabs` is there, whatever
it names, and no longer drops the pack for `slots: 0` (Nine says 0 and
drew a pack: the engine reads its slots from the catalogue, and gates
the tab itself). The engine still hides a tab with nothing in it, so a
row each is the same bar. `revision: 2` moves the chain id, so a copy
revision 1 repaired is queued again and gains the missing rows.

Products, full chain: Nine r16 (`map gear`, no rows) gets all five;
Nine 0.0.18's build (map, gear, pack rows) gains finds and feats;
Nalati r14 (`map gear finds feats`) gets all five; Pine r25 all five;
Driftwood r16 has no `bag.tabs` and Driftwood r20 already has the five
rows, so nothing runs on either.
