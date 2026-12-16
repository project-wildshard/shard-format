# HA13 (lane ha13-2): Driftwood's three named files take folders

Driftwood's baked placement plans (`world/island/plan-{phone,desktop}`),
building life (`world/building-life`) and streamed cover
(`world/cover-composition`) were one-zone fixed names, but a row already
names each: the baked row's `plan.<tier>.source.file` and the world
assembly's stage `file`. So the cheapest way out is gaps-2's folder
family, no row change: `world/baked-plans/<id>`,
`world/building-lives/<id>`, `world/compositions/<id>`, each with the old
name's contract. The engine readers already read the named file.

The cover folder is `compositions`, not `cover-compositions`: the HA22
zone-noun test reads `\bcove` in "cover". Not worth bending the test.

`contract-users.json` is keyed by the old patterns, so the page shows no
users for two families until the next re-measure at the cut. For 0.118.
