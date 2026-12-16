// oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, eslint/max-statements, eslint/max-lines, unicorn/no-null -- a test: fixtures and copies, read as one table per row; a null panel is the schema's own
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { encounterFightRules } from './boss-arena.ts'
import {
  BRAIN_ENTRIES,
  BRAIN_FIELDS,
  BRAIN_VERBS,
  brainChannels,
  brainEntries,
  brainFields,
  brainFrame,
  SCRIPT_FIELDS,
} from './encounter-brain.ts'
import { EncountersSchema, encounterRules } from './encounters.ts'
import { returnProjectionV2Layout } from './returnProjectionV2.ts'

import type { EncounterFightContext } from './boss-arena.ts'

type Json = Record<string, unknown>

const PHASE: Json = {
  at: 1,
  name: 'one',
  caption: 'It wakes',
  speed: 3,
  stopDistance: 2,
  turnRate: 4,
}
const BRAIN: Json = {
  program: 'fight-law',
  think: 0.1,
  memory: [
    { field: 'mode', initial: 0 },
    { field: 'comboCd', initial: 1.5 },
  ],
  verbs: 12,
  marks: ['act', 'strike'],
  views: ['boss.glow', 'hazard.sweep'],
  lines: ['It roars.'],
  strikes: ['cut-a', 'cut-b'],
}
const FLOOR: Json = {
  at: [0, 0, 0],
  half: 9,
  cells: 48,
  material: 'sand',
  publish: 15,
  raised: [
    { shape: 'box', at: [0, -3], half: [1.2, 2], height: 0.6 },
    { shape: 'log', from: [-4, 2], to: [-1, 5], radius: 0.3 },
  ],
}
const RING: Json = {
  id: 'ring',
  shape: 'ring',
  drive: 'brain',
  strike: 'shock',
  band: 0.6,
  jump: 0.8,
  push: { speed: 9, seconds: 0.25 },
  once: true,
  damage: 18,
}
const SWEEP: Json = {
  id: 'sweep',
  shape: 'disc',
  drive: 'brain',
  strike: 'beam',
  every: 0.5,
  damage: 12,
}
const POUR: Json = {
  id: 'pour',
  shape: 'disc',
  drive: 'brain',
  strike: 'grit',
  chance: 2.5,
  damage: 6,
}
const FIGHT: Json = {
  id: 'king',
  entity: 'king-body',
  kind: 'boss',
  panel: null,
  name: 'King',
  title: 'The King',
  retry: 'Try again',
  start: 'spawned',
  arena: { at: [0, 0, 0], radius: 12, reset: 'left' },
  intro: 4.2,
  introShort: 1.4,
  phases: [PHASE, { ...PHASE, at: 0.6, name: 'two' }],
  hazards: [RING, SWEEP, POUR],
  brain: BRAIN,
  floor: FLOOR,
}
const CONTEXT: EncounterFightContext = {
  strikes: new Set(['cut-a', 'cut-b', 'shock', 'beam', 'grit']),
  movers: new Set(),
  pages: undefined,
  tags: undefined,
  points: undefined,
  volumeTags: undefined,
  windup: undefined,
  bound: undefined,
}

function parses(row: Json): boolean {
  return safeParse(EncountersSchema, [row]).success
}
function brain(extra: Json): Json {
  return { ...FIGHT, brain: { ...BRAIN, ...extra } }
}
function floor(extra: Json): Json {
  return { ...FIGHT, floor: { ...FLOOR, ...extra } }
}
function withHazard(hazard: Json): Json {
  return { ...FIGHT, hazards: [hazard] }
}
function programRules(program: unknown): string[] {
  const programs = new Map<string, unknown>()
  if (program !== null) {
    programs.set('fight-law', program)
  }
  return encounterFightRules([FIGHT as never], {
    ...CONTEXT,
    programs: programs as never,
  })
}
function slotName(_none: unknown, index: number): string {
  return `s${String(index)}`
}
function sized(slots: number): Json {
  const memory = Array.from({ length: slots }, slotName).map(
    (field: string): Json => ({ field, initial: 0 }),
  )
  const marks = Array.from({ length: 32 }, slotName)
  return { ...BRAIN, verbs: 24, marks, memory }
}

test('HA18 (0.113): an encounter takes an in-step brain, a deformable floor and driven hazards', (): void => {
  expect(parses(FIGHT)).toBe(true)
  expect(encounterFightRules([FIGHT as never], CONTEXT)).toEqual([])
  const { brain: _brain, floor: _floor, hazards: _hazards, ...plain } = FIGHT
  expect(parses(plain)).toBe(true)
  expect(parses({ ...FIGHT, hazards: undefined })).toBe(false)
  const { hazards: _drop, ...noHazards } = FIGHT
  expect(parses(noHazards)).toBe(true)
  const { raised: _raised, ...flatFloor } = FLOOR
  expect(parses({ ...FIGHT, floor: flatFloor })).toBe(true)
  expect(parses({ ...FIGHT, brain: { ...BRAIN, think: 1 / 60 } })).toBe(true)
})

