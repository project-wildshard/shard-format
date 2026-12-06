/* oxlint-disable curly, no-magic-numbers, import/exports-last, import/group-exports, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls -- one small schema module: its bounds are its contract, named once beside their checks */
/** WASM-HOST H18 (W18): a sim read. Whatever the sim reads (a body's height, a slot's pose) runs on the server, never in
 * a view module. A sim read is a stateless ABI v2 project module (a ReturnProjectionV2 row) the server runs at the sim
 * rate, 10 Hz or 30 Hz with a written reason (W9), over one target:
 *
 * - `species`: one request per live body of that species, up to `count`. Its fields are the body's: `dt`, `alive`,
 *   `ground`, `x`, `y`, `z`, `yaw`, `seed`, `scale`, `attackPhase`, `mem:<key>` and `has:<key>` (its memory, and
 *   whether it holds that key). Its channels: `yOffset`, the body's height over its ground, which the sim reads.
 * - `slot`: one request for the named slot a native owner lends (a fight's frame slot). Its fields are `dt` and
 *   `source:<name>`, the values the slot lends; its channels are `cell:<name>`, the cells it reads back.
 *
 * Both may carry state from call to call: each `carry` name is a field `carry:<name>` and a channel of the same name,
 * kept per body (or for the slot) by the server and saved as a named column, never guest memory (H7). A body's carries
 * start at zero; a new body (another seed) starts its own. The page runs its own view modules for what it draws. */
import {
  array,
  check,
  exactOptional,
  integer,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  regex,
  strictObject,
  string,
  variant,
} from 'valibot'

import { ReturnProjectionV2Schema } from './returnProjectionV2.ts'

import type { ReturnProjectionV2Rows } from './returnProjectionV2.ts'
import type { GenericSchema } from 'valibot'

/** The most carried values one sim read keeps per body or slot. */
export const SIM_READ_CARRIES = 16
/** The most bodies one species sim read reads. */
export const SIM_READ_BODIES = 64
/** A species read's body fields, besides `mem:` and `has:` keys and carries. */
export const SIM_READ_BODY_FIELDS: readonly string[] = Object.freeze([
  'dt',
  'alive',
  'ground',
  'x',
  'y',
  'z',
  'yaw',
  'seed',
  'scale',
  'attackPhase',
])
/** A species read's body outputs, besides carries. */
export const SIM_READ_BODY_OUTPUTS: readonly string[] = Object.freeze([
  'yOffset',
])

const name = pipe(
  string(),
  minLength(1),
  maxLength(128),
  regex(/^[a-z][a-zA-Z0-9.-]*$/u),
)
const SpeciesTarget = strictObject({
  kind: literal('species'),
  species: name,
  count: pipe(number(), integer(), minValue(1), maxValue(SIM_READ_BODIES)),
})
const SlotTarget = strictObject({ kind: literal('slot'), slot: name })

export interface SimReadV2Row {
  readonly id: string
  readonly target:
    | {
        readonly kind: 'species'
        readonly species: string
        readonly count: number
      }
    | { readonly kind: 'slot'; readonly slot: string }
  readonly tick: 10 | 30
  readonly tickReason?: string
  readonly carry: readonly string[]
  readonly projection: ReturnProjectionV2Rows
}

function fieldOk(row: SimReadV2Row, field: string): boolean {
  if (field.startsWith('carry:'))
    return row.carry.includes(field.slice('carry:'.length))
  if (row.target.kind === 'slot')
    return (
      field === 'dt' ||
      (field.startsWith('source:') && field.length > 'source:'.length)
    )
  return (
    SIM_READ_BODY_FIELDS.includes(field) || /^(?:mem|has):[\w.-]+$/u.test(field)
  )
}
function channelOk(row: SimReadV2Row, channel: string): boolean {
  if (channel.startsWith('carry:'))
    return row.carry.includes(channel.slice('carry:'.length))
  return row.target.kind === 'slot'
    ? channel.startsWith('cell:') && channel.length > 'cell:'.length
    : SIM_READ_BODY_OUTPUTS.includes(channel)
}
/** Every problem with one row's names, or none. */
export function simReadProblems(row: SimReadV2Row): string[] {
  const problems: string[] = [],
    { fields, channels } = row.projection
  for (const field of fields)
    if (!fieldOk(row, field)) problems.push(`${row.id} reads no field ${field}`)
  for (const channel of channels)
    if (!channelOk(row, channel))
      problems.push(`${row.id} writes no output ${channel}`)
  for (const carry of row.carry) {
    if (
      !fields.includes(`carry:${carry}`) ||
      !channels.includes(`carry:${carry}`)
    )
      problems.push(`${row.id} carries ${carry} without its field and channel`)
  }
  if (new Set(row.carry).size !== row.carry.length)
    problems.push(`${row.id} carries a name twice`)
  if ((row.tick === 30) !== (row.tickReason !== undefined))
    problems.push(
      `${row.id} needs a written reason exactly when it runs at 30 Hz`,
    )
  if (row.projection.batch !== undefined || row.projection.groups !== undefined)
    problems.push(`${row.id} asks one request at a time`)
  return problems
}

const SimReadV2Schema: GenericSchema<unknown, SimReadV2Row> = pipe(
  strictObject({
    id: name,
    target: variant('kind', [SpeciesTarget, SlotTarget]),
    tick: picklist([10, 30]),
    tickReason: exactOptional(pipe(string(), minLength(8), maxLength(512))),
    carry: pipe(array(name), maxLength(SIM_READ_CARRIES)),
    projection: ReturnProjectionV2Schema,
  }),
  check(
    row => simReadProblems(row as SimReadV2Row).length === 0,
    "a sim read reads only its target's fields and writes only its outputs and carries",
  ),
)

/** The `sim/reads` section: optional; ids are unique, and no two reads write one species or slot. */
export const SimReadsV2Schema: GenericSchema<unknown, SimReadV2Row[]> = pipe(
  array(SimReadV2Schema),
  maxLength(16),
  check(
    rows => new Set(rows.map(row => row.id)).size === rows.length,
    'unique sim read ids',
  ),
  check(
    rows =>
      new Set(
        rows.map(row =>
          row.target.kind === 'slot'
            ? `slot:${row.target.slot}`
            : `species:${row.target.species}`,
        ),
      ).size === rows.length,
    'one sim read per species or slot',
  ),
)
