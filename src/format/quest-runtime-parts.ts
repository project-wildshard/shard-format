// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, unicorn/max-nested-calls, eslint/id-length -- valibot's output rows have mutable types and nothing here writes them; the runtime parts read as one; a valibot schema nests its pipes; x, y, z, w and h are the wire's own keys
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  integer,
  literal,
  maxEntries,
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
  string,
  tuple,
  unknown,
  variant,
} from 'valibot'

import { isJsonData } from './json.ts'
import { NativeQuestFrameSchema } from './nativeQuestComposition.ts'
import { NpcDialogueRowSchema } from './npcs.ts'
import {
  QuestKillRowsSchema,
  QuestStepRowsSchema,
  QuestLeadPageSchema,
  QuestEffectSchema,
} from './questSteps.ts'
import { ReturnProgramWireDocumentSchema } from './returnProgramDocument.ts'

import type { QuestEffect, QuestKillRows } from './questSteps.ts'
import type { ReturnProgramDocumentInput } from './returnProgramDocument.ts'
import type { GenericSchema, InferOutput } from 'valibot'

const NONE = 0
const ONE = 1
const MAX_FEW = 8
const MAX_SMALL = 16
const MAX_SHORT = 32
const MAX_LIST = 64
const MAX_ID = 128
const MAX_TEXT = 256
const MAX_LONG = 2048

/** HOST-AUDIT HA19 (0.117): the runtime document's executable parts, in a module of their own so the quest table can
 *  name them without the runtime document (which reads `quests.ts`, which reads the table). */
const finiteValue = pipe(number(), finite())
interface QuestLeadRows {
  path: [number, number][]
  near: number
  first: number
  trot: number
  gone: number
  past: number
  nightAbove: number
}
/** Authored lead path and phase gates, measured by the original AS guest. */
const QuestLeadRowsSchema: GenericSchema<QuestLeadRows, QuestLeadRows> =
  strictObject({
    path: pipe(
      array(tuple([finiteValue, finiteValue])),
      minLength(ONE),
      maxLength(MAX_ID),
    ),
    near: pipe(finiteValue, minValue(NONE)),
    first: pipe(finiteValue, minValue(NONE)),
    trot: pipe(finiteValue, minValue(NONE)),
    gone: pipe(finiteValue, minValue(NONE)),
    past: pipe(finiteValue, minValue(NONE)),
    nightAbove: pipe(finiteValue, minValue(NONE), maxValue(ONE)),
  })
interface QuestDeathRow {
  when?: { kind?: string; variant?: string; label?: string }[]
  effects: (
    | { kind: 'flag'; flag: string }
    | { kind: 'kill' }
    | { kind: 'event'; event: string }
    | { kind: 'call'; name: string }
    | { kind: 'toast'; text: string }
  )[]
}
const deathName = pipe(string(), regex(/^[a-z][a-z0-9.:-]{0,127}$/u)),
  deathValue = pipe(string(), minLength(ONE), maxLength(MAX_TEXT))
const deathMatch = pipe(
  strictObject({
    kind: exactOptional(deathValue),
    variant: exactOptional(deathValue),
    label: exactOptional(deathValue),
  }),
  check(
    (row): boolean =>
      row.kind !== undefined ||
      row.variant !== undefined ||
      row.label !== undefined,
  ),
)
/** Exact ordered consequences; native owner callbacks and listener phases stay
 * with bindQuestDeathEffects rather than entering this data contract. */
const QuestDeathEffectsSchema: GenericSchema<unknown, QuestDeathRow[]> = pipe(
  array(
    strictObject({
      when: exactOptional(
        pipe(array(deathMatch), minLength(ONE), maxLength(MAX_SMALL)),
      ),
      effects: pipe(
        array(
          variant('kind', [
            strictObject({ kind: literal('flag'), flag: deathName }),
            strictObject({ kind: literal('kill') }),
            strictObject({ kind: literal('event'), event: deathName }),
            strictObject({ kind: literal('call'), name: deathName }),
            strictObject({
              kind: literal('toast'),
              text: pipe(string(), minLength(ONE), maxLength(MAX_LONG)),
            }),
          ]),
        ),
        minLength(ONE),
        maxLength(MAX_SHORT),
      ),
    }),
  ),
  maxLength(MAX_ID),
)

const id = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const text = pipe(string(), maxLength(MAX_LONG))
const names = pipe(array(text), maxLength(MAX_LIST))
const nonnegative = pipe(finiteValue, minValue(NONE))
const condition = strictObject({
  all: exactOptional(names),
  any: exactOptional(names),
  none: exactOptional(names),
})
interface Condition {
  all?: string[]
  any?: string[]
  none?: string[]
}

