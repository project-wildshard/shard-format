// HOST-AUDIT HA16: an attached world-scene step and a view program's wider channel bank
import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ViewProgramSchema } from './viewProgram.ts'
import { WorldScenesSchema } from './worldScenes.ts'

const MOST_CHANNELS = 512

function sceneSteps(step: Readonly<Record<string, unknown>>): unknown {
  return {
    version: 1,
    libraries: [],
    materials: [],
    steps: [{ id: 'fixture', scene: 'scenes/fixture.json', ...step }],
  }
}
function program(channels: number): unknown {
  return {
    system: 'fixture',
    budget: { pages: 2, ioBytes: 65_536, fuel: 1_000_000, targetMs: 2 },
    samples: [{ kind: 'clock' }],
    transforms: [],
    bounds: { translation: 600, scale: [0, 4], shear: 0.2 },
    channels: Array.from(
      { length: channels },
      (_row: unknown, at: number): unknown => ({
        kind: 'look',
        look: 'fixture-look',
        param: `p${String(at)}`,
      }),
    ),
  }
}

test('a world-scene step may be attached, never on an explorer-only step', (): void => {
  expect(
    parse(WorldScenesSchema, sceneSteps({ attach: true })).steps[0]?.attach,
  ).toBe(true)
  expect(
    safeParse(WorldScenesSchema, sceneSteps({ attach: false })).success,
  ).toBe(false)
  expect(
    safeParse(WorldScenesSchema, sceneSteps({ attach: true, load: 'explorer' }))
      .success,
  ).toBe(false)
})

test('a view program lands up to 512 channels', (): void => {
  expect(safeParse(ViewProgramSchema, program(MOST_CHANNELS)).success).toBe(
    true,
  )
  expect(safeParse(ViewProgramSchema, program(MOST_CHANNELS + 1)).success).toBe(
    false,
  )
})
