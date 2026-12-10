import { safeParse } from 'valibot'
import { expect, it } from 'vitest'

import { decisionContract, decisionLayoutV2 } from './decision-frame-v2.ts'
import {
  DecisionScriptsSchema,
  decisionScriptRules,
  parseDecisionScripts,
} from './decisionScripts.ts'
import {
  SCRIPT_COMMANDS,
  SCRIPT_EVENTS,
  SCRIPT_READS,
} from './script-abi-ids.ts'
import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'
import {
  decisionMemoryPreparationPages,
  scriptAdmissionRows,
} from './scriptContract.ts'

import type { DecisionScriptReferences } from './decisionScripts.ts'

// WASM-HOST H13: abi '2.0' is the same event decision row compiled as an ABI v2 sim module. Its byte contract
// follows from its pages alone (the fixed decision frame), and it takes no v1 memory.

const module = `blobs/wasm/${'b'.repeat(64)}.wasm`
const ROW = {
  abi: '2.0',
  binding: { shard: true },
  commands: ['flag'],
  flags: { done: 'done' },
  id: 'pack.controller',
  module,
  on: ['start'],
  onFail: 'hold',
  pages: 1,
  params: {},
  reads: [],
  side: 'sim',
  source: 'behaviour/pack.as',
  state: [],
  stateVersion: 1,
}
const references = (abi: number): DecisionScriptReferences => ({
  bindings: {
    encounters: new Set<string>(),
    quests: new Set<string>(),
    zones: new Set<string>(),
  },
  ids: { flags: new Set(['done']) },
  migrations: [],
  modules: new Map([[module, { abi, pages: 1 }]]),
})

it('admits an abi 2.0 decision row as an ABI 2 sim module over the fixed decision frame', (): void => {
  const scripts = parseDecisionScripts([ROW])
  const [script] = scripts
  if (script === undefined) {
    throw new Error('Missing row')
  }
  expect(decisionContract(script)).toEqual({
    abi: 2,
    lane: 'sim',
    pages: 1,
    ioBytes: decisionLayoutV2(1).bytes,
    compilerRevision: SCRIPT_V2_REVISIONS.compiler,
    admissionRevision: SCRIPT_V2_REVISIONS.admission,
  })
  // WASM-HOST H26: v1 is retired; a '1.0' row has no module contract.
  expect((): unknown => decisionContract({ abi: '1.0', pages: 2 })).toThrow(
    /WASM-HOST H26/u,
  )
  expect(decisionScriptRules(scripts, references(2))).toEqual([])
  expect(decisionScriptRules(scripts, references(1))).toContain(
    'script module has matching admitted ABI and fixed pages',
  )
})

it('admits an abi 2.0 view row under the view rules, and keeps it out of v1 memory', (): void => {
  // A page-run row (an ambient return program) may be ABI 2: view commands only, no 30 Hz, no input edges.
  const view = {
    ...ROW,
    side: 'view',
    commands: ['channel'],
    flags: {},
    channels: { glow: 'glow' },
  }
  expect(safeParse(DecisionScriptsSchema, [view]).success).toBe(true)
  expect(
    safeParse(DecisionScriptsSchema, [{ ...view, commands: ['flag'] }]).success,
  ).toBe(false)
  expect(
    safeParse(DecisionScriptsSchema, [{ ...view, inputs: true }]).success,
  ).toBe(false)
  const sections = new Map<string, unknown>([['sim/scripts', [ROW]]])
  const rows = scriptAdmissionRows(sections)
  expect(rows.length).toBe(1)
  expect(rows[0]?.abi).toBe('2.0')
  expect(decisionMemoryPreparationPages(sections)).toEqual([])
})

const parses = (row: object): boolean =>
  safeParse(DecisionScriptsSchema, [row]).success

// WASM-HOST H8 (W9, W28): the decision row is the shard-owned sim row. 10 Hz is its rate; 30 Hz needs a written
// reason, and a row with `inputs` reads its seats and their input edges in a wider frame.
// Codex HA20 r2: the world reads and senses events are ABI 2 operations
it('takes world reads and senses events only on an ABI 2 row', (): void => {
  const world = { ...ROW, on: ['senses.noticed'], reads: ['night'] }
  expect(parses(world)).toBe(true)
  expect(parses({ ...world, abi: '1.0' })).toBe(false)
  expect(parses({ ...ROW, abi: '1.0', reads: ['waterLevel'] })).toBe(false)
})

