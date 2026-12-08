# 2026-12-08: Brasscap corpus export at r20 (WASM-HOST H26)

> Written by: Claude (opus-wasm-ports). State: done, 2026-12-08.

`corpus/exports/brasscap-mesa` was built from shard-brasscap `9d885aac`,
whose `brasscap.wyrm.decision` row is abi '1.0'. Format 0.88 refuses that
row, so api-server's stream-check tests, which read this export through the
package, failed on 0.88.2 and the API could not move first (SHARD-COMPAT
CP3).

Re-exported with `node src/tools/brasscap-export.ts --commit 5f8ce4f`
(tag r20, 0.5.22, the revision engine pins): 224 files, one GLB over the
1 MB cap left out, tree `af855742`. No row in it is abi '1.0'.

`tile-merged.test.ts` counted merged vertices on every tile; the r20 build
carries its own, so the test now reads the one tile it set.
