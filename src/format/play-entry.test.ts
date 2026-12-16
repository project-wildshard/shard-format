// HOST-AUDIT HA20 (lane ha20, 0.118): the play's entry with no stealth in it. The parts `stealth.entry` still owned with
// the senses carrying stealth (the timed owners taking the play's animals, the ride's entry, a shot's landing) are a
// generic row: no bow, melee, sneak frame or stealth owner.
import { expect, test } from 'vitest'

import { parseClientPlan } from './clientPlan.ts'

const row = {
  kind: 'play.entry',
  claims: 'orchard.claims',
  ride: 'orchard.mount',
  animals: ['orchard.night'],
  landing: { exclusion: 4.5 },
  debug: 'orchard.ride',
}

test('a play entry reads as written, its debug name optional', (): void => {
  expect(parseClientPlan({ version: 1, features: [row] }).features).toEqual([
    row,
  ])
  const { debug, ...plain } = row
  expect(debug).toBe('orchard.ride')
  expect(
    parseClientPlan({ version: 1, features: [{ ...plain, animals: [] }] })
      .features,
  ).toEqual([{ ...plain, animals: [] }])
})

test('a play entry refuses stealth fields, a long list and a negative exclusion', (): void => {
  for (const input of [
    { ...row, bow: 'bow' },
    { ...row, night: 'orchard.night' },
    { ...row, landing: { exclusion: -1 } },
    { ...row, landing: {} },
    {
      ...row,
      animals: Array.from(
        { length: 17 },
        (_unused, index): string => `night${index}`,
      ),
    },
  ]) {
    expect((): unknown =>
      parseClientPlan({ version: 1, features: [input] }),
    ).toThrow()
  }
})
