import { array, check, literal, maxLength, pipe, strictObject } from 'valibot'

import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'
import { ViewModuleSchema } from './scriptContract.ts'
import { layoutV2 } from './scriptWireV2.ts'

import type {
  OwnedSimModuleRows,
  OwnedSimModuleRowsInput,
  ScriptV2ContractRows,
} from './scriptContract.ts'
import type { V2Layout } from './scriptWireV2.ts'
import type { GenericSchema } from 'valibot'

/** WASM-HOST H13: a numeric script (a script-lane binding, an item hook, a chapter director) on ABI v2. Its host keeps
 *  the numeric call it had (inputs, events, effect records, queries); the module runs one call per entry over this
 *  fixed frame, bank kind to row capacity: one binding, 16 state and candidate slots, 32 inputs (kind 6, field = input
 *  index), 32 events, 128 effect records (kind 10), 16 query misses with 16 replies of up to 96 values. Its I/O base
 *  is 0, so its I/O size follows from its pages alone. */
const CAPACITY: Readonly<Record<number, number>> = {
  1: 1,
  2: 16,
  3: 16,
  6: 32,
  9: 32,
  10: 128,
  11: 16,
  12: 16,
  13: 1536,
}
const capacities = new Map<number, number>()
for (const [kind, capacity] of Object.entries(CAPACITY)) {
  capacities.set(Number(kind), capacity)
}
const NUMERIC_V2_CAPACITIES: ReadonlyMap<number, number> = capacities
const NUMERIC_V2_IO = 0
/** The ABI a numeric module speaks. */
const NUMERIC_ABI = 2
/** At most this many numeric modules in one shard. */
const SIM_MODULE_LIMIT = 64
/** The I/O frame a numeric module of `pages` pages admits under. */
function numericLayoutV2(pages: number): V2Layout {
  return layoutV2(NUMERIC_V2_IO, pages, NUMERIC_V2_CAPACITIES)
}
/** A numeric module's byte contract: the ABI 2 sim lane over the fixed numeric frame. */
function numericContract(pages: number): ScriptV2ContractRows {
  return {
    abi: NUMERIC_ABI,
    lane: 'sim',
    pages,
    ioBytes: numericLayoutV2(pages).bytes,
    compilerRevision: SCRIPT_V2_REVISIONS.compiler,
    admissionRevision: SCRIPT_V2_REVISIONS.admission,
  }
}
/** A contract a numeric host may run: ABI 2's sim lane over the numeric frame. */
function isNumericContract(
  contract: Readonly<{
    abi: number
    lane?: string
    pages?: number
    ioBytes?: number
  }>,
): boolean {
  return (
    contract.abi === NUMERIC_ABI &&
    contract.lane === 'sim' &&
    contract.pages !== undefined &&
    contract.ioBytes === numericLayoutV2(contract.pages).bytes
  )
}
/** The contracts that are not a numeric module's, as [hash, contract] pairs. */
function withoutNumericModules<
  Contract extends Readonly<{
    abi: number
    lane?: string
    pages?: number
    ioBytes?: number
  }>,
>(contracts: ReadonlyMap<string, Contract>): [string, Contract][] {
  const out: [string, Contract][] = []
  for (const [hash, contract] of contracts) {
    if (!isNumericContract(contract)) {
      out.push([hash, contract])
    }
  }
  return out
}
/** Each id and each module path once. */
function uniqueModules(rows: readonly Readonly<OwnedSimModuleRows>[]): boolean {
  const ids = new Set<string>()
  const modules = new Set<string>()
  for (const row of rows) {
    ids.add(row.id)
    modules.add(row.module)
  }
  return ids.size === rows.length && modules.size === rows.length
}
/** Every row's contract is the numeric frame's for its pages. */
function onNumericFrame(
  rows: readonly Readonly<OwnedSimModuleRows>[],
): boolean {
  for (const row of rows) {
    const want = numericContract(row.pages)
    if (row.ioBytes !== want.ioBytes) {
      return false
    }
  }
  return true
}
/** `sim/modules`: the ABI v2 modules numeric hosts run (a script-lane binding, an item hook, a chapter director, a
 *  brain, a mover, a client script), each a sim module over the numeric frame. */
const SimModuleSchema = strictObject({
  ...ViewModuleSchema.entries,
  side: literal('sim'),
  lane: literal('sim'),
})
const SimModuleListSchema = array(SimModuleSchema)
const SimModulesSchema: GenericSchema<
  OwnedSimModuleRowsInput[],
  OwnedSimModuleRows[]
> = pipe(
  SimModuleListSchema,
  maxLength(SIM_MODULE_LIMIT),
  check<OwnedSimModuleRows[], string>(
    uniqueModules,
    'Unique sim module ids and paths',
  ),
  check<OwnedSimModuleRows[], string>(
    onNumericFrame,
    'A sim module runs over the numeric frame',
  ),
)

export {
  isNumericContract,
  NUMERIC_V2_CAPACITIES,
  NUMERIC_V2_IO,
  numericContract,
  numericLayoutV2,
  SimModulesSchema,
  withoutNumericModules,
}
