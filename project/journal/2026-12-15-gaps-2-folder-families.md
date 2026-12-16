# gaps-2: six folder families for the weather, water and scatter files

Lane gaps-2. The last one-user weather, water and dressing names (Nalati's
`world/weather-fx`, `world/water`, `world/dressing-*`; Pine's `world/rain`
and `world/weather-observations`) are each already named by a row the
engine reads (the weather page's `files`, the painted recipe's and the
practice card's `file`, `world/scenes`' `dressing` tiers, a scatter row's
`file`). So the way out is the HA22 move again: a folder family under any
id with the old fixed name's contract, in registeredJson and the platform
family. Folder names are generic plurals: `world/weather-effects`,
`world/rains`, `world/weather-observations`, `world/waters`,
`world/scatter-pages`, `world/dressings`. Additive; the exact names stay
until the zones upload with `names` on, then the delete cut drops them.
