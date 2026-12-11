# HA19 page side: boss panel parts, no wake row, place guides (lane dw-ha19)

Driftwood's chapter wake file (`quests/wake-boss.json`) is the last thing its page reads for the Captain's bar, its two
toasts, the combat score and the sting, and the server chapter still names it. The generic homes, built ahead on
`plan/w3-dw-ha19` for the next cut (uncut, on main 0.111.0):

- **`ui` boss panel parts** (ui.ts): `title` and `retry` may be empty (a card with no line, as the chapter's was);
  `captions: false` shows no phase captions; `lock: false` holds no weapons through the intro; `on: { summoned, won }`
  says the fight's two moments on the page, each a cue of `toast`, `sting` (the quest stings) and `combat` (0 to 1).
  A cue says something. The parts live in ui-widgets.ts (`PANEL_PARTS`, `CARD_LINE`) beside `BOSS_PARTS`.
- **`placeGuides`** in the quest table (quest-table.ts): the page's pointer toward the nearest place not yet found, with
  the old discovery `guide`'s thresholds and an optional height (`below`); discovery's `guide` turns optional.

None breaking (additions and widenings); engine main still typechecks (its `guide` read spreads an optional row).
**Held:** `quest.chapter` `wake` optional (nativeAssembly.ts, quest-server.ts, two lines and the lock) breaks engine
main's typecheck (`readAssemblyInput(product, row.wake)`), so the push gate refuses it until engine `plan/w3-dw-ha19`
(its loose wake read) lands; then it rides this branch.
