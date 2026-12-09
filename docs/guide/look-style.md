# Look style, image chain and world fields (G5, G27, G30)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA7, HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#one-look-style-looklook-lookstyle-lookfields-host-audit-ha7-g5-g27-and-g30-designed).

## What it is for

How the whole shard is lit and finished: one light model, one tone
curve, the screen effects play drives (a red edge when hurt, a speed
blur at a gallop), the costly settings per device, and the ordered
image chain. A shard picks and tunes; the engine owns every program,
pass and render target.

## Its rows

Section `look/look`, fields `look.style` and `look.fields`
(`look-style.ts`, `@wildshard/format/lookStyle`). Colours are linear
RGB, distances metres, times seconds.

- `style.lighting` (required): `{ preset, params? }` with a preset
  `pbr`, `toon`, `painterly` or `painted` and up to 32 overrides, or
  `{ graph }`, a `look.materials` graph whose lighting stage is the
  shard's own light model.
- `style.masks`: of `ink`, `glow`, `id`, `wet`, each once.
- `style.tone`: `curve` (`agx`, `neutral`, `aces`, `filmic`,
  `reinhard`, `none`), `mix`, `white`, `shoulder`, `toe`.
- `style.screen` (up to 32): `id`, `effect` (`tint`, `vignette`,
  `desaturate`, `blur`, `speed`, `flash`, `fade`, `pulse` ...),
  `strength`, `ease`, and a `drive`: an engine read, a public state
  field or an engine event. No drive: scripts and quests set it.
- `style.costs`: `{ phone, desktop }` per costly setting, plus a
  frame-time `governor`.
- `style.over` (up to 64): overrides under a `world/days` named key.
- `style.chain` (G27, up to 16): `ao`, `shafts`, `ink`, `bloom`,
  `tone`, `grade`, `screen`, `sharpen`, `grain`, `aa` and `graph`
  passes, each once, in the engine's order.
- `look.fields` (G30, up to 8): world-space RGBA fields a material
  graph samples, from a `bake`, `bodies` or a `script`. A bake is
  headerless cells, rows from min z, in its `encoding` (`u8` default,
  `u16`, `f16`, `f32`), exactly sized (validation warns otherwise); a script writes one with the
  view command `view.worldField` (id 106).

Refusals: a chain out of order or with a pass twice, a `glow` bloom
without the `glow` mask, a `graph` pass with no `post` (or one naming
a missing `look.post`), a graph that reads an undeclared mask or
field, an `ao` or `bloom` pass on a tier whose cost turns it off.

## SDK example

`world.style(style, fields?)`, once.

```ts
world.style(
  {
    lighting: { preset: 'toon', params: { rim: 0.5 } },
    masks: ['ink', 'glow'],
    tone: { curve: 'aces', mix: 0.55 },
    screen: [{ id: 'hurt', effect: 'vignette', strength: 0.8, colour: [0.6, 0, 0],
      ease: { in: 0.05, out: 0.6 }, drive: { event: 'player.hurt' } }],
    costs: { renderScale: { phone: 0.75, desktop: 1 } },
    chain: [{ pass: 'ink' }, { pass: 'bloom', source: 'glow' }, { pass: 'tone' }, { pass: 'screen' }],
  },
  [{ id: 'wake', channels: 1, cell: 1, min: [-64, -64], max: [64, 64], rest: [0], relax: 30, source: 'script' }],
);
```

## JSON example

```json
{
  "look": {
    "style": {
      "lighting": { "preset": "toon", "params": { "rim": 0.5 } },
      "masks": ["ink", "glow"],
      "tone": { "curve": "aces", "mix": 0.55 },
      "screen": [
        {
          "id": "hurt",
          "effect": "vignette",
          "strength": 0.8,
          "colour": [0.6, 0, 0],
          "ease": { "in": 0.05, "out": 0.6 },
          "drive": { "event": "player.hurt" }
        }
      ],
      "costs": { "renderScale": { "phone": 0.75, "desktop": 1 } },
      "chain": [
        { "pass": "ink" },
        { "pass": "bloom", "source": "glow" },
        { "pass": "tone" },
        { "pass": "screen" }
      ]
    },
    "fields": [
      {
        "id": "wake", "channels": 1, "cell": 1,
        "min": [-64, -64], "max": [64, 64], "rest": [0],
        "relax": 30, "source": "script"
      }
    ]
  }
}
```

## Live user

Every pinned shard declares `look/look` (engine pins). None carries
`look.style` yet: migration `ha7-look-style` fills one from an old
toon, painted or painterly light model when a shard re-migrates. The
chain (G27) and the fields (G30) are designed and admitted; no shard
uses them yet.