// HOST-AUDIT HA15: a shard's own rules over its camps (the weather channel read, the camp goal and centre commands)
it('takes the weather channel read and the camp commands only on an ABI 2 row, on their own ids', (): void => {
  expect([
    SCRIPT_READS.weatherChannel,
    SCRIPT_COMMANDS['camp.goal'],
    SCRIPT_COMMANDS['camp.centre'],
  ]).toEqual([31, 29, 30])
  const camp = {
    ...ROW,
    reads: ['weatherChannel'],
    commands: ['camp.goal', 'camp.centre'],
  }
  expect(parses(camp)).toBe(true)
  expect(parses({ ...camp, abi: '1.0', reads: [] })).toBe(false)
  expect(parses({ ...camp, abi: '1.0', commands: [] })).toBe(false)
})

// HOST-AUDIT HA9: the climate's events, ids 24 and 25, so a shard's WASM hears the weather
it('takes the weather events only on an ABI 2 row', (): void => {
  expect([
    SCRIPT_EVENTS['weather:state'],
    SCRIPT_EVENTS['weather:strike'],
  ]).toEqual([24, 25])
  const weather = { ...ROW, on: ['weather:state', 'weather:strike'] }
  expect(parses(weather)).toBe(true)
  expect(parses({ ...weather, abi: '1.0' })).toBe(false)
})

// HOST-AUDIT HA19: a row bound to a quests/quests happening, active while it runs
it('binds a row to a declared happening', (): void => {
  const scripts = parseDecisionScripts([
    { ...ROW, binding: { happening: 'raid' } },
  ])
  expect(scripts[0]?.binding).toEqual({ happening: 'raid' })
  const known = references(2)
  const bound = 'script binding resolves in its platform section'
  expect(decisionScriptRules(scripts, known)).toContain(bound)
  expect(
    decisionScriptRules(scripts, {
      ...known,
      bindings: { ...known.bindings, happenings: new Set(['raid']) },
    }),
  ).toEqual([])
  expect(parses({ ...ROW, binding: { happening: 'raid', quest: 'x' } })).toBe(
    false,
  )
})

// Codex HA19 r2: the quest table's id grammar, and no actor or player state without a self
it('binds a happening by the quest table id grammar, with binding-scoped state only', (): void => {
  expect(parses({ ...ROW, binding: { happening: '1 raid' } })).toBe(true)
  const slot = { name: 'seen', type: 'bool', default: false }
  expect(
    parses({
      ...ROW,
      binding: { happening: 'raid' },
      state: [{ ...slot, scope: 'binding' }],
    }),
  ).toBe(true)
  expect(
    parses({
      ...ROW,
      binding: { happening: 'raid' },
      state: [{ ...slot, scope: 'player' }],
    }),
  ).toBe(false)
})

it('takes 30 Hz only on an ABI 2 row with its written reason', (): void => {
  const fast = { ...ROW, on: ['start', 'tick'], tick: 30 }
  expect(parses({ ...fast, tickReason: 'a combo window is 50 ms' })).toBe(true)
  expect(parses(fast)).toBe(false)
  expect(
    parses({ ...ROW, on: ['start', 'tick'], tick: 10, tickReason: 'x' }),
  ).toBe(false)
  expect(parses({ ...fast, abi: '1.0', tickReason: 'x' })).toBe(false)
  expect(parses({ ...ROW, on: ['start', 'tick'], tick: 10 })).toBe(true)
})

it('gives a row with inputs the seat and edge banks, on ABI 2 only', (): void => {
  const [script] = parseDecisionScripts([{ ...ROW, inputs: true }])
  if (script === undefined) {
    throw new Error('Missing row')
  }
  const wide = decisionLayoutV2(1, true)
  expect(wide.regions[6]?.capacity).toBe(8)
  expect(wide.regions[7]?.capacity).toBe(32)
  expect(decisionLayoutV2(1).regions[7]?.capacity ?? 0).toBe(0)
  expect(decisionContract(script)).toMatchObject({ ioBytes: wide.bytes })
  expect(
    safeParse(DecisionScriptsSchema, [{ ...ROW, abi: '1.0', inputs: true }])
      .success,
  ).toBe(false)
})
