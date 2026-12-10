// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/consistent-type-definitions, unicorn/max-nested-calls, eslint/id-length -- valibot's output rows have mutable types and nothing here writes them; part entries are type aliases (valibot entries need an index signature); a valibot schema nests its pipes; x and z are the format's axis names
/**
 * HOST-AUDIT HA9 (G3): a climate's `program`, the shard's own decision program that runs its weather's numbers. The
 * climate keeps the chain (its states, their lengths, odds and holds) and its stream; the program's steps are called
 * at four moments and write what they decide back:
 *
 * - `enter`: the chain enters a state (after it drew the state's length), `force`: a state is forced on it,
 *   `step`: every fixed step after the chain stepped, `beat`: at the program's `hz`, after the chain stepped.
 * - a step **observes** numbers by reference: `dt`, the state's time `t` and its share `u`, `phaseT` and `phaseLen`,
 *   `state.<id>` (1 in that state), `register.<id>`, `channel.<id>` (a channel's value as it stands, so a step reads
 *   what the last one wrote), `input.<id>` (the lead player's `px`, `py`, `pz`, `crouched`, `mounted`, `sheltered`,
 *   `count` beside a probe, and the program's constant `inputs`), and `output.<id>` in an emit (what this call
 *   returned).
 * - a step **writes** each answer to a target: `channel.<id>` (a built-in or declared channel: the climate's channel
 *   command), `register.<id>` or `phaseT`.
 * - a step with `random` draws on the climate chain's own stream, the one its state lengths come from, so a program's
 *   draws and the chain's keep one order.
 * - a step calls the file's decision program, or with `program` one of the file's other named `programs` (a shard's
 *   older module keeps its signals where they are).
 * - the program `file` (a server file) holds the decision program, and may hold `points` (x, z, top) and `shelters`
 *   (circles and a margin): a `probe` lends the step up to eight points round a centre, nearest first, and the lead
 *   player is `sheltered` inside a circle. They stay on the server, never in the rows a page reads.
 * - an `emit` raises the host event `weather:program` with the event's id and its fields when the answer holds its
 *   `when` output.
 *
 * Registers start at their declared values; like the chain they are no part of a save. Plain data and checks.
 */
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  record,
  regex,
  strictObject,
  strictTuple,
  string,
  union,
} from 'valibot'

import type { GenericSchema } from 'valibot'

const MAX_ID = 128
const MAX_REGISTERS = 64
const MAX_INPUTS = 32
const MAX_STEPS = 32
const MAX_OBSERVE = 32
const MAX_WRITE = 16
const MAX_EMIT = 8
const MAX_FIELDS = 16
const MAX_HZ = 60
const MIN_HZ = 1
const MAX_FILE = 512
const MIN_FILE = 1
const MAX_DISTANCE = 100_000
const ID = /^[a-z][a-zA-Z0-9.:-]*$/u
const NAME = /^[a-zA-Z][a-zA-Z0-9]{0,63}$/u
/** What a step reads: a moment's number, or a named state, register, channel, input or this call's output. */
const REF =
  /^(?:dt|t|u|phaseT|phaseLen|(?:state|register|channel|input|output)\.[a-zA-Z][a-zA-Z0-9-]{0,63})$/u
/** Where a step's answer goes. */
const TARGET = /^(?:phaseT|(?:register|channel)\.[a-zA-Z][a-zA-Z0-9-]{0,63})$/u
/** The moments a step is called at. */
const MOMENTS = ['enter', 'force', 'step', 'beat'] as const
/** The players' own inputs every program may read. */
const PLAYER_INPUTS = [
  'px',
  'py',
  'pz',
  'crouched',
  'mounted',
  'sheltered',
  'count',
] as const

type ClimateMoment = (typeof MOMENTS)[number]
type ClimateRef = string | number
type ClimateProgramStep = {
  on: ClimateMoment
  program?: string
  signal: string
  when?: ClimateRef
  random: boolean
  observe: [string, ClimateRef][]
  probe?: { x: ClimateRef; z: ClimateRef; radius: ClimateRef }
  write: [string, string][]
  emit: { event: string; when: string; fields: [string, ClimateRef][] }[]
}
/** A climate's `program`. */
type ClimateProgram = {
  file: string
  hz: number
  registers: Record<string, number>
  inputs?: Record<string, number>
  steps: ClimateProgramStep[]
}

