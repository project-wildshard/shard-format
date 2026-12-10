/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- HA6 fixture: the step's own made-up JSON, compared whole */
import { expect, test } from 'vitest'

import { heldDay } from './format-migration-day-held.ts'
import { daySky } from './format-migration-day.ts'
import { FORMAT_MIGRATIONS, chainIdOf } from './format-migrations.ts'
import { validationSourceBytes } from './validationReceipt.ts'

import type { MigratingShard } from './format-migrations.ts'

// HOST-AUDIT HA6 (0.110): the running row the old ha6-day-sky gave a held painted clock becomes fixed.
const clock = {
  units: 'hour',
  start: 17.5,
  schedule: [{ phase: 'day', from: 0, to: 24, minutes: 1440 }],
  sun: { maxElevation: 20, azimuthOffset: 300 },
  fixed: { midday: 12, golden: 17.5, sunset: 18.5, night: 0 },
  presets: { dawn: 6, noon: 12, dusk: 17.5, night: 0 },
}
/** What ha6-day-sky wrote for this clock before 0.110: a running row. */
const running = {
  ...clock,
  id: 'day',
  sun: { maxElevation: 20, azimuthOffset: -60 },
}

function shardOf(sections: Readonly<Record<string, unknown>>): MigratingShard {
  return {
    index: {},
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

/** A hex digest stand-in: the chain id only needs to tell two step lists apart. */
function hexOf(bytes: Readonly<Uint8Array>): string {
  return Buffer.from(bytes).toString('hex')
}

function daysOf(shard: Readonly<MigratingShard>): unknown[] {
  return (shard.sections.get('world/days') as { rows: { days: unknown[] } })
    .rows.days
}

test('HA6 0.110: a held clock repaired at 0.109 gets its row fixed', (): void => {
  const shard = shardOf({
    'world/days': { rows: { days: [running] } },
    'look/painted': { look: { clock, hold: true } },
  })
  // The old step does not run again: world/days is filled.
  expect(daySky.repairs?.(shard)).toBe(false)
  expect(heldDay.repairs?.(shard)).toBe(true)
  heldDay.apply(shard)
  expect(daysOf(shard)).toEqual([{ ...running, mode: 'fixed' }])
  expect(heldDay.repairs?.(shard)).toBe(false)
  // The same as ha6-day-sky writes from 0.110 on a fresh file.
  const fresh = shardOf({
    'world/days': { rows: { days: [] } },
    'look/painted': { look: { clock, hold: true } },
  })
  daySky.apply(fresh)
  expect(heldDay.repairs?.(fresh)).toBe(false)
  expect(validationSourceBytes(daysOf(fresh))).toEqual(
    validationSourceBytes(daysOf(shard)),
  )
})

test('HA6 0.110: a row the look does not hold, or the author changed, stays', (): void => {
  const unheld = shardOf({
    'world/days': { rows: { days: [running] } },
    'look/painted': { look: { clock } },
  })
  expect(heldDay.repairs?.(unheld)).toBe(false)
  const changed = shardOf({
    'world/days': { rows: { days: [{ ...running, start: 6 }] } },
    'look/painted': { look: { clock, hold: true } },
  })
  expect(heldDay.repairs?.(changed)).toBe(false)
  heldDay.apply(changed)
  expect(daysOf(changed)).toEqual([{ ...running, start: 6 }])
  const moded = shardOf({
    'world/days': { rows: { days: [{ ...running, mode: 'running' }] } },
    'look/painted': { look: { clock, hold: true } },
  })
  expect(heldDay.repairs?.(moded)).toBe(false)
})

test('HA6 0.110: only the lone row the old step wrote for a held painted clock', (): void => {
  // The old step wrote only into an empty list: a second row means the author wrote these.
  const two = shardOf({
    'world/days': { rows: { days: [{ ...running, id: 'other' }, running] } },
    'look/painted': { look: { clock, hold: true } },
  })
  expect(heldDay.repairs?.(two)).toBe(false)
  // The old step read a keyed sky before the painted clock: that row is not the painted one's.
  const keyed = shardOf({
    'world/days': { rows: { days: [running] } },
    'look/keyed-sky': { units: 'hour' },
    'look/painted': { look: { clock, hold: true } },
  })
  expect(heldDay.repairs?.(keyed)).toBe(false)
  // The old step kept the clock's own mode: a held clock that also says running gets fixed, as fresh.
  const runningClock = { ...clock, mode: 'running' }
  const said = shardOf({
    'world/days': { rows: { days: [{ ...running, mode: 'running' }] } },
    'look/painted': { look: { clock: runningClock, hold: true } },
  })
  heldDay.apply(said)
  expect(daysOf(said)).toEqual([{ ...running, mode: 'fixed' }])
  const noRows = shardOf({ 'look/painted': { look: { clock, hold: true } } })
  expect(heldDay.repairs?.(noRows)).toBe(false)
})

test('HA6 0.110: the held-clock step is its own chain step, after ha6-day-sky', (): void => {
  const ids = FORMAT_MIGRATIONS.map(
    (step: Readonly<{ id: string }>): string => step.id,
  )
  expect(ids.indexOf('ha6-held-day')).toBe(ids.indexOf('ha6-day-sky') + 1)
  const without = FORMAT_MIGRATIONS.filter(
    (step: Readonly<{ id: string }>): boolean => step.id !== 'ha6-held-day',
  )
  expect(chainIdOf(FORMAT_MIGRATIONS, hexOf)).not.toBe(
    chainIdOf(without, hexOf),
  )
})