test('HA18 (0.113) named breaks: a driven hazard holds together', (): void => {
  const { brain: _brain, ...brainless } = FIGHT
  // Only a fight with a brain has driven hazards
  expect(parses(brainless)).toBe(false)
  // A phase never starts a driven hazard: its brain places it
  expect(
    parses({
      ...FIGHT,
      phases: [PHASE, { ...PHASE, at: 0.6, name: 'two', hazards: ['ring'] }],
    }),
  ).toBe(false)
  // The brain places it: no at, radius, inner, tags or lasts
  expect(parses(withHazard({ ...SWEEP, at: [0, 0, 0] }))).toBe(false)
  expect(parses(withHazard({ ...SWEEP, radius: 2 }))).toBe(false)
  expect(parses(withHazard({ ...SWEEP, lasts: 4 }))).toBe(false)
  expect(parses(withHazard({ ...RING, inner: 1 }))).toBe(false)
  expect(parses(withHazard({ ...SWEEP, shape: 'volume', tags: ['pit'] }))).toBe(
    false,
  )
  // It names its damage
  const { damage: _damage, ...harmless } = POUR
  expect(parses(withHazard(harmless))).toBe(false)
  // A ring has its band, a disc none
  const { band: _band, ...bandless } = RING
  expect(parses(withHazard(bandless))).toBe(false)
  expect(parses(withHazard({ ...SWEEP, band: 1 }))).toBe(false)
  // Exactly one contact rule
  expect(parses(withHazard({ ...RING, every: 1 }))).toBe(false)
  expect(parses(withHazard({ ...POUR, once: true }))).toBe(false)
  const { chance: _chance, ...ruleless } = POUR
  expect(parses(withHazard(ruleless))).toBe(false)
  expect(parses(withHazard({ ...RING, drive: 'phase' }))).toBe(false)
})

test('HA18 (0.113) named breaks: a clocked hazard keeps its every and takes no driven field', (): void => {
  const clocked: Json = {
    id: 'fire',
    shape: 'disc',
    at: [0, 0, 0],
    radius: 3,
    strike: 'shock',
    every: 2,
  }
  const { brain: _brain, floor: _floor, ...plain } = withHazard(clocked)
  expect(parses(plain)).toBe(true)
  const { every: _every, ...everyless } = clocked
  expect(parses({ ...plain, hazards: [everyless] })).toBe(false)
  for (const extra of [
    { jump: 1 },
    { push: { speed: 2, seconds: 0.2 } },
    { once: true },
    { chance: 1 },
    { damage: 3 },
  ]) {
    expect(parses({ ...plain, hazards: [{ ...clocked, ...extra }] })).toBe(
      false,
    )
  }
})

test('HA18 (0.113) named breaks: a brain and a floor hold together', (): void => {
  expect(parses(brain({ think: 0.105 }))).toBe(false)
  expect(parses(brain({ think: 0 }))).toBe(false)
  expect(parses(brain({ memory: [] }))).toBe(false)
  expect(
    parses(
      brain({
        memory: [
          { field: 'mode', initial: 0 },
          { field: 'mode', initial: 1 },
        ],
      }),
    ),
  ).toBe(false)
  expect(parses(brain({ marks: ['act', 'act'] }))).toBe(false)
  expect(parses(brain({ views: ['glow', 'glow'] }))).toBe(false)
  expect(parses(brain({ verbs: 0 }))).toBe(false)
  expect(parses(brain({ verbs: 25 }))).toBe(false)
  expect(parses(brain({ program: '' }))).toBe(false)
  expect(parses(brain({ extra: 1 }))).toBe(false)
  expect(parses(floor({ cells: 1 }))).toBe(false)
  expect(parses(floor({ cells: 257 }))).toBe(false)
  expect(parses(floor({ cells: 4.5 }))).toBe(false)
  expect(parses(floor({ raised: [] }))).toBe(false)
  expect(
    parses(
      floor({
        raised: [{ shape: 'log', from: [1, 1], to: [1, 1], radius: 0.3 }],
      }),
    ),
  ).toBe(false)
  expect(
    parses(floor({ raised: [{ shape: 'box', at: [0, 0], half: [1, 1] }] })),
  ).toBe(false)
  // A log may lie sunk into the floor, less than its radius
  const log = { shape: 'log', from: [0, 0], to: [2, 0], radius: 0.3 }
  expect(parses(floor({ raised: [{ ...log, sink: 0.02 }] }))).toBe(true)
  expect(parses(floor({ raised: [{ ...log, sink: 0.3 }] }))).toBe(false)
  expect(parses(floor({ raised: [{ ...log, sink: -0.01 }] }))).toBe(false)
})