/** HA19 (0.117): a quest's step rules, what a talk, a follow or a kill does (`questSteps.ts`'s rows, under an id). */
interface QuestTableStepRules {
  id: string
  rules: InferOutput<typeof QuestStepRowsSchema>
  decision?: QuestStepDecision
}
/** HA19 quest-wasm (0.118): the zone's step decision. The engine asks the zone's compiled program, on the signal its
 *  `signals` row names for a finished talk, follow or kill, with the flags its `observations` read; each of that
 *  signal's `actions` channels the program answers non-zero commits its effects, in the row's order. The program
 *  decides the conditions; the rows hold the rewards. Actions are keyed by signal, so signals may share a channel (a
 *  zone's frame may have no channel to spare). It covers every signal step of `rules` (each with a target) only. */
interface QuestStepDecision {
  program: ReturnProgramDocumentInput
  signals: Record<string, { kind: QuestStepSignalKind; target: string }>
  observations: Record<string, { source: { flag: string }; on?: string }>
  actions: Record<string, Record<string, QuestEffect[]>>
}
const QUEST_STEP_SIGNAL_KINDS = [
  'talk',
  'kill',
  'collect',
  'lead',
  'follow',
  'interact',
] as const
type QuestStepSignalKind = (typeof QUEST_STEP_SIGNAL_KINDS)[number]
const declared = (
  program: ReturnProgramDocumentInput,
  kind: 'signals' | 'fields' | 'channels',
): Set<string> => {
  const table: unknown = Reflect.get(program.script, kind)
  if (typeof table !== 'object' || table === null) {
    return new Set()
  }
  return new Set(
    Object.values(table).filter(
      (name: unknown): name is string => typeof name === 'string',
    ),
  )
}
const QuestStepDecisionSchema: GenericSchema<unknown, QuestStepDecision> = pipe(
  strictObject({
    program: ReturnProgramWireDocumentSchema,
    signals: pipe(
      record(
        id,
        strictObject({
          kind: picklist(QUEST_STEP_SIGNAL_KINDS),
          target: id,
        }),
      ),
      maxEntries(MAX_LIST),
    ),
    observations: pipe(
      record(
        id,
        strictObject({
          source: strictObject({ flag: id }),
          on: exactOptional(id),
        }),
      ),
      maxEntries(MAX_LIST),
    ),
    actions: pipe(
      record(
        id,
        pipe(
          record(
            id,
            pipe(
              array(QuestEffectSchema),
              minLength(ONE),
              maxLength(MAX_SHORT),
            ),
          ),
          maxEntries(MAX_FEW),
        ),
      ),
      maxEntries(MAX_LIST),
    ),
  }),
  check(
    (row): boolean =>
      Object.values(row.observations).every(
        (entry): boolean =>
          entry.on === undefined || Object.hasOwn(row.signals, entry.on),
      ),
    'A step observation names a decision signal',
  ),
  check(
    (row): boolean =>
      Object.keys(row.actions).every((signal): boolean =>
        Object.hasOwn(row.signals, signal),
      ),
    'Step actions are keyed by a decision signal',
  ),
  check(
    (row): boolean =>
      new Set(
        Object.values(row.signals).map(
          (entry): string => `${entry.kind} ${entry.target}`,
        ),
      ).size === Object.keys(row.signals).length,
    'One decision signal a step signal',
  ),
  check((row): boolean => {
    const channels = declared(row.program, 'channels'),
      fields = declared(row.program, 'fields'),
      signals = declared(row.program, 'signals')
    return (
      Object.keys(row.signals).every((name): boolean => signals.has(name)) &&
      Object.keys(row.observations).every((name): boolean =>
        fields.has(name),
      ) &&
      Object.values(row.actions).every((actions): boolean =>
        Object.keys(actions).every((name): boolean => channels.has(name)),
      )
    )
  }, 'A step decision names only what its program declares'),
)
const stepSignal = (
  row: QuestTableStepRules['rules']['steps'][number],
): string | undefined =>
  (QUEST_STEP_SIGNAL_KINDS as readonly string[]).includes(row.kind) &&
  'target' in row
    ? `${row.kind} ${row.target}`
    : undefined
