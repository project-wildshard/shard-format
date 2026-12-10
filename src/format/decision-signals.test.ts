import { expect, test } from 'vitest'

import { buildDecisionRegistries } from './decisionBindings.ts'

/** A file with these weather rows, nothing else. */
function weather(
  rows: readonly object[],
): ReadonlyMap<string, number> | undefined {
  const source = {
    creatures: { spawns: [], groups: [] },
    rows: { strikes: [], weather: rows },
    state: { shared: [] },
    quests: { flags: [], triggers: [] },
    audio: { cues: [] },
    targets: { interactions: [] },
    ledger: [],
    clientChannels: [],
    movers: [],
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a partial fixture: only the sections weather reads
  return buildDecisionRegistries(source as never, []).weather
}

/** A file with these mover ends and quest events, nothing else. */
function signals(
  ends: readonly string[],
  events?: readonly string[],
): ReadonlyMap<string, number> | undefined {
  const source = {
    creatures: { spawns: [], groups: [] },
    rows: { strikes: [], weather: [] },
    state: { shared: [] },
    quests: {
      flags: [],
      triggers: [],
      ...(events === undefined ? {} : { events }),
    },
    audio: { cues: [] },
    targets: { interactions: [] },
    ledger: [],
    clientChannels: [],
    movers: ends.map((id: string): object => ({ id, atEnd: 'stop' })),
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a partial fixture: only the sections signals read
  return buildDecisionRegistries(source as never, []).signals
}

test('HA19: quest events follow the movers’ ends in the signals catalogue, which keep their handles', (): void => {
  const before = signals(['z-end', 'b-end'])
  expect([...(before ?? [])]).toEqual([
    ['b-end', 1],
    ['z-end', 2],
  ])
  // Codex r1: an event sorting before a mover end never moves the end's handle
  expect([
    ...(signals(['z-end', 'b-end'], ['c-bell', 'a-event']) ?? []),
  ]).toEqual([
    ['b-end', 1],
    ['z-end', 2],
    ['a-event', 3],
    ['c-bell', 4],
  ])
  expect((): unknown => signals(['bell'], ['bell'])).toThrow(
    'Duplicate decision catalogue identity',
  )
})

/** Rows named by these ids. */
function states(ids: readonly string[]): object[] {
  return ids.map((id: string): object => ({ id }))
}

test('HA9: a weather row’s states, cells and strikes follow the rows in the weather catalogue', (): void => {
  expect([
    ...(weather([{ id: 'sky' }, { id: 'old', program: 'x' }]) ?? []),
  ]).toEqual([
    ['old', 1],
    ['sky', 2],
  ])
  const rows = [
    {
      id: 'sky',
      states: states(['storm', 'clear']),
      climate: { cells: states(['ridge']), strikes: states(['bolt']) },
    },
    { id: 'old', program: 'x' },
    { id: 'mist', states: states(['clear', 'sky']) },
  ]
  // The rows keep their handles; a name two rows share (clear) or a row's own (sky) is one handle
  expect([...(weather(rows) ?? [])]).toEqual([
    ['mist', 1],
    ['old', 2],
    ['sky', 3],
    ['bolt', 4],
    ['clear', 5],
    ['ridge', 6],
    ['storm', 7],
  ])
})

// HOST-AUDIT HA15: a camp is its bodies' spawn group, named after the actors and groups, which keep their handles
test('a row names a camp among its spawns, after every actor and group', () => {
  const source = {
    creatures: {
      spawns: [{ id: 'wolf' }],
      groups: [{ id: 'pack', members: ['wolf'] }],
      camps: [{ id: 'herd.b' }, { id: 'herd.a' }],
    },
    rows: { strikes: [], weather: [] },
    state: { shared: [] },
    quests: { flags: [], triggers: [] },
    audio: { cues: [] },
    targets: { interactions: [] },
    ledger: [],
    clientChannels: [],
    movers: [],
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a partial fixture: only the sections spawns read
  const spawns = buildDecisionRegistries(source as never, []).spawns
  expect([...(spawns ?? [])]).toEqual([
    ['pack', 1],
    ['wolf', 2],
    ['herd.a', 3],
    ['herd.b', 4],
  ])
})

test('a camp named as an actor or a declared group is refused, never a shared handle', () => {
  const source = (camps: readonly object[]): never => ({
    creatures: { spawns: [{ id: 'wolf' }], groups: [{ id: 'pack', members: ['wolf'] }], camps },
    rows: { strikes: [], weather: [] }, state: { shared: [] }, quests: { flags: [], triggers: [] }, audio: { cues: [] },
    targets: { interactions: [] }, ledger: [], clientChannels: [], movers: [],
  }) as never
  expect(() => buildDecisionRegistries(source([{ id: 'pack' }]), [])).toThrow('Camp pack shares')
  expect(() => buildDecisionRegistries(source([{ id: 'wolf' }]), [])).toThrow('Camp wolf shares')
})