test('HA18 (0.113): a brain names declared strike rows', (): void => {
  const context: EncounterFightContext = {
    ...CONTEXT,
    strikes: new Set(['shock', 'beam', 'grit', 'cut-a']),
  }
  expect(encounterFightRules([FIGHT as never], context)).toEqual([
    'encounter king brain strike cut-b',
  ])
})

test("HA18 (0.118, lane pine-elites-4): a script brain's strikes are its guest's own, not the file's rows", (): void => {
  // Pine's elites: `charge`, `roar` are the spawn-script program's strikes (inline rows), which the engine resolves
  const context: EncounterFightContext = {
    ...CONTEXT,
    strikes: new Set(['shock']),
  }
  const scripted = {
    ...(FIGHT['brain'] as object),
    elite: true,
    script: { bank: 'guest' },
  }
  expect(
    encounterFightRules(
      [{ ...FIGHT, brain: scripted } as never],
      context,
    ).filter((error: string): boolean => error.includes('brain strike')),
  ).toEqual([])
  // Named break: without the piece, the same strikes must be rows
  expect(
    encounterFightRules([FIGHT as never], context).filter(
      (error: string): boolean => error.includes('brain strike'),
    ).length,
  ).toBeGreaterThan(0)
})

test('HA18 (0.113): a brain names a v2 project module compiled to its frame', (): void => {
  const frame = brainFrame(BRAIN as never)
  const { bytes } = returnProjectionV2Layout(
    frame.fields.length,
    1,
    frame.outputCapacity,
  )
  const row = {
    id: 'fight-law',
    abi: 2,
    lane: 'project',
    pages: 1,
    ioBytes: bytes,
  }
  expect(programRules(row)).toEqual([])
  expect(programRules(null)).toEqual([
    'encounter king brain program fight-law is a declared return script',
  ])
  expect(programRules({ ...row, lane: 'decide' })).toEqual([
    'encounter king brain program is a v2 project module',
  ])
  expect(programRules({ ...row, ioBytes: bytes + 64 })).toEqual([
    "encounter king brain program is compiled to its brain's frame",
  ])
})

test('HA18 (0.113): the brain ABI ids are distinct and fit the projection frame', (): void => {
  for (const table of [BRAIN_ENTRIES, BRAIN_VERBS]) {
    const ids = Object.values(table)
    expect(new Set(ids).size).toBe(ids.length)
  }
  expect(new Set(BRAIN_FIELDS).size).toBe(BRAIN_FIELDS.length)
  const fits = sized(100) as never
  for (const names of [brainFields(fits), brainChannels(fits)]) {
    expect(new Set(names).size).toBe(names.length)
    expect(names.length).toBeLessThanOrEqual(256)
  }
  const roomy = brain(sized(100))
  const crowded = brain(sized(128))
  expect(parses(roomy)).toBe(true)
  // 128 memory slots and 24 verbs name 272 channels: past the frame
  expect(parses(crowded)).toBe(false)
  expect(Math.max(...Object.values(BRAIN_VERBS))).toBeLessThan(100)
})

test("HA18 (0.113): a brain that shares its module names the module's other names", (): void => {
  const shares = {
    fields: ['dt', 'playerX', 'queue'],
    channels: ['attempts'],
    signals: ['begin', 'admit'],
    outputCapacity: 96,
  }
  const frame = brainFrame({ ...BRAIN, shares } as never)
  const own = brainFrame(BRAIN as never)
  // A name both read is one field
  expect(frame.fields).toEqual([...own.fields, 'queue'])
  expect(frame.channels).toEqual([...own.channels, 'attempts'])
  expect(frame.signals).toEqual([...own.signals, 'admit'])
  expect(frame.outputCapacity).toBe(96)
  expect(parses(brain({ shares }))).toBe(true)
  expect(parses(brain({ shares: { ...shares, outputCapacity: 8 } }))).toBe(
    false,
  )
  const crowded = Array.from({ length: 256 }, slotName)
  expect(parses(brain({ shares: { ...shares, fields: crowded } }))).toBe(false)
  const { bytes } = returnProjectionV2Layout(frame.fields.length, 1, 96)
  const row = { abi: 2, lane: 'project', pages: 1, ioBytes: bytes }
  const shared = { ...FIGHT, brain: { ...BRAIN, shares } }
  const rules = (ioBytes: number): string[] =>
    encounterFightRules([shared as never], {
      ...CONTEXT,
      programs: new Map([['fight-law', { ...row, ioBytes }]]),
    })
  expect(rules(bytes)).toEqual([])
  expect(rules(own.fields.length)).toEqual([
    "encounter king brain program is compiled to its brain's frame",
  ])
})

