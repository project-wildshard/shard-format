# Day clock and sky (G2)

> Written by: Claude
> **State:** living, 2026-12-09 (HOST-AUDIT HA23). Every field:
> [SHARDFILE.md](../SHARDFILE.md#one-day-clock-and-one-sky-worlddays-host-audit-ha6-g2).

## What it is for

One clock and one sky per shard. The clock says what hour it is and
how fast time runs; the sky says how the world looks at each point of
that clock. Spawns, quests, weather and the look style all read the
same clock, so night means one thing everywhere.

## Its rows

Section `world/days`, one row in `rows.days` (the engine reads the
first). Schema: `day-sky.ts` (`@wildshard/format/daySky`) for `mode`,
`rate`, `ease`, `night`, `path` and `sky`; the clock fields are the
row's own.

- Clock: `units` `hour` (0 to 24) or `phase` (0 to 1, with
  `dayFraction`), `start`, `schedule` (segments spanning one day,
  hours up to 48), `sun`, `fixed`, `presets`, and up to 64 named
  `times` a URL, script or quest sets the clock to.
- `mode`: `running` (default), `fixed` (held at `start`) or
  `scripted` (moves only when a script sets or eases it). `rate`
  scales the schedule; 0 freezes it.
- `sky.dome`: `gradient`, `graph`, `photo` or `toon`. `sky.keys`
  (1 to 128): looks at clock points, in order. `sky.named`: looks
  keyed by `weather`, `area` or `mood`, blended over the hour.
- `sky.exposure`, `sky.objects` (clouds, moons), `sky.cloudShadow`,
  `sky.textures`.

Refusals: a schedule that does not span one day, keys out of order
or outside the clock's units, a photo key naming an undeclared photo,
a key on a non-photo dome naming one.

## SDK example

`world.days(row)` writes the row; call it once.

```ts
export default defineShard({ slug: 'vale', name: 'Vale' }, (world) => {
  world.days({
    id: 'day', units: 'hour', start: 9, mode: 'running', rate: 1,
    schedule: [
      { phase: 'day', from: 6, to: 18, minutes: 20 },
      { phase: 'night', from: 18, to: 30, minutes: 6 },
    ],
    sun: { maxElevation: 55, azimuthOffset: 0 },
    fixed: { midday: 12, golden: 17, sunset: 18.5, night: 23 },
    presets: { dawn: 6, noon: 12, dusk: 19, night: 23 },
    times: { feast: 20 },
    sky: { dome: { kind: 'gradient' }, keys: [
      { at: 12, look: { sun: { colour: [1, 0.95, 0.9], intensity: 2.5 } } },
      { at: 23, look: { sun: { colour: [0.4, 0.5, 0.8], intensity: 0.2 } } },
    ] },
  });
});
```

## JSON example

```json
{
  "rows": {
    "days": [
      {
        "id": "day",
        "units": "hour",
        "start": 9,
        "mode": "running",
        "rate": 1,
        "schedule": [
          { "phase": "day", "from": 6, "to": 18, "minutes": 20 },
          { "phase": "night", "from": 18, "to": 30, "minutes": 6 }
        ],
        "sun": { "maxElevation": 55, "azimuthOffset": 0 },
        "fixed": { "midday": 12, "golden": 17, "sunset": 18.5, "night": 23 },
        "presets": { "dawn": 6, "noon": 12, "dusk": 19, "night": 23 },
        "times": { "feast": 20 },
        "sky": {
          "dome": { "kind": "gradient" },
          "keys": [
            { "at": 12, "look": { "sun": { "colour": [1, 0.95, 0.9], "intensity": 2.5 } } },
            { "at": 23, "look": { "sun": { "colour": [0.4, 0.5, 0.8], "intensity": 0.2 } } }
          ]
        }
      }
    ]
  }
}
```

## Live user

Every pinned shard declares `world/days` (engine pins); Brasscap's
corpus export carries it with no rows. No shard source calls
`world.days` yet, so the HA6 fields (`mode`, `times`, `sky`) have no
live user yet.
