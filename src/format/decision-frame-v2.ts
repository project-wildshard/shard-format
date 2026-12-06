import { SCRIPT_V2_REVISIONS } from './scriptAdmissionV2.ts'
import { layoutV2 } from './scriptWireV2.ts'

import type { DecisionScriptRow } from './decisionScripts.ts'
import type { ScriptContract } from './scriptContract.ts'
import type { V2Layout } from './scriptWireV2.ts'

/** WASM-HOST H13: an event decision row's ABI v2 module (abi '2.0') runs one binding per entry over this fixed frame,
 *  bank kind to row capacity: bindings 1, state and candidate 16, params 32, events 16, commands 32, read misses 32,
 *  replies 128 with 512 list values, one RNG stream. Its I/O base is 0, so its I/O size follows from its pages alone. */
const CAPACITY: Readonly<Record<number, number>> = {
  1: 1,
  2: 16,
  3: 16,
  4: 32,
  9: 16,
  10: 32,
  11: 32,
  12: 128,
  13: 512,
  21: 1,
  22: 1,
}
const capacities = new Map<number, number>()
for (const [kind, capacity] of Object.entries(CAPACITY)) {
  capacities.set(Number(kind), capacity)
}
const DECISION_V2_CAPACITIES: ReadonlyMap<number, number> = capacities
/** List replies are keyed `DECISION_V2_LIST_KEY + list op`, apart from read ops. */
const DECISION_V2_LIST_KEY = 1000
const DECISION_V2_IO = 0
/** The I/O frame a decision module of `pages` pages admits under. */
function decisionLayoutV2(pages: number): V2Layout {
  return layoutV2(DECISION_V2_IO, pages, DECISION_V2_CAPACITIES)
}
/** A decision row's byte contract: ABI 1 by its pages, or (abi '2.0') the ABI 2 sim lane over its fixed decision frame. */
function decisionContract(
  row: Readonly<Pick<DecisionScriptRow, 'abi' | 'pages'>>,
): Extract<ScriptContract, { pages: number }> {
  if (row.abi === '1.0') {
    return { abi: 1, pages: row.pages }
  }
  return {
    abi: 2,
    lane: 'sim',
    pages: row.pages,
    ioBytes: decisionLayoutV2(row.pages).bytes,
    compilerRevision: SCRIPT_V2_REVISIONS.compiler,
    admissionRevision: SCRIPT_V2_REVISIONS.admission,
  }
}

export {
  DECISION_V2_CAPACITIES,
  DECISION_V2_IO,
  DECISION_V2_LIST_KEY,
  decisionContract,
  decisionLayoutV2,
}
