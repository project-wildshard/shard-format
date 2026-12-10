# Weather (G3)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#one-weather-worldweather-climate-host-audit-ha9-g3).

## What it is for

One global weather that moves through states (clear, rain, a storm),
with optional local cells, extra channels such as dust or mist, and
weather that pushes or strikes. A quest or a boss can hold the
weather by raising a flag; materials read every channel as a look
input (wetness on every surface).

## Its rows

Section `world/weather`, rows in `rows.weather`. A plain row is
`states` (each with `next`, a `length` range and the five built-in
channels `overcast`, `rain`, `wet`, `wind`, `fog`), `initial`, `soak`,
`dry` and `modes`. At most one row carries `climate`
(`weather-climate.ts`, `@wildshard/format/weatherClimate`):

- `channels` (up to 24): `id`, `rest`, `range`, `ease`, and `sky`, a
  `world/days` named key whose weight the channel writes. `ease` is an
  exponential rate, or units a second with `easing: 'linear'`; `field`
  names a declared host `f64` shared state field the channel writes,
  which light emitters, painted looks and graphs that follow it read.
- `values` per state and channel; `odds`, weighted next states.
- `cells` (up to 32): local weather on a circle or box, with a soft
  `edge`, `drift` and a `curtain`.
- `holds` (up to 128): while flags hold, force a state, a cell or
  channel values; the highest `priority` wins.
- `strikes` (up to 16): a `rows.strikes` hit every few seconds near
  the player, with a `push` and a `flash` channel.
- `wind`, `lifts` (rising air) and `cover` (`models/library` rows
  with `shelter`, `world/tags` volumes).

The engine raises `weather:state` and `weather:strike`. A shard's
WASM hears them (script events 24 and 25, ABI 2 rows), with its
row's states, cells and strikes in the decision `weather` catalogue;
a `quests/quests` `weather` or `weather.strike` trigger raises a flag
on them.

Refusals: a channel id named like a built-in or a cell bound
(`x0` ...), a value outside its channel's range, a hold flag that is
not a declared public bool or a declared quest's flag, any key named
`constructor`, `prototype` or `__proto__`.

## SDK example

`world.weather(row)` adds one row, in the order declared.

```ts
const calm = { overcast: 0, rain: 0, wet: 0, wind: 0.1, fog: 0 };
world.weather({
  id: 'sky',
  states: [
    { id: 'clear', next: 'rain', length: [60, 120], numbers: calm },
    { id: 'rain', next: 'clear', length: [30, 60],
      numbers: { overcast: 0.8, rain: 0.9, wet: 1, wind: 0.5, fog: 0.2 } },
  ],
  initial: calm, soak: 0.1, dry: 0.05, modes: [],
  climate: {
    channels: [{ id: 'dust', rest: 0, range: [0, 2], ease: 0.5 }],
    holds: [{ id: 'trial-dust', while: { all: ['storm.rising'] },
      quest: 'storm-trial', values: { dust: 1.5 }, priority: 90 }],
  },
});
```

## JSON example

```json
{
  "rows": {
    "weather": [
      {
        "id": "sky",
        "states": [
          {
            "id": "clear", "next": "rain", "length": [60, 120],
            "numbers": { "overcast": 0, "rain": 0, "wet": 0, "wind": 0.1, "fog": 0 }
          },
          {
            "id": "rain", "next": "clear", "length": [30, 60],
            "numbers": { "overcast": 0.8, "rain": 0.9, "wet": 1, "wind": 0.5, "fog": 0.2 }
          }
        ],
        "initial": { "overcast": 0, "rain": 0, "wet": 0, "wind": 0.1, "fog": 0 },
        "soak": 0.1,
        "dry": 0.05,
        "modes": [],
        "climate": {
          "channels": [{ "id": "dust", "rest": 0, "range": [0, 2], "ease": 0.5 }],
          "holds": [
            {
              "id": "trial-dust",
              "while": { "all": ["storm.rising"] },
              "quest": "storm-trial",
              "values": { "dust": 1.5 },
              "priority": 90
            }
          ],
          "wind": { "direction": 1.2, "speed": [0, 18], "gust": { "every": [3, 9], "strength": 0.4 }, "push": 0.3 }
        }
      }
    ]
  }
}
```

## Live user

Every pinned shard declares `world/weather` (engine pins);
Brasscap's corpus export carries it with no rows. No shard uses
`climate` yet: the `ha9-weather-climate` migration writes one from an
old `weather.fields` feature when a shard re-migrates (a file with no
weather row gets one calm row to carry it; a dotted field id becomes a
dashed channel id that writes the old field, easing linearly).
