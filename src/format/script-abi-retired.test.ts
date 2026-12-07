// WASM-HOST H26: ABI 0 and v1 are retired in the format, as they are in the engine. A sim/scripts row or any row that
// reaches module admission must be abi '2.0', a Wasm file no v2 contract names (an ABI 0 module) is refused, and no v1
// import is admitted. A v2 program's names-only '1.0' script descriptor still loads: shipped products carry one.
import { readFileSync } from 'node:fs'

import { parse } from 'valibot'
import { expect, test } from 'vitest'

import {
  admissionFixture,
  digest,
  jsonFixture,
} from '../test/helpers/perch-assets.ts'
import { validateShardfileAssets } from './assetAdmission.ts'
import { parseDecisionScripts } from './decisionScripts.ts'
import { ReturnProgramWireDocumentSchema } from './returnProgramDocument.ts'
import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'
import {
  admitScriptContract,
  decisionModuleContracts,
  decisionScriptsFromSections,
} from './scriptContract.ts'

// A real '1.0' decision row: the retired perch return program's own script descriptor.
const [ROW] = parseDecisionScripts([
  parse(ReturnProgramWireDocumentSchema, jsonFixture('perch-return')).script,
])
if (ROW === undefined) {
  throw new Error('Missing perch return script')
}
const HASH = ROW.module.slice('blobs/wasm/'.length, -'.wasm'.length)

function importing(name: string): Uint8Array {
  const text = new TextEncoder()
  const module = text.encode('env'),
    named = text.encode(name)
  const imported = [1, module.length, ...module, named.length, ...named, 0, 0]
  return Uint8Array.from([
    0,
    97,
    115,
    109,
    1,
    0,
    0,
    0,
    1,
    4,
    1,
    96,
    0,
    0,
    2,
    imported.length,
    ...imported,
  ])
}

test("a sim/scripts row at abi '1.0' is refused", (): void => {
  expect(ROW.abi).toBe('1.0')
  const sections = new Map<string, unknown>([['sim/scripts', [ROW]]])
  expect((): unknown => decisionScriptsFromSections(sections)).toThrow(
    /abi '1\.0'.*WASM-HOST H26/u,
  )
})

test("a '1.0' row that reaches module admission is refused", (): void => {
  const rows = decisionScriptsFromSections(new Map())
  expect(rows).toEqual([])
  expect((): unknown =>
    decisionModuleContracts(
      // ParseDecisionScripts still reads a '1.0' row: programs carry names-only ones.
      [ROW],
      [{ hash: HASH, kind: 'wasm' }],
    ),
  ).toThrow(/abi '1\.0'.*WASM-HOST H26/u)
})

test('a Wasm file no v2 contract names is an ABI 0 module, and is refused', (): void => {
  const { shard, assets } = admissionFixture(1)
  expect((): void => {
    validateShardfileAssets(shard, assets, digest, undefined, undefined, [])
  }).toThrow(/no ABI v2 contract: ABI 0 and v1 modules are retired/u)
})

test("a v2 program's names-only '1.0' script descriptor still loads", (): void => {
  const { shard, assets, scripts } = admissionFixture()
  expect(shard.creatures.perchBodies?.[0]?.program.script.abi).toBe('1.0')
  expect((): void => {
    validateShardfileAssets(
      shard,
      assets,
      digest,
      undefined,
      undefined,
      scripts,
    )
  }).not.toThrow()
})

test('no v1 import is admitted, and the v0 and v1 admission is gone', (): void => {
  const contract = {
    abi: 2,
    lane: 'sim',
    pages: 1,
    ioBytes: 656,
    compilerRevision: SCRIPT_V2_REVISIONS.compiler,
    admissionRevision: SCRIPT_V2_REVISIONS.admission,
  } as const
  for (const name of ['enter', 'leave', 'fuel', 'finite32', 'finite64']) {
    expect((): unknown =>
      admitScriptContract(importing(name), contract),
    ).toThrow(/V2 imports only fixed env\.memory/u)
  }
  const text = readFileSync(
    new URL('../../package.json', import.meta.url),
    'utf8',
  )
  expect(text).not.toContain('"./scriptAdmission"')
})
