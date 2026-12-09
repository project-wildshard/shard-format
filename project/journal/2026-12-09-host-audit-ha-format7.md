# HOST-AUDIT: ha-format, seventh session

Lane ha-format after v0.96.0: HA7's op merge, the HA18/HA19
follow-ups, HA21's one-offs, HA2's last names, HA23's guide pages and
HA22's list.

## HA7: one graph op table

`sceneMask` and `worldField` are in `GRAPH_OPS` now (spread from
`GRAPH_STYLE_OPS`, which stays exported as the style subset: engine's
`glsl.ts` spreads both and still typechecks). `validateGraph` looks an
op up in one table. Same specs, so no graph changes meaning; the lock
review is a `noFileChange` entry.

Codex (one round, NO on one finding): engine's
`graph-glsl.test.ts` walks every `GRAPH_OPS` key with a probe that
throws for the `field` rule and gives `sceneMask` no channel name, so
it fails when engine pins this release. That test is engine's: E
teaches the probe the two style ops (a `name` and a look with the
channel and field) in the pin bump. Nothing else in the format reads
the table differently; the import back to `materialGraph.ts` is type
only, so the spread sees the table at load.
