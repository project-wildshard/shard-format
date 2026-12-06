# A page-only return programme may run a v2 projection (WASM-HOST H13)

H13's done-when is that no shipped shard declares ABI 0 or 1. Pine's
`pine.ambient` is a view return row that only `page.life` runs, and a v2
return projection was `sim` only, so it had no v2 form.

- `actors/return-scripts` project rows (`abi: 2`, `lane: 'project'`) may
  now declare `side: 'view'`. The engine's server already drops every
  `view` return row (`serverReturnRows`), so a view projection never
  runs on the server.
- `script-sides.ts` (the rule in `script-side-projections.ts`): a
  page-only host whose programme carries `v2` is
  admitted by the project row naming that module, which must be `view`;
  the ABI-1 script is only its witness and still writes no gameplay
  (channel, cue and timer only). A programme whose v2 module is not
  listed, or is listed `sim`, is refused.
- Tests: `script-sides.test.ts` admits the view projection and refuses
  the three ways it can be wrong.

`script-view-returns.test.ts`'s Driftwood case fails locally against a
stale `engine/out/driftwood-isle`, with or without this change (CI skips
it when that folder is absent).
