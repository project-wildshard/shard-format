# A program sky declares the built-in five weather channels

HOST-AUDIT HA15, lane ha-sdk. Pine's camps port gives its deer, elk and boar camps a rain shelter
(`weather: [{ channel: 'rain', min: 0.3 }]`), as engine's camp-port-pine-shelter test ports the old herd shelter. The
build refused every one of them: "camp pine.herd.0 shelter: weather channel rain is not declared".

`channelsOf` took its channels from `weatherLookInputs`, which only counts plain rows (`states`). Pine's sky is a program
row (`{ id, program }`), so the shard looked like it had no weather at all. But a program's initial row holds all five
built-in channels (weatherProgram.ts), and the engine's camp shelter reads `rain` from that sky without trouble: in a
headless run the herd went in under the trees. So a program row now declares the built-in five, the same as a states
row with no climate. Camp bands and quest-table bands both read `channelsOf`. Test: `population-rules.test.ts`.

This is a loosening: anything that passed before still passes. It reaches Pine once the engine and sdk pin a format
that carries it.
