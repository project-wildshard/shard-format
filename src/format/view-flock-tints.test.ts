// oxlint-disable typescript/prefer-readonly-parameter-types -- a test: plain fixture records
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { WorldAssemblyStageSchema } from './worldAssembly.ts'

/** A wheeling school's flock row. */
const ROWS: unknown = JSON.parse(
  '{"seed":61789,"count":28,"scale":1.25,"foot":0,"wingbeat":"fin","flight":{"wave":0,"amplitude":0,"pitch":1,"pitchRate":4,"bank":-0.08,"bankLimit":0.3,"bankRate":3},"wingbeats":{"fin":{"phase":[1,1],"amplitude":0,"foldPhase":0,"foldAmplitude":0,"rest":[0,0],"rates":[1,1],"glide":[1,1],"beats":[1,1]}},"perch":null,"guide":null,"call":null,"scavenge":null,"visit":null,"channels":[["flap","fold","head","legs"],null],"attributes":["aAnim",null],"system":{"id":"world.school","after":[],"before":[]},"wheeling":{"centre":{"x":10,"z":-20},"radius":7,"loops":[[0,0]],"loopRadius":[1,1],"speed":[1.9,2.4],"altitude":[-1,-1],"bodyScale":[0.8,1.2],"bodyAltitude":[-0.4,0.4],"perchAfter":[1,1],"bank":-0.08,"wheel":{"xAmplitude":0.09,"xFrequency":2.3,"zScale":0.8,"zAmplitude":0.07,"zFrequency":1.7,"altitudeFrequency":1.3,"altitudeAmplitude":0,"detailFrequency":1.3,"detailAmplitude":0.5}}}',
)

/** An ambient-flock stage over a fixed draw slot, with the draw fields a test adds. */
function stage(draw: Record<string, unknown>): Record<string, unknown> {
  return {
    kind: 'ambient-flock',
    id: 'school',
    label: 'School',
    rows: ROWS,
    draw: { slot: 'fish', look: 'still', castShadow: false, ...draw },
    perches: [],
  }
}

test('HA16: an ambient flock draw may colour its first copies in order, one tint per copy at most', (): void => {
  expect(safeParse(WorldAssemblyStageSchema, stage({})).success).toBe(true)
  expect(
    safeParse(
      WorldAssemblyStageSchema,
      stage({ tints: [0, 16_777_215, 13_421_772] }),
    ).success,
  ).toBe(true)
  for (const tints of [
    [-1],
    [16_777_216],
    [0.5],
    Array.from({ length: 4097 }, (): number => 0),
  ]) {
    expect(safeParse(WorldAssemblyStageSchema, stage({ tints })).success).toBe(
      false,
    )
  }
})