const QuestTableStepRulesSchema: GenericSchema<unknown, QuestTableStepRules> =
  pipe(
    strictObject({
      id,
      rules: QuestStepRowsSchema,
      decision: exactOptional(QuestStepDecisionSchema),
    }),
    check((row): boolean => {
      if (row.decision === undefined) {
        return true
      }
      const asked = new Set(
          Object.values(row.decision.signals).map(
            (entry): string => `${entry.kind} ${entry.target}`,
          ),
        ),
        steps = row.rules.steps.map(stepSignal)
      return (
        row.rules.guards.length === NONE &&
        steps.every((step): boolean => step !== undefined && asked.has(step)) &&
        [...asked].every((step): boolean => steps.includes(step))
      )
    }, 'A step decision covers every signal step of its rules, each with a target, and no other step'),
  )
/** HA19 (0.117): what a body's death does, in order (kill goals, events, calls), under an id. */
interface QuestTableDeaths {
  id: string
  rows: QuestDeathRow[]
}
const QuestTableDeathsSchema: GenericSchema<unknown, QuestTableDeaths> =
  strictObject({ id, rows: QuestDeathEffectsSchema })
/** HA19 (0.117): who speaks which reading (npc dialogue rows by speaker), and how a reading continues. */
interface QuestTableReadings {
  id: string
  speakers: Record<string, InferOutput<typeof NpcDialogueRowSchema>>
  continuation: { bare: string; wrapped: string[] }
}
const QuestTableReadingsSchema: GenericSchema<unknown, QuestTableReadings> =
  strictObject({
    id,
    speakers: record(text, NpcDialogueRowSchema),
    continuation: strictObject({ bare: text, wrapped: names }),
  })
/** HA19 (0.117): a chapter's lead, its server walk (path, phase gates, the program that walks it) and its page look. */
interface QuestTableLead {
  id: string
  walk: QuestLeadRows & { program: ReturnProgramDocumentInput }
  page: InferOutput<typeof QuestLeadPageSchema>
}
const QuestTableLeadSchema: GenericSchema<unknown, QuestTableLead> =
  strictObject({
    id,
    walk: strictObject({
      path: pipe(
        array(tuple([finiteValue, finiteValue])),
        minLength(ONE),
        maxLength(MAX_ID),
      ),
      near: nonnegative,
      first: nonnegative,
      trot: nonnegative,
      gone: nonnegative,
      past: nonnegative,
      nightAbove: pipe(finiteValue, minValue(NONE), maxValue(ONE)),
      program: ReturnProgramWireDocumentSchema,
    }),
    page: QuestLeadPageSchema,
  })
/** HA19 (0.117): one placed interactable. Its `kind` and `look` are words of the interactables kit the engine reads them
 *  with (`interact-table.ts`), so the table names no kind of its own; the kit refuses one it does not know. */
interface QuestTableInteraction {
  id: string
  kind: string
  at: { poi: 'world'; x: number; y: number; z: number; yaw: number }
  requires?: Condition
  lockedLabel?: string
  showWhen?: Condition
  sets?: string[]
  toast?: string
  label?: string
  look?: string
  color?: string
  item?: string
  touch?: boolean
  latch?: boolean
  w?: number
  h?: number
  opensWhen?: Condition
}
const word = pipe(string(), regex(/^[a-z][a-z0-9-]{0,63}$/u))
const interaction = strictObject({
  id: text,
  kind: word,
  at: strictObject({
    poi: literal('world'),
    x: finiteValue,
    y: finiteValue,
    z: finiteValue,
    yaw: finiteValue,
  }),
  requires: exactOptional(condition),
  lockedLabel: exactOptional(text),
  showWhen: exactOptional(condition),
  sets: exactOptional(names),
  toast: exactOptional(text),
  label: exactOptional(text),
  look: exactOptional(word),
  color: exactOptional(text),
  item: exactOptional(text),
  touch: exactOptional(boolean()),
  latch: exactOptional(boolean()),
  w: exactOptional(nonnegative),
  h: exactOptional(nonnegative),
  opensWhen: exactOptional(condition),
})
/** HA19 (0.117): the interactables a quest composition places, and the flags they read that nothing in them raises. */
interface QuestTableInteractions {
  id: string
  external: string[]
  rows: QuestTableInteraction[]
}
const QuestTableInteractionsSchema: GenericSchema<
  unknown,
  QuestTableInteractions
> = strictObject({
  id,
  external: names,
  rows: pipe(
    array(interaction),
    maxLength(MAX_TEXT),
    check(
      (rows): boolean =>
        new Set(rows.map((row): string => row.id)).size === rows.length,
      'each interactable id once',
    ),
  ),
})
/** HA19 (lane quest-wasm-2, 0.118): the server owners' own rows, each optional, so no zone ships a composition rows file
 *  for them: how a reading paces (its primary speaker, the beat between lines), the board's finish (the skin its claims
 *  earn, how many, and the skins it lists), the trader's counter (its pack, the finish it sells, who keeps it) and the
 *  lead's follow (the chapter step it walks in and the follow target it raises). `director` runs the page's chapter
 *  director (the table's `directors` row) on the server, kept to its output events' flag and phase effects. A trader
 *  needs its board. */
