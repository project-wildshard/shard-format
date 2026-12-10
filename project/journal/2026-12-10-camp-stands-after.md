# 2026-12-10: a camp says where its bodies stand in the roster

> Written by: Claude (w1-engine, HOST-AUDIT Wave 1, for Wave 2's format 0.110). State: held on plan/w2-format, not
> released; the engine reads it in Wave 2.

The engine creates a camp's bodies before every authored spawn row (`campedShard`, since 0.100). Creation order is
simulation order, so a port whose old build made its rows first drifts. Driftwood's herd 6 lands 23 blows where its
old build landed 25, because its Captain row came first there. Pine's King fight needs today's order, because its old
roster made the herds first. The rows alone can't tell the two apart, and name order can't put the Captain first, so the
order has to be declared.

`camps[].standsAfter` names a spawn row of the file's own. The camp's bodies are created right after that row. A camp
that names none stands before every row, as since 0.100, so no shard moves until it writes the field. The rule refuses
a `standsAfter` that names no spawn row. `campRosterOrder(rows, camps, bodiesOf)` is the generic merge the engine's
`campedShard` should use in place of its prepend. Decision handles don't move: they number point-camp bodies
(`campBodyRows`) whatever the creation order.

For the coordinator, Wave 1: Driftwood's difference is accepted for now (chaotic divergence at 5e-5 m), and Pine stays
tick for tick.

Committed by w1-pine on plan/w2-format-pine: formatted to the repo style (the patch came double-quoted), `after()` takes no `undefined`, and `standsAfterErrors` moved above its schema, so the ratchet holds.
