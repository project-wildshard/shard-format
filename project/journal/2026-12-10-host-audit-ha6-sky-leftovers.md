# HOST-AUDIT HA6, format step for D: the sky's leftovers get a home (2026-12-10, lane ha-tails)

HA6's D step deletes the look sections the `world/days` row replaced
(`look/keyed-sky`, `look/toon`'s `sky.day`). It couldn't: engine's
`daySkyInput` still took from them what the row had no field for (the
ha-readers lane's list). This gives each leftover a home, by HD2's
rule ("migrate the minimum"): a field on the row when a pinned zone
sets it to something a default couldn't stand for, else a named
default for that dome kind's renderer.

What the pins hold (engine `out/`, 27 products): one photo dome (the
forest zone's keyed sky) and one toon dome (the island zone's). So
every renderer-only field has one user, and its default is that user's
value; what both zones set differently, or what varies key by key,
moved to the row.

| Leftover | Pins | Home |
|---|---|---|
| curves: night, fade, dusk, dawn | both, values differ | `sky.curves` |
| keyed `nightShadow` | photo | `sky.curves.nightShadow` |
| toon key `lift`, `rim`, `night`, `dusk` | toon, per key | key look |
| keyed `keyFiles` | photo | photo `image`, `gain` |
| keyed dome radius | photo (toon has one) | photo dome `radius` |
| keyed dome segments, name | photo | `PHOTO_DOME_DEFAULTS` |
| keyed `response`, `overcast` | photo | `PHOTO_DOME_DEFAULTS` |
| toon env, startSun, haze, sunIBase, moonDisc | toon | `TOON_DOME_DEFAULTS` |
| shadow step (0.25 in both) | both, same | `SKY_SHADOW_STEP` |

- `day-sky.ts`: `SkyLook` gains `lift`, `rim`, `night`, `dusk`;
  `SkyPhoto` gains `image` (the unpacked image; `file` stays the packed
  key, `gain` is the image's); the photo dome gains `radius`; `DaySky`
  gains `curves`. All optional: additive.
- `day-sky-defaults.ts` (`@wildshard/format/daySkyDefaults`): the two
  dome kinds' defaults. The dome mesh name is `sky-dome`, not the
  zone's (a mesh name, never drawn).
- `ha6-sky-leftovers`, a same-version repair after `ha6-day-sky`: fills
  the first row's new fields from the look its dome came from, never
  overwriting one the row has (key matching: see round 1). Checked on
  both pins in a scratch run: rows admitted, every field filled, twice
  equals once, and each default equals the pin's look value.
- Engine's read is a held patch (`engine/tmp/ha-tails/ha6-sky-reader.patch`):
  the parity test draws both pins from row plus defaults alone and gets
  the look's input back (the photo key's image id and dome mesh name
  aside, numbers held in other units to 1e-9).

## Codex round 1 (six MUST, one SHOULD, all fixed)

- Rows cooked before this repair (today's pins) have no curves, so the
  held engine read would refuse them: engine now runs this step in
  memory while the look section is still there
  (`daySectionWithLeftovers`, format export `./daySkyLeftovers`).
- Authored curves blocked every fill: each missing field is filled.
- Deleting the first of two keys at one point gave the survivor the
  deleted key's light: `format-migration-sky-keys.ts` takes the frames
  at the nearest point, keeps the presets the key's look still shows,
  and fills nothing when that leaves more than one.
- A legacy gain map could land beside an authored image: the pair is
  filled whole, or a half only beside the legacy other half.
- `{id}` was replaced once; now every one (here and in `ha6-day-sky`).
- An unpacked file the product carries went to raw `fetch`: the keyed
  renderer reads it through the product, else fetches the URL.
- Curve points on a phase clock are held to 0 to 1 (`rows.ts`).

## Codex round 2 (four MUST, one SHOULD, all fixed)

- Two engine type errors (a Blob part, the product's typed section
  names): fixed in the held patch, `tsc -b` clean.
- Untouched frames at one point that differ only in the moved fields
  made both keys ambiguous: a complete group (as many row keys at the
  point as frames there) matches in order; otherwise every light field
  the repair wrote narrows the candidates.
- An hour clock got phase curves and phase presets: curves and key
  light fill only a phase clock's row (the look clocks count phases).
- A gain the old step wrote with one `{id}` replaced kept its image
  missing: such a photo takes the whole legacy pair.
- The work moved off the shared checkout into a private clone so
  `ha-pine`'s 0.108.0 merge-back could land.

## Codex round 3 (three MUST, one SHOULD; the last round)

- Swapped keys at one point took each other's light by position: a key
  takes its place in the group only if its look still shows that
  frame's light, else the field narrowing decides.
- An authored photo with no legacy key could be written `undefined`
  files and refuse the whole row: the old-gain branch needs a legacy
  gain, and undefined fields are dropped.
- A row whose photo dome lost its `moon` drew before (engine fell back
  to the look's moon key): the repair now fills `moon` from the look
  when it names one of the dome's photos.
- Kept, said here: a key edited to drop a field its renderer draws
  (`far`, say) used to take that field from the look's preset; the new
  engine read refuses it by name ("key 0 lacks far"). No pinned row does
  this, the repair writes every field the presets hold, and a row that
  stands alone after the D step must say all of its light.
- Engine's old-pin test now checks the product section is untouched by
  value, so it holds once pins ship the filled row.