function bounded(least: number, most: number): GenericSchema<number, number> {
  return pipe(number(), finite(), minValue(least), maxValue(most))
}
const real = bounded(-MAX_DISTANCE, MAX_DISTANCE)
const id = pipe(string(), regex(ID), maxLength(MAX_ID))
const name = pipe(string(), regex(NAME))
const ref: GenericSchema<ClimateRef, ClimateRef> = union([
  pipe(string(), regex(REF)),
  real,
])
const StepSchema: GenericSchema<ClimateProgramStep, ClimateProgramStep> =
  strictObject({
    on: picklist(MOMENTS),
    program: exactOptional(name),
    signal: id,
    when: exactOptional(ref),
    random: boolean(),
    observe: pipe(array(strictTuple([name, ref])), maxLength(MAX_OBSERVE)),
    probe: exactOptional(strictObject({ x: ref, z: ref, radius: ref })),
    write: pipe(
      array(strictTuple([name, pipe(string(), regex(TARGET))])),
      maxLength(MAX_WRITE),
    ),
    emit: pipe(
      array(
        strictObject({
          event: id,
          when: name,
          fields: pipe(array(strictTuple([name, ref])), maxLength(MAX_FIELDS)),
        }),
      ),
      maxLength(MAX_EMIT),
    ),
  })

/** Every reference a program's steps read or write, by kind (`register`, `channel`, `input`, `state`). */
function programNames(
  program: Readonly<ClimateProgram>,
  kind: string,
): string[] {
  const refs: ClimateRef[] = program.steps.flatMap(
    (step: Readonly<ClimateProgramStep>): ClimateRef[] => [
      ...(step.when === undefined ? [] : [step.when]),
      ...step.observe.map(
        ([, at]: readonly [string, ClimateRef]): ClimateRef => at,
      ),
      ...(step.probe === undefined
        ? []
        : [step.probe.x, step.probe.z, step.probe.radius]),
      ...step.write.map(([, to]: readonly [string, string]): string => to),
      ...step.emit.flatMap(
        (row: Readonly<ClimateProgramStep['emit'][number]>): ClimateRef[] =>
          row.fields.map(
            ([, at]: readonly [string, ClimateRef]): ClimateRef => at,
          ),
      ),
    ],
  )
  const prefix = `${kind}.`
  return refs.flatMap((at: ClimateRef): string[] =>
    typeof at === 'string' && at.startsWith(prefix)
      ? [at.slice(prefix.length)]
      : [],
  )
}

/** A program reads and writes only its own registers, and reads only the players' inputs or its own. */
function programNamesKnown(program: Readonly<ClimateProgram>): boolean {
  const inputs = new Set<string>([
    ...PLAYER_INPUTS,
    ...Object.keys(program.inputs ?? {}),
  ])
  return (
    programNames(program, 'register').every((at: string): boolean =>
      Object.hasOwn(program.registers, at),
    ) &&
    programNames(program, 'input').every((at: string): boolean =>
      inputs.has(at),
    )
  )
}

const ClimateProgramSchema: GenericSchema<ClimateProgram, ClimateProgram> =
  pipe(
    strictObject({
      file: pipe(string(), minLength(MIN_FILE), maxLength(MAX_FILE)),
      hz: bounded(MIN_HZ, MAX_HZ),
      registers: pipe(
        record(name, real),
        check(
          (rows: Record<string, number>): boolean =>
            Object.keys(rows).length <= MAX_REGISTERS,
          'at most 64 registers',
        ),
      ),
      inputs: exactOptional(
        pipe(
          record(name, real),
          check(
            (rows: Record<string, number>): boolean =>
              Object.keys(rows).length <= MAX_INPUTS,
            'at most 32 inputs',
          ),
        ),
      ),
      steps: pipe(array(StepSchema), maxLength(MAX_STEPS)),
    }),
    check(
      programNamesKnown,
      'a program reads its own registers and inputs, or the players’ inputs',
    ),
  )

export { ClimateProgramSchema, programNames }
export type { ClimateMoment, ClimateProgram, ClimateProgramStep, ClimateRef }
