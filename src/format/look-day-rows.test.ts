import { expect, test } from "vitest";

import { paintedLookRules } from "./paintedLook.ts";
import { toonDayRules } from "./toonLook.ts";

// HOST-AUDIT HA6 (G2, 0.110): a toon look may leave its day and its length to the first world/days row, which then
// carries a toon sky the toon dome draws.
const REFUSED = [
  "look/toon names no sky.day or sky.cycleSeconds, so the first world/days row carries a toon sky with its curves, a running phase clock with a sun and moon path, and one placed, lit mesh of seven-number rows (its cloud puffs)",
];
const PUFFS = { kind: "mesh", lit: true, placed: [[0, 1, 2, 3, 4, 5, 6]] };
const ROW = {
  units: "phase",
  path: { sun: {}, moon: {} },
  sky: {
    dome: { kind: "toon" },
    curves: { night: {}, fade: {} },
    objects: [PUFFS],
  },
};

test("HA6: a toon look with its own day needs no row", (): void => {
  const sections = new Map<string, unknown>([
    ["look/toon", { sky: { day: {}, cycleSeconds: 600 } }],
  ]);
  expect(toonDayRules(sections, [])).toEqual([]);
  expect(toonDayRules(new Map(), [])).toEqual([]);
  expect(toonDayRules(undefined, [])).toEqual([]);
});

test("HA6: a toon look without its day reads a toon row with curves", (): void => {
  for (const sky of [{}, { day: {} }, { cycleSeconds: 600 }]) {
    const sections = new Map<string, unknown>([["look/toon", { sky }]]);
    expect(toonDayRules(sections, [ROW])).toEqual([]);
    expect(toonDayRules(sections, [])).toEqual(REFUSED);
    expect(
      toonDayRules(sections, [
        { sky: { ...ROW.sky, dome: { kind: "photo" } } },
      ]),
    ).toEqual(REFUSED);
    expect(
      toonDayRules(sections, [{ sky: { dome: { kind: "toon" } } }]),
    ).toEqual(REFUSED);
    // what the toon dome cannot draw: an hour clock, a frozen rate, no moon, puffs that are not seven numbers
    for (const row of [
      { ...ROW, units: "hour" },
      { ...ROW, rate: 0 },
      { ...ROW, path: { sun: {} } },
      {
        ...ROW,
        sky: { ...ROW.sky, objects: [{ ...PUFFS, placed: [[0, 1]] }] },
      },
      { ...ROW, sky: { ...ROW.sky, objects: [PUFFS, PUFFS] } },
    ]) {
      expect(toonDayRules(sections, [row])).toEqual(REFUSED);
    }
  }
});

// HOST-AUDIT HA6, HA7 (0.110): a painted look may leave its clock to the first world/days row and its light to the
// look/look style's painted preset.
test("HA6, HA7: a painted look without its clock or light reads the row and the preset", (): void => {
  const look = { fog: {}, sun: {}, hold: true };
  const sections = (numbers: object): Map<string, unknown> =>
    new Map<string, unknown>([["look/painted", { look: numbers }]]);
  const painted = {
    preset: "painted",
    params: {
      bounce: [0, 0, 0],
      bounceLift: 0.2,
      rim: [1, 1, 1],
      floor: [0, 0, 0],
    },
  };
  expect(
    paintedLookRules(
      sections({ ...look, clock: {}, light: {} }),
      [],
      undefined,
    ),
  ).toEqual([]);
  expect(paintedLookRules(sections(look), [{ id: "day" }], painted)).toEqual(
    [],
  );
  expect(paintedLookRules(sections(look), [], { preset: "toon" })).toEqual([
    "look/painted names no look.clock, so world/days has a row",
    "look/painted names no look.light, so look/look style.lighting is the painted preset with the light's params (bounce, bounceLift, rim, floor)",
  ]);
  // a painted preset without the light's params cannot stand for it
  expect(
    paintedLookRules(sections(look), [{ id: "day" }], {
      preset: "painted",
      params: { rim: 1 },
    }),
  ).toHaveLength(1);
  expect(paintedLookRules(new Map(), [], undefined)).toEqual([]);
});