test('HA18 (0.113): a brain-run encounter may name a runtime boss spawn', (): void => {
  const row = { ...FIGHT, entity: 'room-king', panel: null } as never
  expect(
    encounterRules([row], [], { panels: [], bossSpawns: ['room-king'] }),
  ).toEqual([])
  expect(encounterRules([row], [], { panels: [] })).toEqual([
    'declared encounter actor',
  ])
  // Without a brain, a runtime boss spawn is no encounter actor
  const { brain: _brain, hazards: _hazards, ...plain } = FIGHT
  expect(
    encounterRules(
      [{ ...plain, entity: 'room-king', panel: null } as never],
      [],
      { panels: [], bossSpawns: ['room-king'] },
    ),
  ).toEqual(['declared encounter actor'])
})

test('HA18 (0.115, lane elites): a wind brain names no declared actor (the elite roster stands its body)', (): void => {
  const row = {
    ...FIGHT,
    entity: 'qyran',
    panel: null,
    brain: { ...BRAIN, wind: true },
  } as never
  expect(encounterRules([row], [], { panels: [] })).toEqual([])
  const { wind: _wind, ...still } = BRAIN as { wind?: true }
  expect(
    encounterRules(
      [{ ...FIGHT, entity: 'qyran', panel: null, brain: still } as never],
      [],
      { panels: [] },
    ),
  ).toEqual(['declared encounter actor'])
})

test('HA18 (0.116, lane elites-2): an elite brain names no declared actor (the elite roster stands its body)', (): void => {
  const row = {
    ...FIGHT,
    entity: 'aqbars',
    panel: null,
    brain: { ...BRAIN, elite: true },
  } as never
  expect(safeParse(EncountersSchema, [row]).success).toBe(true)
  expect(encounterRules([row], [], { panels: [] })).toEqual([])
  expect(
    encounterRules(
      [{ ...FIGHT, entity: 'aqbars', panel: null, brain: BRAIN } as never],
      [],
      { panels: [] },
    ),
  ).toEqual(['declared encounter actor'])
  // The piece adds no field: an elite brain's frame is its plain brain's
  expect(brainFields({ ...BRAIN, elite: true } as never)).toEqual(
    brainFields(BRAIN as never),
  )
})

test("HA18 (0.116, lane elites-2): a pouncer steers by the host's path and stands over its ground", (): void => {
  // Its numbers: [x, z, every, speed, turn] and [metres, ease], after every earlier verb
  expect(BRAIN_VERBS.path).toBe(58)
  expect(BRAIN_VERBS.offset).toBe(59)
  expect(Object.values(BRAIN_VERBS)).toEqual(
    Array.from(
      { length: 59 },
      (_unused: unknown, index: number): number => index + 1,
    ),
  )
})

// HA18 (0.114, the Titan): the pieces a fight whose body is no creature needs, each additive
const TITAN_PIECES: Json = {
  body: {
    kind: 'posed',
    specimen: 'storm-titan',
    pose: ['bend', 'raise', 'castL', 'rise', 'kneel'],
    hp: 2600,
    closed: 1.2,
    open: 2.4,
    lock: 90,
  },
  track: 3,
  mount: true,
  weather: { strike: 'lightning', clearing: 'clearing' },
  field: { rows: 'world/meadow.json', program: 'nalati.pasture.projection' },
  movers: {
    rows: 'combat/titan-fight.json',
    program: 'nalati.pasture.projection',
    count: 3,
  },
  prompt: { labels: ['Tie the strip', 'Tie it on foot', 'Tie it quiet'] },
}

test('HA18 (0.114): a brain takes a posed body, tracked adds, mount, weather, a field, movers and a prompt', (): void => {
  expect(parses(brain(TITAN_PIECES))).toBe(true)
  const frame = brainFrame({ ...BRAIN, ...TITAN_PIECES } as never)
  const own = brainFrame(BRAIN as never)
  // The pieces' fields come after the add slots: a brain without them keeps its frame (the King's module)
  expect(frame.fields.slice(0, own.fields.length)).toEqual(own.fields)
  // Mount, weather (storm, its flash), the threshold's encounter state, then the tracked adds' positions
  expect(frame.fields.slice(own.fields.length, own.fields.length + 6)).toEqual([
    'mounted',
    'storm',
    'flash',
    'boss',
    'add.0.x',
    'add.0.z',
  ])
  expect(frame.fields.length).toBe(own.fields.length + 4 + 6)
  expect(frame.signals).toEqual([...own.signals, 'tie', 'seal'])
  expect(own.signals).not.toContain('tie')
  expect(own.signals).not.toContain('seal')
  expect(brainEntries(BRAIN as never)).toEqual(own.signals)
  expect(frame.channels).toEqual(own.channels)
})

