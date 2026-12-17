# Views in shard WASM (G13)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA16 open, HA23). The ABI:
> [SCRIPT-ABI.md](../SCRIPT-ABI.md#lanes).

## What it is for

A view is a shard's own per-frame look logic, compiled to WASM and run
on the page: a rope bridge that sways, a lantern that bobs, a dial
that turns. It changes only what is drawn, never what the server
simulates, so a view can never desync a fight or a save. Gameplay
logic goes on a decision row instead (see
[boss fights](boss-fights.md)).

## Its rows

Section `view/modules`, a list of rows (`scriptContract.ts`,
`ViewModulesSchema`; the lane is SCRIPT-ABI's *view*):

- `id` (1 to 128 characters), `module` (`blobs/wasm/<sha256>.wasm`),
  `side: 'view'`, `lane: 'view'`, `abi: 2`;
- `pages` (1 to 4 pages of memory), `ioBytes`, and the
  `compilerRevision` and `admissionRevision` it was built against.

At most 64 rows. The view lane runs `ws_view` once per displayed
frame, keeps its memory between frames, is never saved, and freezes
on a trap. The server admits no view module.

Refusals: an id or module path used twice, a side or lane other than
`view`, an ABI other than 2, pages outside 1 to 4, a module path that
is not a WASM blob. What a module may import and export is
SCRIPT-ABI's admission.

## SDK example

The sharddev GUIDE documents no `world.*` call for a view module yet.
A project shard writes the row from its generators, as an island shard does
for its rope bridge (`src/generators/output.ts`):

```ts
['view/modules', [{
  id: 'demo.bridge-sway', side: 'view',
  module: `blobs/wasm/${guests.bridge.compiled.hash}.wasm`,
  ...BRIDGE_SWAY_SCRIPT, // abi, lane, pages, ioBytes, revisions
}]]
```

## JSON example

```json
[
  {
    "id": "demo.bridge-sway",
    "module": "blobs/wasm/ce34dd74160929df927d27aba1a1c60ba68ef7b7d6365336d488c584e55ce93e.wasm",
    "side": "view",
    "abi": 2,
    "lane": "view",
    "pages": 1,
    "ioBytes": 4096,
    "compilerRevision": 1,
    "admissionRevision": 1
  }
]
```

## Live user

Three pinned shards (an island, a grassland and a stack) declare
`view/modules` (engine pins). The island's bridge sway is the row
above. HA16 moves the remaining view hosts (the forest's and the
island's) onto this lane.
