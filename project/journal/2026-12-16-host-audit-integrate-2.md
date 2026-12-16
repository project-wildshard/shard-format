# HOST-AUDIT integrate-2: four more lanes on the 0.118 trial

Lane integrate-2. `plan/int-0118` takes ha12-3 (f31f0274, e0ff24c3,
dc793903), ha17-6 (7a172494), ha7-3 (977aea9d) and ha7-4 (9d9cb66a),
all for 0.118; `plan/int-0117` is unchanged.

- Conflicts were only generated files and lists: the runtime contract
  page, the runtime-hosts and index locks (regenerated), the
  runtime-contract test's counts (57 plan kinds with the scene page)
  and `breaks/0.1.0.6.json` (union of the lists).
- `lint:format` fell below the baseline (`scene-pages.test.ts` now
  formatted), so the baseline drops one row.
- Format gate green with no new entries; test, test:format green.

Full record: meta W4-integrate.md, "integrate-2".