test('HA18 (0.114) named breaks: the pieces hold together', (): void => {
  const body = TITAN_PIECES['body'] as Json
  for (const extra of [
    { body: { ...body, kind: 'creature' } },
    { body: { ...body, closed: 0 } },
    { body: { ...body, pose: ['bend', 'bend'] } },
    { track: true },
    { track: 0 },
    { track: 17 },
    { mount: 1 },
    { weather: { strike: 'lightning' } },
    { field: { rows: 'world/meadow.json' } },
    { movers: { rows: 'x', program: 'y', count: 0 } },
    { movers: { rows: 'x', program: 'y', count: 17 } },
    { prompt: { labels: [] } },
  ]) {
    expect(parses(brain(extra))).toBe(false)
  }
})

test("HA18 (0.114): the Titan's memory fits: 171 slots, 3 tracked adds, mount, weather and 14 verbs", (): void => {
  // Counted from Nalati's built rows (engine titanLawBrain): life 40, clocks 66, support 1, 3 riders x 8, gate 9, the
  // accumulators among them, pose 7, looks 4, spear 3, fire and boundary 4, and 6 slots an update carries across its
  // `again` rounds
  const memory = Array.from({ length: 171 }, slotName).map(
    (field: string): Json => ({ field, initial: 0 }),
  )
  const titan = { ...TITAN_PIECES, memory, marks: [], verbs: 14 }
  expect(parses(brain(titan))).toBe(true)
  const frame = brainFrame({ ...BRAIN, ...titan } as never)
  expect(frame.fields.length).toBe(171 + BRAIN_FIELDS.length + 32 + 4 + 6)
  expect(frame.fields.length).toBeLessThanOrEqual(256)
  expect(frame.channels.length).toBe(171 + 14 * 6)
  // One more verb is past the frame's channels, and so are all sixteen add slots' positions
  expect(parses(brain({ ...titan, verbs: 15 }))).toBe(false)
  expect(parses(brain({ ...titan, track: 16 }))).toBe(false)
  // The memory's cap is 192 slots
  const over = Array.from({ length: 193 }, slotName).map(
    (field: string): Json => ({ field, initial: 0 }),
  )
  expect(parses(brain({ memory: over, verbs: 1, marks: [] }))).toBe(false)
  expect(Math.max(...Object.values(BRAIN_VERBS))).toBeGreaterThanOrEqual(49)
  expect(BRAIN_VERBS.arm).toBe(49)
  expect(BRAIN_ENTRIES.tie).toBe(12)
  expect(BRAIN_ENTRIES.seal).toBe(13)
})

test('HA18 (0.114): a brain may ask the host the ground under a point', (): void => {
  // The Titan's law reads the ground under the spear's point and a charging rider: `ground` declares the
  // projection's ground-height queries, which the owner host serves; no field, channel or signal is spent
  expect(parses(brain({ ground: true }))).toBe(true)
  expect(parses(brain({ ground: false }))).toBe(false)
  expect(parses(brain({ ground: 1 }))).toBe(false)
  const own = brainFrame(BRAIN as never)
  const asks = brainFrame({ ...BRAIN, ground: true } as never)
  expect(own.queries).toBeUndefined()
  expect(asks.queries).toEqual(['groundHeight'])
  expect({ ...asks, queries: undefined }).toEqual({
    ...own,
    queries: undefined,
  })
  // The queries' banks are in the frame's I/O bytes: a module compiled with them is the brain's only when it asks
  const plain = returnProjectionV2Layout(
    own.fields.length,
    1,
    own.outputCapacity,
  ).bytes
  const ground = returnProjectionV2Layout(
    own.fields.length,
    1,
    own.outputCapacity,
    undefined,
    ['groundHeight'],
  ).bytes
  expect(ground).toBeGreaterThan(plain)
  const row = {
    id: 'fight-law',
    abi: 2,
    lane: 'project',
    pages: 1,
    ioBytes: ground,
  }
  const rules = (fight: Json): string[] =>
    encounterFightRules([fight as never], {
      ...CONTEXT,
      programs: new Map([['fight-law', row]]),
    })
  expect(rules(brain({ ground: true }))).toEqual([])
  expect(rules(FIGHT)).toEqual([
    "encounter king brain program is compiled to its brain's frame",
  ])
})

test('HA18 (0.114): a brain whose body is posed (its own, no creature) names no actor spawn', (): void => {
  const posed = {
    ...FIGHT,
    entity: 'storm-titan',
    panel: null,
    brain: { ...(FIGHT['brain'] as Json), ...TITAN_PIECES },
  } as never
  expect(encounterRules([posed], [], { panels: [] })).toEqual([])
  // A creature-bodied brain still names a declared actor or a runtime boss spawn
  expect(
    encounterRules(
      [{ ...FIGHT, entity: 'storm-titan', panel: null } as never],
      [],
      { panels: [] },
    ),
  ).toEqual(['declared encounter actor'])
})

