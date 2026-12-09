# Scene pages, scatter and lamp maps (G1, G28, G30)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA12, HA13, HA23). Every
> field:
> [SHARDFILE.md](../SHARDFILE.md#scene-pages-worldpages-host-audit-ha12-and-ha13-g1).

## What it is for

How a shard cuts its world into pages the engine streams: floors
stacked in one column (a surface over caves), interiors with their own
light and quiet weather, far backdrops that are drawn but never
touched. Every graphics tier collides with the same set; a tier only
changes what is drawn.

## Its rows

Section `world/pages` (`scene-pages.ts`,
`@wildshard/format/scenePages`). Metres.

- `layers` (1 to 16): a `floor` height band each, never
  overlapping; a layer `hides` others while the player stands in it,
  and `sky: 'hidden'` hides the sky.
- `pages` (1 to 256), each a `kind`:
  - `ground`, `interior`, `cave`: a `layer` and a `box` inside the
    500 m cube;
  - `backdrop`: a `distance` band out to 30 km and a far `model` (a
    `models/library` row), `collide: false`;
  - `interior` and `cave` carry `interior`: `light`, `look`,
    `weather.mute`, 1 to 16 `exits` (by `portal` or `fade`); a cave
    has 1 to 4 `mouths`.
  - Any page: `indoor`, `stream`, `terrain`, `scenes`, `shadows`
    (per-tag `cast`, `receive`, `proxy`), `tags`.
- `scatter` (G28, designed): a seeded spread of one model over a
  near page: `density`, `most` (up to 100,000), `slope` and `height`
  bands, tags to `avoid`, `cast`, `collide`.
- `lampMaps` (G30, designed): a baked lamp map for one layer, in 1 to
  4 height `bands`.

Refusals: overlapping floors, a near page's box outside its layer's
floor, a backdrop with a `box` or that collides, an exit to its own
page or a backdrop, scatter on a backdrop, any layer, page, lamp map,
tag, model, material or weather channel named but not declared.

## SDK example

`world.pages(section)`, once.

```ts
world.pages({
  layers: [{ id: 'surface', floor: { min: -5, max: 200 } },
    { id: 'deep', floor: { min: -120, max: -5 }, hides: ['surface'], sky: 'hidden' }],
  pages: [
    { id: 'plain', kind: 'ground', layer: 'surface',
      box: { min: [-250, -5, -250], max: [250, 200, 250] }, collide: true },
    { id: 'ranges', kind: 'backdrop', distance: { min: 600, max: 30000 },
      model: 'far-range', collide: false },
  ],
});
```

## JSON example

```json
{
  "layers": [
    { "id": "surface", "floor": { "min": -5, "max": 200 } },
    { "id": "deep", "floor": { "min": -120, "max": -5 }, "hides": ["surface"], "sky": "hidden" }
  ],
  "pages": [
    {
      "id": "plain", "kind": "ground", "layer": "surface",
      "box": { "min": [-250, -5, -250], "max": [250, 200, 250] },
      "stream": 230, "collide": true
    },
    {
      "id": "hall", "kind": "interior", "layer": "surface",
      "box": { "min": [10, 0, 10], "max": [30, 12, 40] },
      "indoor": true, "collide": true,
      "interior": {
        "light": { "colour": 16755200, "intensity": 1.2, "sun": false },
        "weather": { "mute": true },
        "look": "hall-mat",
        "exits": [{ "id": "door", "at": [20, 0, 10], "to": "plain", "arrive": [20, 0, 5], "by": "fade" }]
      }
    },
    {
      "id": "ranges", "kind": "backdrop",
      "distance": { "min": 600, "max": 30000 },
      "model": "far-range", "collide": false
    }
  ],
  "scatter": [
    {
      "id": "grass", "page": "plain", "model": "tuft", "density": 40, "most": 4000, "seed": 3,
      "slope": { "min": 0, "max": 30 }, "cast": false, "collide": false
    }
  ]
}
```

## Live user

None yet: no pin declares `world/pages`, and no shard source calls
`world.pages`. Scatter (G28) and lamp maps (G30) are designed and
admitted; the engine reads neither yet.
