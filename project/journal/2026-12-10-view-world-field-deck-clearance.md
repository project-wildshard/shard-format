# View programs write world fields; deck clearance said plainly (2026-12-10)

Two small Wave 2 format items the coordinator asked for, done on plan/w2-format-pine
because it is the view-work branch.

**HA7: `view.worldField` (106) on view rows.** The engine's view lane
(16adba2e1) already lends kind-10 command records when its rows give a
capacity and the ids they may carry, and the page's world fields take
106 writes. Format had no way for a `view.program` row to ask for that.
It now has `worldFields: {capacity}` (1 to 64), next to `sounds`. The
two share one lane capacity (the sum), and each brings its own id: 103
for `sounds` and 106 for `worldFields`.

The rules for command records on the view lane are written once, in
`view-world-field.ts` and SCRIPT-ABI. The record is the sim lanes' 64
bytes, validated with the frame and landed in order. A bad write (a
non-`script` row, a missing channel, a bad mode) writes nothing rather
than refusing the frame, which is what the engine does.

`view.worldField` stays in its own table (`WORLD_FIELD_COMMANDS`) rather
than `SCRIPT_COMMANDS`, so v1 view rows still emit only timer, cue and
channel. Only the v2 view lane carries 106. The engine page wiring
(mapping `worldFields` to the lane's `commands`) follows.

**HA17: deck `clearance`.** The docs had "the headroom kept over its
deck", which reads like a ceiling. The engine (5cbc5ab5b) took it as how
far above the deck a jumping rider still rides with it, so a jump on a
walking mount lands where it left. Docs and the source comment now say
that. There is no schema change.

Codex review, round 1. Six findings, all taken:

- A program's command records must now fit inside `budget.ioBytes`. The
  records alone are refused if they fill it: 64 writes at 4,096 bytes was
  a full IO with no room for the header.
- The docs say the engine page's wiring is still to come.
- `sounds` and `worldFields` are documented as one shared pool, since
  the lane checks only the total.
- The seven-operand wording for 106 is now the target plus six operands.
- The engine's two quiet rules are written down: the value is held to
  0..1, and the cell holding (x, z) is always written.
- A test now checks that an explicit `undefined` is refused.

Codex review, round 2. Three findings taken:

- The shared pool is now said everywhere, including the sounds doc and
  the schema comments.
- The ABI's page table and notes say the 106 page wiring is next.
- The byte-format comment has the centre-distance and containing-cell
  rules and the clamp.

One finding declined: checking the full aligned IO layout in format.
The engine lays out and sizes the whole IO itself. Format's check is a
lower bound (the records alone must not fill the IO), and its comment
now says so. Copying the engine's layout into format would duplicate
the engine's own sums.

Codex review, round 3 (the last). Three format findings fixed:

- The sound paragraph now gives the summed pool.
- The disc rule (cell centres, plus the cell holding the point) is in
  SHARDFILE.
- A worldFields-only IO refusal is tested past, at and over the budget.

Two findings are engine tests, outside this branch. They are left for
the engine's HA7 page wiring: lane freezes on bad command records, and
the adapter's absent-field and radius-limit refusals.
