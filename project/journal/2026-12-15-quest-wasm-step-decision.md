# quest-wasm: the step rules row carries the zone's decision

HA19's last piece is `quests.zone-kinds`: the quest hosts are engine code
that only Pine runs. HD8 says zone logic goes on WASM. The first cut is
the step logic: what a finished talk, follow or kill does.

The step rules row gains an optional `decision`, the same shape as a
chapter's decision (program, observations, actions) plus `signals`, which
names the program's signal for each step's kind and target. The engine
asks the program and commits the channels' actions in the row's order.
The program decides the conditions; the rows still hold the rewards.

The checks keep the two halves in step: the decision covers every signal
step of the rules (each with a target) and no other kind, the rules have
no guards, and every name it uses is declared by its program. Waits,
go-tos and deliveries need a clock, a position or a pack, so a decision
does not cover them; no zone has them on a decision today.

Then Pine's frame said no: with the King's law folded into life, the
module declares 256 of 256 channels. So actions are keyed by signal,
then channel, and signals may share one channel. Pine's chain answers on
life's `accept` for both its steps and adds no channel.

Additive: no zone's row changes until it names a decision.
