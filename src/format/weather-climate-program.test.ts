/* oxlint-disable typescript/no-unsafe-type-assertion, eslint/id-length, typescript/explicit-function-return-type, typescript/no-non-null-assertion, typescript/prefer-readonly-parameter-types, unicorn/consistent-function-scoping -- HA9 fixtures: made-up rows read loosely, edited in place */
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { WeatherClimateSchema, weatherClimateRules } from './weather-climate.ts'

import type { ClimateContext, WeatherClimate } from './weather-climate.ts'

const PROGRAM = {
  file: 'behaviour/climate-program.json',
  hz: 10,
  registers: { nextBolt: 0, flash: 0 },
  inputs: { calm: 5 },
  steps: [
    {
      on: 'step',
      signal: 'values',
      random: false,
      observe: [
        ['u', 'u'],
        ['wet', 'channel.wet'],
        ['storm', 'state.storm'],
      ],
      write: [
        ['wet', 'channel.wet'],
        ['front', 'channel.front'],
      ],
      emit: [],
    },
    {
      on: 'beat',
      program: 'storm',
      signal: 'bolt',
      when: 'register.nextBolt',
      random: true,
      observe: [
        ['px', 'input.px'],
        ['calm', 'input.calm'],
        ['count', 'input.count'],
      ],
      probe: { x: 'input.px', z: 'input.pz', radius: 30 },
      write: [
        ['next', 'register.nextBolt'],
        ['phaseT', 'phaseT'],
      ],
      emit: [{ event: 'strike', when: 'x', fields: [['x', 'output.x']] }],
    },
  ],
}
const CLIMATE = {
  channels: [{ id: 'front', rest: 0, range: [0, 2] }],
  program: PROGRAM,
} as unknown as WeatherClimate
const CONTEXT: ClimateContext = {
  states: ['clear', 'storm'],
  weatherKeys: [],
  flags: [],
  strikes: [],
  tags: [],
  quests: undefined,
}

test('a climate program admits, and its states check against the row', (): void => {
  expect(safeParse(WeatherClimateSchema, CLIMATE).success).toBe(true)
  const row = { id: 'sky', climate: CLIMATE }
  expect(weatherClimateRules(row, CONTEXT)).toEqual([])
  expect(weatherClimateRules(row, { ...CONTEXT, states: ['clear'] })).toEqual([
    'world/weather sky climate program: storm is not a state of the row',
  ])
})

test('a program names only its registers, inputs and channels', (): void => {
  const refused = (change: (program: typeof PROGRAM) => void): boolean => {
    const program = structuredClone(PROGRAM)
    change(program)
    return !safeParse(WeatherClimateSchema, { ...CLIMATE, program }).success
  }
  expect(
    refused(p => {
      p.steps[1]!.write[0]![1] = 'register.lost'
    }),
  ).toBe(true)
  expect(
    refused(p => {
      p.steps[1]!.observe[1]![1] = 'input.lost'
    }),
  ).toBe(true)
  expect(
    refused(p => {
      p.steps[0]!.write[1]![1] = 'channel.lost'
    }),
  ).toBe(true)
  expect(
    refused(p => {
      p.steps[0]!.write[1]![1] = 'nowhere'
    }),
  ).toBe(true)
  expect(
    refused(p => {
      ;(p.steps[0] as { on: string }).on = 'sometimes'
    }),
  ).toBe(true)
  expect(
    refused(p => {
      p.hz = 0
    }),
  ).toBe(true)
  expect(
    refused(p => {
      p.file = ''
    }),
  ).toBe(true)
})