function stream(initial: number): Json {
  return brain({ memory: [{ field: 'rng.call', initial }] })
}
function fieldsWith(extra: Json): string[] {
  return brainFields({ ...(BRAIN as object), ...(extra as object) } as never)
}
function distinctIds(): void {
  for (const table of [BRAIN_ENTRIES, BRAIN_VERBS]) {
    const ids = Object.values(table)
    expect(new Set(ids).size).toBe(ids.length)
  }
}
function isBoss(name: string): boolean {
  return name === 'boss'
}
function isAlive(name: string): boolean {
  return name.endsWith('.alive')
}

test("HA18 (0.115): a ground fight's brain arms itself by presence and drives its body's decision", (): void => {
  // Pine's Antler King (lane pine-boss): an open-ground fight the brain arms and disarms itself (its `presence` entry,
  // each fixed step before the encounter's, reading the encounter's state and the night), over a body whose own decision
  // row the fight drives (`decide`)
  expect(parses(brain({ presence: true, decision: true }))).toBe(true)
  for (const extra of [
    { presence: false },
    { presence: 1 },
    { decision: false },
  ]) {
    expect(parses(brain(extra))).toBe(false)
  }
  const own = brainFrame(BRAIN as never)
  const frame = brainFrame({
    ...BRAIN,
    presence: true,
    decision: true,
  } as never)
  // Its fields come after every 0.114 piece's, so a brain without them keeps its frame (the King's, the Titan's)
  expect(frame.fields.slice(0, own.fields.length)).toEqual(own.fields)
  expect(frame.fields.slice(own.fields.length)).toEqual(['boss', 'night'])
  // A prompt and presence both read the encounter's state: one `boss` field
  const both = brainFrame({
    ...BRAIN,
    presence: true,
    prompt: { labels: ['Tie'] },
  } as never)
  expect(both.fields.filter((name: string): boolean => isBoss(name))).toEqual([
    'boss',
  ])
  // A ground fight's seal is its law's: it hears the seal as a threshold's brain does
  expect(frame.signals).toEqual([...own.signals, 'seal', 'presence'])
  expect(brainEntries({ ...BRAIN, decision: true } as never)).toEqual(
    own.signals,
  )
  expect(frame.channels).toEqual(own.channels)
  expect(BRAIN_ENTRIES.presence).toBe(14)
})

test("HA18 (0.115): a ground fight's tracked adds' heights and its verbs", (): void => {
  // Its tracked adds' heights ride after the night (a thrall's view says where it stands), only with presence: the
  // Titan's tracked riders keep their frame
  const tracked = { ...BRAIN, track: 2 }
  const ground = brainFrame({ ...tracked, presence: true } as never)
  const riders = brainFrame(tracked as never)
  expect(ground.fields.slice(riders.fields.length)).toEqual([
    'boss',
    'night',
    'add.0.y',
    'add.1.y',
  ])
  expect(riders.fields).not.toContain('add.0.y')
  // The ground law's verbs: the body selector, a strike row's touch (or a bare blow), the target's shove and clamp,
  // the decision's control
  expect([
    BRAIN_VERBS.who,
    BRAIN_VERBS.touch,
    BRAIN_VERBS.player,
    BRAIN_VERBS.decide,
  ]).toEqual([50, 51, 52, 53])
  distinctIds()
})

test("HA18 (0.115): a brain's memory starts a seeded stream at its 32-bit state", (): void => {
  // Pine's Antler King (lane pine-boss-2) keeps his two streams (mulberry32, fnv1a32 of the level's seed) in his memory:
  // an initial holds any unsigned 32-bit state, and no more
  expect(parses(stream(360_282_720))).toBe(true)
  expect(parses(stream(4_294_967_295))).toBe(true)
  expect(parses(stream(4_294_967_296))).toBe(false)
  expect(parses(stream(-1e6))).toBe(true)
  expect(parses(stream(-1e6 - 1))).toBe(false)
})

test('HA18 (0.115): a brain declares how many add slots its frame carries', (): void => {
  // Pine's Antler King (lane pine-boss-2) calls at most three thralls, and shares Pine's life module, whose frame his
  // 16 slots' `alive` and `hidden` fields would overflow: `slots` carries only the first slots, at least `track`
  expect(parses(brain({ slots: 4 }))).toBe(true)
  expect(parses(brain({ slots: 0 }))).toBe(false)
  expect(parses(brain({ slots: 17 }))).toBe(false)
  expect(parses(brain({ slots: 2, track: 3 }))).toBe(false)
  expect(fieldsWith({ slots: 4 })).toContain('add.3.hidden')
  expect(fieldsWith({ slots: 4 })).not.toContain('add.4.alive')
  expect(
    fieldsWith({}).filter((name: string): boolean => isAlive(name)),
  ).toHaveLength(16)
})

