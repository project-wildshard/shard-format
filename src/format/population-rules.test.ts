import { expect, test } from 'vitest'

import { channelsOf } from './population-rules.ts'

// HOST-AUDIT HA15: a camp's weather band reads the built-in five whether the sky is a states row or a program row.

test('a weather program row declares the built-in five', (): void => {
  const channels = channelsOf([{ id: 'sky', program: 'world/weather.json' }])
  expect([...channels.keys()]).toEqual([
    'overcast',
    'rain',
    'wet',
    'wind',
    'fog',
  ])
  expect(channels.get('rain')).toEqual([0, 1])
})

test('no weather row declares no channel', (): void => {
  expect(channelsOf([]).size).toBe(0)
})
