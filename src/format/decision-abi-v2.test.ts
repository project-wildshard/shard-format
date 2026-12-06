import { safeParse } from 'valibot'
import { expect, it } from 'vitest'

import { decisionContract, decisionLayoutV2 } from './decision-frame-v2.ts'
import {
  DecisionScriptsSchema,
  decisionScriptRules,
  parseDecisionScripts,
} from './decisionScripts.ts'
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
  expect(decisionContract({ abi: '1.0', pages: 2 })).toEqual({
    abi: 1,
    pages: 2,
  })
  expect(decisionScriptRules(scripts, references(2))).toEqual([])
  expect(decisionScriptRules(scripts, references(1))).toContain(
    'script module has matching admitted ABI and fixed pages',
  )
})

it('keeps an abi 2.0 row on the sim side and out of v1 memory', (): void => {
  expect(
    safeParse(DecisionScriptsSchema, [{ ...ROW, side: 'view', commands: [] }])
      .success,
  ).toBe(false)
  const sections = new Map<string, unknown>([['sim/scripts', [ROW]]])
  const rows = scriptAdmissionRows(sections)
  expect(rows.length).toBe(1)
  expect(rows[0]?.abi).toBe('2.0')
  expect(decisionMemoryPreparationPages(sections)).toEqual([])
})