// Nalati's night patrol and wind elite (lane nal-fights)
const TIMED_VARIANTS = ['v0', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7']
const TIMED: Json = {
  presence: true,
  day: true,
  wind: true,
  body: { kind: 'none' },
  variants: ['rider', 'captain'],
  arrows: { rows: 'combat/timed-encounters.json' },
  track: 3,
}

test("HA18 (0.115): a timed patrol's and an elite's brain: no body, the day, the wind, adds by variant, arrows", (): void => {
  // The night patrol: a fight with no body of its own (its riders are all adds, stood by variant), armed by its
  // presence, that reads the day clock's phase; its riders loose arrows, each aimed by the brain (the `shot` entry,
  // answered by `aim`) and flown by the host. The wind elite (the steppe eagle) reads the wind and flies at the
  // height its law says (`lift`).
  expect(parses(brain(TIMED))).toBe(true)
  for (const extra of [
    { day: false },
    { wind: 1 },
    { body: { kind: 'none', hp: 1 } },
    { variants: [] },
    { variants: ['rider', 'rider'] },
    { variants: [...TIMED_VARIANTS, 'v8'] },
    { arrows: {} },
    { arrows: { rows: 'combat/timed-encounters.json', strike: 1 } },
  ]) {
    expect(parses(brain(extra))).toBe(false)
  }
  // A brain with no body is its own: it names no actor spawn
  const night = { ...BRAIN, body: { kind: 'none' } }
  expect(
    encounterRules(
      [{ ...FIGHT, entity: 'nalati-night', brain: night } as never],
      [],
      { panels: [] },
    ),
  ).toEqual([])
})

test('HA18 (0.115): the day and the wind ride after every earlier field', (): void => {
  // So a brain without them keeps its frame (the King's, the Titan's, the Antler King's)
  const own = brainFrame(BRAIN as never)
  const frame = brainFrame({ ...BRAIN, day: true, wind: true } as never)
  expect(frame.fields.slice(0, own.fields.length)).toEqual(own.fields)
  expect(frame.fields.slice(own.fields.length)).toEqual([
    'dayPhase',
    'windX',
    'windZ',
  ])
  const ground = brainFrame({ ...BRAIN, presence: true, track: 1 } as never)
  const patrol = brainFrame({
    ...BRAIN,
    presence: true,
    track: 1,
    day: true,
  } as never)
  expect(patrol.fields.slice(0, ground.fields.length)).toEqual(ground.fields)
  expect(patrol.fields.slice(ground.fields.length)).toEqual(['dayPhase'])
})

test('HA18 (0.115): arrows answer the `shot` entry; the new verbs add no channel', (): void => {
  const own = brainFrame(BRAIN as never)
  const arrows = { ...BRAIN, arrows: { rows: 'combat/timed-encounters.json' } }
  expect(brainEntries(arrows as never)).toEqual([...own.signals, 'shot'])
  expect(brainEntries({ ...BRAIN, ...TIMED } as never)).toEqual([
    ...own.signals,
    'seal',
    'presence',
    'shot',
    'ask',
  ])
  expect(brainFrame({ ...BRAIN, ...TIMED } as never).channels).toEqual(
    own.channels,
  )
  expect(BRAIN_ENTRIES.shot).toBe(15)
  expect([
    BRAIN_VERBS.loose,
    BRAIN_VERBS.aim,
    BRAIN_VERBS.seatView,
    BRAIN_VERBS.lift,
  ]).toEqual([54, 55, 56, 57])
  distinctIds()
})

test('HA18 (0.115): a roster brain answers `ask`: the host asks it to stand or dissolve its adds', (): void => {
  // Other fights borrow the night patrol's riders (the Titan's storm riders, Qara Batyr's line): the host asks the
  // brain, which stands them by its own law (`add`, its memory), so its roster and its saves stay whole
  const own = brainFrame(BRAIN as never)
  const roster = { ...BRAIN, variants: ['rider', 'captain'] }
  expect(brainEntries(roster as never)).toEqual([...own.signals, 'ask'])
  expect(brainEntries(BRAIN as never)).not.toContain('ask')
  expect(BRAIN_ENTRIES.ask).toBe(16)
  distinctIds()
})

test('HA18 (0.115): a brain folds into a batched module: its frame carries the batch, its room a verb and `again`', (): void => {
  // Nalati's night patrol shares the weather module, which answers 16 batched requests a call: four pages hold an
  // output room of 102 there, so a call carries the brain's moved memory, a verb and `again` (the rest comes after)
  const batch = { requests: 16, rows: 4096 }
  const shares = {
    fields: ['dt', 'storm'],
    channels: ['flash'],
    signals: ['tick'],
    outputCapacity: 30,
    batch,
  }
  const frame = brainFrame({ ...BRAIN, shares } as never)
  expect(frame).toMatchObject({ outputCapacity: 30, batch })
  expect(
    brainFrame({ ...BRAIN, shares: { ...shares, batch: undefined } } as never),
  ).not.toHaveProperty('batch')
  expect(parses(brain({ shares }))).toBe(true)
  // Memory (2), one verb and `again` (6 channels each) is the least room a call needs
  expect(parses(brain({ shares: { ...shares, outputCapacity: 14 } }))).toBe(
    true,
  )
  expect(parses(brain({ shares: { ...shares, outputCapacity: 13 } }))).toBe(
    false,
  )
  expect(
    parses(
      brain({ shares: { ...shares, batch: { requests: 1, rows: 4096 } } }),
    ),
  ).toBe(false)
  const { bytes } = returnProjectionV2Layout(
    frame.fields.length,
    4,
    30,
    undefined,
    undefined,
    batch,
  )
  const row = { abi: 2, lane: 'project', pages: 4 }
  const shared = { ...FIGHT, brain: { ...BRAIN, shares } }
  const rules = (ioBytes: number): string[] =>
    encounterFightRules([shared as never], {
      ...CONTEXT,
      programs: new Map([['fight-law', { ...row, ioBytes }]]),
    })
  expect(rules(bytes)).toEqual([])
  expect(
    rules(returnProjectionV2Layout(frame.fields.length, 4, 30).bytes),
  ).toEqual(["encounter king brain program is compiled to its brain's frame"])
})

test('HA18 (0.116, lane elites-3): a howler reads its target and its last hit after every earlier field', (): void => {
  // Kokbori (Nalati's howler elite): her howl breaks on a hit, she slides off the target's look, an arrow from the grass
  const own = brainFrame({ ...BRAIN, wind: true } as never)
  const frame = brainFrame({ ...BRAIN, wind: true, howler: true } as never)
  expect(frame.fields.slice(0, own.fields.length)).toEqual(own.fields)
  expect(frame.fields.slice(own.fields.length)).toEqual([
    'lookX',
    'lookZ',
    'crouched',
    'grass',
    'struck',
  ])
})

const ELITE = {
  def: {
    id: 'imperial-bull',
    name: 'The Imperial Bull',
    epithet: 'Seven by Seven',
    lair: Object.fromEntries([
      ['x', -40],
      ['z', 78],
      ['r', 20],
    ]),
    awareR: 75,
    engageR: 45,
    leashR: 110,
    rule: 'dusk',
    respawnMin: 30,
    signature: 'bugle',
    phase2: 'rage',
    drop: {
      skin: 'imperial',
      skinName: 'IMPERIAL',
      weapon: 'crossbow',
      blurb: 'seven tines',
    },
  },
  kind: 'elk',
  variant: 'imperial',
  observations: [{ field: 'engaged', source: 'engaged' }],
  forces: { bugle: 1, charge: 2 },
  defaultForce: 2,
  modes: ['idle', 'home', 'bugle', 'charge', 'posture'],
  mode: 'mode',
}

test("HA18 (0.118, lane pine-elites-2): a script brain reads its guest's reads after every earlier field", (): void => {
  // So a brain without the piece keeps its frame; the guest's own draws need no field (its rng bank)
  const own = brainFrame({ ...BRAIN, elite: true } as never)
  const frame = brainFrame({
    ...BRAIN,
    elite: true,
    script: { bank: 'guest' },
  } as never)
  expect(frame.fields.slice(0, own.fields.length)).toEqual(own.fields)
  expect(frame.fields.slice(own.fields.length)).toEqual([...SCRIPT_FIELDS])
  expect(SCRIPT_FIELDS).toContain('script.self')
  const row = {
    ...FIGHT,
    entity: 'aqbars',
    panel: null,
    brain: { ...BRAIN, elite: true, script: {} },
  }
  expect(safeParse(EncountersSchema, [row]).success).toBe(true)
  // Named break: the bank is the guest's or the shared stream (unsaid), nothing else
  expect(
    safeParse(EncountersSchema, [
      { ...row, brain: { ...BRAIN, elite: true, script: { bank: 'shared' } } },
    ]).success,
  ).toBe(false)
})

test("HA18 (0.118, lane pine-elites-2): an elite fight's own rows ride its encounter row", (): void => {
  const row = {
    ...FIGHT,
    entity: 'aqbars',
    panel: null,
    brain: { ...BRAIN, elite: true, script: { bank: 'guest' } },
    elite: ELITE,
  }
  expect(safeParse(EncountersSchema, [row]).success).toBe(true)
  // Named breaks: its rule is a known one, and it names its modes
  expect(
    safeParse(EncountersSchema, [
      { ...row, elite: { ...ELITE, def: { ...ELITE.def, rule: 'noon' } } },
    ]).success,
  ).toBe(false)
  expect(
    safeParse(EncountersSchema, [{ ...row, elite: { ...ELITE, modes: [] } }])
      .success,
  ).toBe(false)
})
