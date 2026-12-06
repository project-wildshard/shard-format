// WASM-HOST H13: a page-only host's programme may run a v2 return projection. Its admitted row is then the
// `actors/return-scripts` project row naming the projection's module, which must be a `view` row (the server never
// installs one); the programme's ABI-1 script is only the witness that module names.
import { propOf, textOf } from './script-view-returns.ts'

/** The ABI a project row declares. */
const PROJECTION_ABI = 2

/** A page-only host's programme, its script row and the projection it may carry. */
interface HostedProgram {
  readonly kind: string
  readonly file: string
  readonly script: unknown
  readonly v2: unknown
}

/** The `v2` of the programme whose script row sits at `host` (the row's parent). */
function programProjection(
  document: unknown,
  host: readonly string[],
): unknown {
  let found = document
  for (const key of host.filter((name: string): boolean => name !== 'script')) {
    found = propOf(found, key)
  }
  return propOf(found, 'v2')
}

/** The value at `keys` under `value`, or `undefined`. */
function pathOf(value: unknown, keys: readonly string[]): unknown {
  let found = value
  for (const key of keys) {
    found = propOf(found, key)
  }
  return found
}

/** Whether two JSON values are equal by value, whatever their key order. */
function sameJson(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((item: unknown, at: number): boolean =>
        sameJson(item, right[at]),
      )
    )
  }
  if (typeof left !== 'object' || left === null) {
    return left === right
  }
  const keys = Object.keys(left)
  return (
    typeof right === 'object' &&
    right !== null &&
    Object.keys(right).length === keys.length &&
    keys.every((key: string): boolean =>
      sameJson(propOf(left, key), propOf(right, key)),
    )
  )
}

/** A page-only programme that runs a v2 projection, as refusal lines; `gameplay` refuses a witness that writes any. */
function pageOnlyProjectionRefusal(
  hosted: HostedProgram,
  returns: readonly unknown[],
  gameplay: (script: unknown, file: string) => string[],
): string[] {
  const { file, kind, script, v2 } = hosted
  const id = textOf(script, 'id') ?? '(no id)'
  const hash = textOf(propOf(v2, 'artifact'), 'hash') ?? ''
  const admitted = returns.find(
    (row: unknown): boolean =>
      propOf(row, 'abi') === PROJECTION_ABI &&
      textOf(row, 'module') === `blobs/wasm/${hash}.wasm`,
  )
  if (admitted === undefined) {
    return [
      `${kind} program ${id} (${file}) runs a v2 module that is not an actors/return-scripts row`,
    ]
  }
  const side =
    textOf(admitted, 'side') === 'view'
      ? []
      : [
          `sim script ${id} runs in page-only feature ${kind} (${file}), which no server host runs`,
        ]
  return [...side, ...gameplay(script, file)]
}

export { pageOnlyProjectionRefusal, pathOf, programProjection, sameJson }
export type { HostedProgram }
