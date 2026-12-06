import { safeParse } from 'valibot'
import { expect, it } from 'vitest'

import {
  isNumericContract,
  numericContract,
  numericLayoutV2,
  SimModulesSchema,
} from './numeric-frame-v2.ts'
import { parsePlatformDataSection } from './platformDataSections.ts'
import { scriptAdmissionRows } from './scriptContract.ts'

// WASM-HOST H13: `sim/modules` declares the ABI v2 modules numeric hosts run (script lane, item hook, director), each
// over the fixed numeric frame, so admission knows every Wasm file's contract without sniffing bytes.
const MODULE = `blobs/wasm/${'a'.repeat(64)}.wasm`
const ROW = { id: 'door', module: MODULE, side: 'sim', ...numericContract(2) }

it('admits a numeric module row and adds it to the script inventory', (): void => {
  expect(numericContract(2).ioBytes).toBe(numericLayoutV2(2).bytes)
  expect(parsePlatformDataSection('sim/modules', [ROW])).toEqual([ROW])
  expect(scriptAdmissionRows(new Map([['sim/modules', [ROW]]]))).toEqual([ROW])
})

it('refuses a row off the numeric frame, a view lane and duplicates', (): void => {
  for (const rows of [
    [{ ...ROW, ioBytes: ROW.ioBytes + 8 }],
    [{ ...ROW, lane: 'view' }],
    [{ ...ROW, side: 'view' }],
    [ROW, { ...ROW, id: 'other' }],
    [ROW, { ...ROW, module: `blobs/wasm/${'b'.repeat(64)}.wasm` }],
  ]) {
    expect(safeParse(SimModulesSchema, rows).success).toBe(false)
  }
})

it('names the numeric frame contract a numeric host may run', (): void => {
  expect(isNumericContract(numericContract(3))).toBe(true)
  expect(isNumericContract({ ...numericContract(3), ioBytes: 8 })).toBe(false)
  expect(isNumericContract({ ...numericContract(3), lane: 'view' })).toBe(false)
  expect(isNumericContract({ abi: 0 })).toBe(false)
})
