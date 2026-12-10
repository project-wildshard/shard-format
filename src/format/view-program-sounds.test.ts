// oxlint-disable typescript/prefer-readonly-parameter-types -- a test: plain fixture records
import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { VIEW_SOUND } from './view-sound.ts'
import { ViewProgramSchema } from './viewProgram.ts'

/** A view program row with no outputs but the ones a test adds. */
function rows(extra: Record<string, unknown>): Record<string, unknown> {
  return {
    system: 'views.flock',
    budget: { pages: 1, ioBytes: 4096, fuel: 100_000, targetMs: 0.5 },
    samples: [{ kind: 'clock' }],
    channels: [],
    transforms: [],
    bounds: { translation: 0, scale: [1, 1], shear: 0 },
    ...extra,
  }
}

test('HA16: a view program declares the cues its frames may play', (): void => {
  const parsed = parse(
    ViewProgramSchema,
    rows({ sounds: { cues: ['cue.call', 'cue.wings'], capacity: 8 } }),
  )
  expect(parsed.sounds).toEqual({
    cues: ['cue.call', 'cue.wings'],
    capacity: 8,
  })
  expect(parse(ViewProgramSchema, rows({})).sounds).toBeUndefined()
  expect(VIEW_SOUND).toMatchObject({ op: 103, gainMax: 4 })
})

test('HA16: view sounds refuse no cue, a repeated cue, too many and an unknown field', (): void => {
  const many = Array.from(
    { length: 33 },
    (_unused, index): string => `cue.${String(index)}`,
  )
  for (const sounds of [
    { cues: [], capacity: 1 },
    { cues: ['cue.call', 'cue.call'], capacity: 1 },
    { cues: many, capacity: 1 },
    { cues: ['cue.call'], capacity: 0 },
    { cues: ['cue.call'], capacity: 17 },
    { cues: ['cue.call'], capacity: 1, follow: true },
    { cues: [''], capacity: 1 },
  ]) {
    expect(safeParse(ViewProgramSchema, rows({ sounds })).success).toBe(false)
  }
})