interface QuestTableServer {
  id: string
  reading?: { primary: string; delay: number }
  board?: { finish: string; claims: number; ids: string[] }
  trade?: { pack: string; finish: string; speaker: string }
  lead?: { step: string; target: string }
  director?: true
  frame?: InferOutput<typeof NativeQuestFrameSchema>
  secret?: QuestServerSecret
  spots?: unknown
  props?: unknown
  kills?: QuestKillRows
  nativeFeats?: true
  restoring?: true
}
/** HA19 (lane quest-wasm-3, 0.118): a chapter signal asked near a declared place for every player: the table's `stories`
 *  row whose chapter decision answers it, the signal, the place (`at`) and its floor, and the program that decides it
 *  (else the decision's own). */
interface QuestServerSecret {
  story: string
  signal: string
  at: [number, number, number]
  floorY: number
  program?: ReturnProgramDocumentInput
}
const word128 = pipe(string(), regex(/^[a-z][a-z0-9.:_-]{0,127}$/u))
const serverSecret = strictObject({
  story: id,
  signal: id,
  at: tuple([finiteValue, finiteValue, finiteValue]),
  floorY: finiteValue,
  program: exactOptional(ReturnProgramWireDocumentSchema),
})
/** HA19 (lane dw-quests-2, 0.118): the rest of a server quest's files, each beside the frame: the composition's own spot
 *  table (`spots`, the host's read spots) and its props (`props`), both plain bounded data as their files were; the kill
 *  steps the quest counts (`kills`, the kill steps file's rows); `nativeFeats` (the counters' unkinded feats count
 *  natively) and `restoring` (the props restore with a restored world). */
const serverData = pipe(
  unknown(),
  check(isJsonData, 'Server quest data must be plain bounded JSON'),
)
const FRAME_PARTS = [
  'spots',
  'props',
  'kills',
  'nativeFeats',
  'restoring',
] as const
const QuestTableServerSchema: GenericSchema<unknown, QuestTableServer> = pipe(
  strictObject({
    id,
    reading: exactOptional(
      strictObject({ primary: word128, delay: nonnegative }),
    ),
    board: exactOptional(
      pipe(
        strictObject({
          finish: word128,
          claims: pipe(finiteValue, integer(), minValue(NONE)),
          ids: pipe(array(word128), maxLength(MAX_LIST)),
        }),
        check(
          (board): boolean =>
            new Set(board.ids).size === board.ids.length &&
            board.ids.includes(board.finish),
          'A board lists its finish, each skin once',
        ),
      ),
    ),
    trade: exactOptional(
      strictObject({ pack: word128, finish: word128, speaker: word128 }),
    ),
    lead: exactOptional(strictObject({ step: word128, target: word128 })),
    director: exactOptional(literal(true)),
    frame: exactOptional(NativeQuestFrameSchema),
    secret: exactOptional(serverSecret),
    spots: exactOptional(serverData),
    props: exactOptional(serverData),
    kills: exactOptional(QuestKillRowsSchema),
    nativeFeats: exactOptional(literal(true)),
    restoring: exactOptional(literal(true)),
  }),
  check(
    (row): boolean => row.trade === undefined || row.board !== undefined,
    'A server trader needs its board',
  ),
  check(
    (row): boolean =>
      row.frame !== undefined ||
      FRAME_PARTS.every((part): boolean => row[part] === undefined),
    'A server row needs its frame for its spots, props, kill steps and switches',
  ),
)

export {
  QuestLeadRowsSchema,
  QuestDeathEffectsSchema,
  QUEST_STEP_SIGNAL_KINDS,
  QuestStepDecisionSchema,
  QuestTableStepRulesSchema,
  QuestTableDeathsSchema,
  QuestTableReadingsSchema,
  QuestTableLeadSchema,
  QuestTableInteractionsSchema,
  QuestTableServerSchema,
}
export type {
  QuestLeadRows,
  QuestDeathRow,
  QuestTableStepRules,
  QuestStepDecision,
  QuestStepSignalKind,
  QuestTableDeaths,
  QuestTableReadings,
  QuestTableLead,
  QuestTableInteraction,
  QuestTableInteractions,
  QuestTableServer,
  QuestServerSecret,
}
