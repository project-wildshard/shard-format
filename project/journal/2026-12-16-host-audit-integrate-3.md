# HOST-AUDIT integrate-3: the 0.118 lanes after integrate-2

Lane integrate-3. `plan/int-0118` takes ha13 (meadow, dressing),
ha13-2, ha13-3, ha17-8, ha11-pine, ha7-5, ha20 and ha21, so f114's
0.118 cut stays a fast-forward. 0.119 (pine-elites-5, ha15-3) goes on
a new `plan/int-0119` on top.

Fixes the merge owed: `runtime-hosts.json` gains the two new kinds
(`play.entry`, `state.records`; engine's bindings) so the contract
page regenerates, `lock:write` over the merged rows (ha20's lock-only
commit is replaced by it), the `contract-users.json` measure, oxfmt on
ha13-3's two new tests, and the ratchet baseline moved for the rises
(ha13-3's `worldScenes.ts` and tests, ha21's `clientPlan.ts` import and
test). Owners fix those in code. Record: meta W4-integrate.md,
"integrate-3".

The contract test counts 60 plan kinds (grass-field, play.entry and
state.records are new).
