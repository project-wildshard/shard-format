# HOST-AUDIT: ha-format, eighth session

Lane ha-format after v0.98.0: the small format items engine and the
shards were waiting on (HA9's events, HA17's deck driver, HA19's
happening binding, HA23's users column, HA2's last four names).

## HA9: the weather events reach shard WASM

ha-engine2's climate reader raises `weather:state` and
`weather:strike` on the host bus, but a shard's WASM had no ids to
hear them. They are script events 24 and 25 now (`WEATHER_EVENTS` in
`script-abi-world.ts`, spread into `SCRIPT_EVENTS`), ABI 2 rows only,
as the senses events are. 24 to 29 were the free sim ids below the
view ids (30 up). A row's `on` takes 28.

The payload is numbers, so the names needed handles. The decision
`weather` catalogue held only the weather rows, and `weatherShare`
(HA18) compared the sky's *state* with a row id, so it could never
read 1 unless a state shared its row's name. The catalogue now has
each plain row's states, climate cells and climate strikes appended
after the rows (the `appended()` the quest events use), so row handles
never move. One name is one handle, whatever it names: a state and a
cell called the same share it, and the event slot says which it is.
So:

- `weather:state` [weather row, state, cell or 0];
- `weather:strike` [weather row, strike, x, z];
- `weatherShare` now reads a state through a `weather` alias.

The quest side, as `sense` was: two `quests/quests` triggers.
`weather` raises its flag on every player when the row turns to
`state` (with a `cell`, on the players inside it when the cell turns);
`weather.strike` on the players a climate strike lands on. Both must
name their own plain row's state, cell or strike (a cross-section rule
in `quest-table.ts`, with the rows in `QuestTableContext.weather`).
Two kinds, not one with an `on`, so the schema itself refuses a strike
trigger with a state.

Engine typechecks against it as is (the quest reader compares kinds
one by one). For E: deliver events 24 and 25 to subscribed rows (it
admits the subscription today and sends nothing), and read the two
triggers. For S: sharddev's `DECISION_HANDLERS` is a full Record over
`ScriptEventName`, so its pin bump needs handlers for the senses and
weather events.
