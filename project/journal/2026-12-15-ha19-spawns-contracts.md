# HA19 quest spawns and contracts in the quest table (lane ha19, 0.117)

Pine's quest composition still reads two zone files: the runtime document's
`spawns` (the page side of the night script: its cue sounds and the toast its
last flag shows) and `quests/contracts.json` (the lodge board). Both get a home
in `quests/quests`, so the files can go once Pine switches.

- `spawns`: rows with an id, the quest, the script and channel, the tier
  limits, the sound per numbered cue and what a raised flag shows once. The
  puff look (colour, count, burst) is dropped, as the coordinator decided:
  it had no home. A cue with no sound stays a page moment, which Pine's own
  view module already draws as the puff, so nothing visible is lost. A
  `quest.spawns` client row names its row with `spawn` in place of
  `source`.
- `contracts`: the contract board as `contracts.ts` already words it (offers,
  draws, ranks, rewards, milestones, its program), one row for now. It is a
  list because every table member is one (a typed consumer sums their
  lengths). The server composition reads it as a section path
  (`quests/quests`, `quests.contracts.0`), which needs no new row field; a
  page board reads it with `board.table`.

Decided by recommendation: the board stays one catalogue row and is not
re-expressed as quest rows with a giver and repeat. Its deal is the zone's
WASM (the contract program), and the catalogue is that program's data. The
runtime document's other parts are a separate piece.
