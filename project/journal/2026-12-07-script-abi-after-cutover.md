# The script ABI docs after the cutover

> Written by: Claude (opus-wasm-core), 2026-12-07.

- WASM-HOST H12's final pass. The 13 *Until H13* sentences in
  `docs/SCRIPT-ABI.md`, its opening note and the one in
  `RUNTIME-CONTRACT.md` are gone. Each was checked against the code first:
  engine `46669905e` (H13 deleted the v0 and v1 hosts, H18 the server view
  modules), sharddev `41bf7d21` and this repo's `c80cbcb`.
- What the engine no longer runs simply leaves the doc. What still lives
  outside it is now said as it stands, with no marker:
  - this repo still parses `abi: "1.0"` and admits v1's imports;
  - sharddev still compiles v0 and v1 and its v0 director accessor, keeps
    `compileDualScriptV2`, and meters each block at its whole count rather
    than `v2PathCosts`;
  - the engine reads `sim/reads` with its own schema.
- The census `KNOWN` list is empty, and Nalati's witness has been gone
  since sdk 0.9.19.
