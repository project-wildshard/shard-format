# 2026-12-05: where each script output reaches the page (WASM-HOST H22)

SCRIPT-ABI.md gains a table: every v1 command and v2 world action, the
wire path that carries it to a page, and the engine test that seats
pages on a room and sees it arrive. Engine now sends a decision's cue
and global channel as view calls; before, only the bake read them. No
pin declares a v2 world action or an op25 page output yet, and a cell
lends no owner for them, so the H13 port that first declares one lends
its owner and adds its page test.
