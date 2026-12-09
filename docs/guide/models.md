# Model library (G6)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA11, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#one-model-library-modelslibrary-host-audit-ha11-g6).

## What it is for

Every model a shard draws is one row, however it was made: a GLB from
code or Blender, a scan, a flat card. The row says how it thins out
with distance, what casts its shadow, where things attach to it and
what a player collides with. The colliders are the same on every
graphics tier.

## Its rows

Section `models/library`, `{ models: [...] }` (`model-library.ts`,
`@wildshard/format/modelLibrary`). Up to 2048 rows, unique `id`s
(lower case, dots, slashes, dashes). Distances are metres or
`{ phone, desktop }`.

- Source: `file` (a GLB; `mesh` one mesh in it) or `card` (an
  `image` or graph `material`, `size`, `facing`). `made`: `code`,
  `modelled`, `scan`, `generated`, `library`.
- `lods` (1 to 6), each `from` farther than the last; `far`: a far
  `card` or `impostor` past the last lod (grid columns azimuth from
  +z towards +x, rows elevation, the top row the lowest view); a variant may carry its
  own far `file`.
- `shadow`: `self`, `none` or a `proxy` (a lod index from 0, a
  file or a mesh).
- `channels` (up to 16): vertex channels a graph `attribute` reads,
  carried in the GLB as `_NAME` (`aSway` is `_SWAY`); the build's
  validation reads the GLBs and warns at a missing file, far image,
  mesh or channel.
- `sockets` (up to 64): `at`, `yaw`, optional `bone`.
- `colliders` (up to 256): `box`, `sphere`, `capsule` or `mesh`.
- `lights` (up to 32), `fadesForCamera`, `contact`, `variants` (up
  to 128 palette slots and part toggles), `shelter` (roof or crown,
  read by the weather's cover map).

Refusals: lods not farther each step on every tier, a far form inside
the last lod, a proxy lod the row lacks, an attribute a graph reads
undeclared or at the wrong width, a variant slot named like a cell
bound (`min`, `x0` ...), a list where a map goes, any key named
`constructor`, `prototype` or `__proto__`. A build also refuses a row
naming a file it does not hold.

## SDK example

`world.model(row, files?)`, in the order declared; `files` carries
each file the row names, emitted under exactly that name.

```ts
world.model(
  {
    id: 'watch-tower', category: 'buildings', made: 'modelled',
    file: 'models/tower.glb', material: 'stone',
    lods: [{ from: { phone: 40, desktop: 80 }, mesh: 'tower-lo' }],
    shadow: { cast: 'proxy', lod: 0 },
    sockets: [{ id: 'flag', at: [0, 12, 0] }],
    colliders: [{ kind: 'box', centre: [0, 5, 0], half: [2, 5, 2], yaw: 0 }],
    shelter: { kind: 'roof', share: 1 },
  },
  { 'models/tower.glb': towerGlb },
);
```

## JSON example

```json
{
  "models": [
    {
      "id": "watch-tower",
      "category": "buildings",
      "made": "modelled",
      "file": "models/tower.glb",
      "material": "stone",
      "lods": [{ "from": { "phone": 40, "desktop": 80 }, "mesh": "tower-lo" }],
      "shadow": { "cast": "proxy", "lod": 0 },
      "sockets": [{ "id": "flag", "at": [0, 12, 0] }],
      "colliders": [{ "kind": "box", "centre": [0, 5, 0], "half": [2, 5, 2], "yaw": 0 }],
      "shelter": { "kind": "roof", "share": 1 }
    },
    {
      "id": "fern-card",
      "made": "code",
      "card": { "image": "models/fern.png", "size": [1, 1.2], "facing": "upright" },
      "shadow": { "cast": "none" }
    }
  ]
}
```

## Live user

None yet: no pin declares `models/library`. Migration
`ha11-model-library` writes it from an old `models/island-library`
book's whole-GLB draws when a shard re-migrates.
