# 2026-12-05 WASM-HOST H12, docs as built (first pass)

SCRIPT-ABI.md still read "Script ABI v1 — as built" and 253 of its 323
links pointed at singleplayer paths that no longer exist in this repo.
Retitled it for v0, v1 and v2; every link to engine or sharddev code is
now a plain repo and path (no line numbers, which rot), so every link
left resolves. The v2 intro said v2 was a target behind a Developer
switch; that switch is gone and v2 ships views and projections, so it
says that now. The superseded G454/G457/G484 picks are recorded in a
table. The final pass follows the H13 cutover, when v0 and v1 go.
