// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines, eslint/max-statements, eslint/max-lines-per-function, unicorn/max-nested-calls -- valibot's rows are mutable types nothing here writes; the split, the join and their rules read as one
/**
 * HOST-AUDIT HA7 (G5, G27, lane ha7-4): a post-graph look's home is `look/look`, not a named `look/post.json`. Its one
 * graph pass is a `look.post` entry: the post graph, with the `lowering` that fixes how the engine draws it (the pass
 * and program ids, links, targets, draws, settings, outputs, the output the chain displays, the texture links the
 * chain's bloom fills, the lent uniform set and its own scene pass). Its bloom side is the `look.style.chain` bloom
 * pass (`threshold`, `smoothing`, `radius`, `levels` as params); its uniforms are the chain graph pass's params; its
 * painted world is `look.painted` (the painterly host's rows, `PaintedWorldSchema`).
 *
 * `postLookRows` splits a row into those rows when they hold it whole (else undefined: the file stays); `postLookOf`
 * joins them back into the row the engine's post-graph look draws. Plain data, no three.js.
 */
import {
  array,
  check,
  custom,
  exactOptional,
  literal,
  maxLength,
  minLength,
  pipe,
  record,
  regex,
  safeParse,
  strictObject,
  string,
} from 'valibot'

import { isJsonData } from './json.ts'
import { PostGraphLookSchema } from './postGraphLook.ts'

import type { GenericSchema } from 'valibot'

type JsonRecord = Record<string, unknown>

/** How a lowered post pass is drawn: everything but its graph (valibot's mutable output shape). */
// oxlint-disable-next-line typescript/consistent-type-definitions -- valibot's output rows are type literals
type PostLowering = {
  pass: string
  program: string
  name: string
  links: string[]
  targets: JsonRecord
  draws: unknown[]
  settings: JsonRecord
  outputs: Record<string, string>
  display: string
  reads?: Record<string, 'bloom'>
  live?: string
  scene?: Record<string, never>
}

/** The generic rows a post-graph look becomes. */
interface PostLookRows {
  readonly post: readonly JsonRecord[]
  readonly chain: readonly JsonRecord[]
  readonly painted?: unknown
}

/** The look a post-graph look is read from. */
interface PostLookSource {
  readonly post?: readonly unknown[]
  readonly style?: unknown
  readonly painted?: unknown
}

const NONE = 0
const ONE = 1
/** `onePass`'s program row, and `lowered`'s drawing chain rows, by place. */
const CODE = 3
const DRAWN = 2
const LINKS = 64
const DRAWS = 16
const ID = 128
const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/u
/** The row's keys the rows hold; any other key keeps the file. */
const HELD = new Set([
  'passes',
  'sides',
  'composite',
  'inputs',
  'uniforms',
  'live',
  'scene',
  'painted',
])
/** The bloom side's params, as the chain bloom pass's. */
const BLOOM = ['threshold', 'smoothing', 'radius'] as const
const LEVELS = 'levels'
const SIDE = 'bloom'
const TIERS = ['phone', 'desktop']

const nameSchema = pipe(string(), regex(NAME))
const json = custom<unknown>(isJsonData, 'plain JSON data')

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A lowering: the pass's own rows, and the output it displays is one of its outputs. */
const PostLoweringSchema: GenericSchema<PostLowering, PostLowering> = pipe(
  strictObject({
    pass: nameSchema,
    program: nameSchema,
    name: pipe(string(), minLength(ONE), maxLength(ID)),
    links: pipe(array(nameSchema), maxLength(LINKS)),
    targets: record(nameSchema, json),
    draws: pipe(array(json), maxLength(DRAWS)),
    settings: record(nameSchema, json),
    outputs: record(nameSchema, nameSchema),
    display: nameSchema,
    reads: exactOptional(record(nameSchema, literal(SIDE))),
    live: exactOptional(pipe(string(), minLength(ONE), maxLength(ID))),
    scene: exactOptional(strictObject({})),
  }),
  check(
    (row: PostLowering): boolean => Object.hasOwn(row.outputs, row.display),
    'a lowered pass displays one of its outputs',
  ),
)

/** The row's one graph pass and its one program, when it has exactly that. */
function onePass(
  passes: unknown,
): readonly [string, JsonRecord, string, JsonRecord] | undefined {
  const entries = isRecord(passes) ? Object.entries(passes) : []
  const [only] = entries
  if (entries.length !== ONE || only === undefined || !isRecord(only[ONE])) {
    return undefined
  }
  const [pass, row] = only
  const programs = isRecord(row['programs'])
    ? Object.entries(row['programs'])
    : []
  const [program] = programs
  return programs.length === ONE &&
    program !== undefined &&
    isRecord(program[ONE])
    ? [pass, row, program[NONE], program[ONE]]
    : undefined
}

/** The bloom side as the chain's bloom pass (`false`: no side), when the sides are that one bloom or none. */
function bloomPass(sides: unknown): JsonRecord | false | undefined {
  if (!Array.isArray(sides) || sides.length > ONE) {
    return undefined
  }
  const side: unknown = sides[NONE]
  if (side === undefined) {
    return false
  }
  if (!isRecord(side) || side['bloom'] !== SIDE) {
    return undefined
  }
  const { tiers, levels } = side
  const params = Object.fromEntries(
    BLOOM.map((key: string): [string, unknown] => [key, side[key]]),
  )
  return {
    pass: SIDE,
    ...(tiers === undefined ? {} : { tiers }),
    params: levels === undefined ? params : { ...params, [LEVELS]: levels },
  }
}

/** The composite's side inputs as texture links the chain's bloom fills, when each reads the bloom. */
function readsOf(inputs: unknown): Record<string, 'bloom'> | undefined {
  if (!isRecord(inputs)) {
    return undefined
  }
  const rows = Object.entries(inputs)
  return rows.every(
    ([, input]: readonly [string, unknown]): boolean =>
      isRecord(input) && input['side'] === SIDE && input['output'] === SIDE,
  )
    ? Object.fromEntries(
        rows.map(([key]: readonly [string, unknown]): [string, 'bloom'] => [
          key,
          SIDE,
        ]),
      )
    : undefined
}

/** The uniforms as chain params, when each is a number. */
function numbers(uniforms: unknown): JsonRecord | undefined {
  return isRecord(uniforms) &&
    Object.values(uniforms).every(
      (value: unknown): boolean => typeof value === 'number',
    )
    ? uniforms
    : undefined
}

/** The pass's lowering from the row (undefined where a field is not the lowering's). */
function loweringOf(
  row: Readonly<JsonRecord>,
  pass: readonly [string, JsonRecord, string, JsonRecord],
  reads: Readonly<Record<string, 'bloom'>>,
): JsonRecord {
  const [id, body, program, code] = pass
  const composite = isRecord(row['composite']) ? row['composite'] : {}
  const { live, scene } = row
  return {
    pass: id,
    program,
    name: body['name'],
    links: code['links'],
    targets: body['targets'],
    draws: body['draws'],
    settings: body['settings'],
    outputs: body['outputs'],
    display: composite['output'],
    ...(Object.keys(reads).length === NONE ? {} : { reads }),
    ...(live === undefined ? {} : { live }),
    ...(scene === undefined ? {} : { scene }),
  }
}

/** The generic rows a post-graph look row becomes, when they hold it whole (its one graph pass, at most the one bloom
 * side, the side inputs from that bloom, number uniforms; nothing else); else undefined and the file stays. */
function postLookRows(row: unknown): PostLookRows | undefined {
  if (
    !isRecord(row) ||
    !safeParse(PostGraphLookSchema, row).success ||
    !Object.keys(row).every((key: string): boolean => HELD.has(key))
  ) {
    return undefined
  }
  const pass = onePass(row['passes'])
  const bloom = bloomPass(row['sides'])
  const reads = readsOf(row['inputs'])
  const uniforms = numbers(row['uniforms'])
  const composite = isRecord(row['composite']) ? row['composite'] : {}
  if (
    pass === undefined ||
    bloom === undefined ||
    reads === undefined ||
    uniforms === undefined ||
    composite['pass'] !== pass[NONE] ||
    (bloom === false) !== (Object.keys(reads).length === NONE)
  ) {
    return undefined
  }
  const lowering = loweringOf(row, pass, reads)
  if (!safeParse(PostLoweringSchema, lowering).success) {
    return undefined
  }
  const graph = {
    pass: 'graph',
    post: NONE,
    ...(Object.keys(uniforms).length === NONE ? {} : { params: uniforms }),
  }
  const { painted } = row
  return {
    post: [{ graph: pass[CODE]['graph'], lowering }],
    chain: bloom === false ? [graph] : [bloom, graph],
    ...(painted === undefined ? {} : { painted }),
  }
}

/** The style's chain rows. */
function chainOf(style: unknown): readonly JsonRecord[] {
  const chain = isRecord(style) ? style['chain'] : undefined
  return Array.isArray(chain)
    ? chain.filter((row: unknown): row is JsonRecord => isRecord(row))
    : []
}

/** The lowered `look.post` entries and the chain graph passes that draw each. */
function lowered(
  look: Readonly<PostLookSource>,
): readonly (readonly [number, JsonRecord, readonly JsonRecord[]])[] {
  const chain = chainOf(look.style)
  return (look.post ?? []).flatMap(
    (
      entry: unknown,
      index: number,
    ): (readonly [number, JsonRecord, readonly JsonRecord[]])[] =>
      isRecord(entry) && entry['lowering'] !== undefined
        ? [
            [
              index,
              entry,
              chain.filter(
                (row: Readonly<JsonRecord>): boolean =>
                  row['pass'] === 'graph' && row['post'] === index,
              ),
            ],
          ]
        : [],
  )
}

/** The chain's bloom pass when it carries the side's params. */
function chainBloom(look: Readonly<PostLookSource>): JsonRecord | undefined {
  const row = chainOf(look.style).find(
    (one: Readonly<JsonRecord>): boolean => one['pass'] === SIDE,
  )
  const params = isRecord(row?.['params']) ? row['params'] : {}
  return row !== undefined &&
    BLOOM.every((key: string): boolean => typeof params[key] === 'number')
    ? row
    : undefined
}

/** The post-graph look row the look's rows draw (`look/post.json`'s shape), or undefined when no chain graph pass
 * draws a lowered `look.post` entry (the rules refuse every other mix). */
function postLookOf(look: Readonly<PostLookSource>): JsonRecord | undefined {
  const [first] = lowered(look)
  const draw = first?.[DRAWN][NONE]
  const lowering = safeParse(PostLoweringSchema, first?.[ONE]['lowering'])
  if (first === undefined || draw === undefined || !lowering.success) {
    return undefined
  }
  const low = lowering.output
  const reads = Object.keys(low.reads ?? {})
  const bloom = chainBloom(look)
  const params = isRecord(bloom?.['params']) ? bloom['params'] : {}
  const { [LEVELS]: levels, ...side } = params
  const tiers = bloom?.['tiers'] ?? TIERS
  const sides =
    bloom === undefined || reads.length === NONE
      ? []
      : [
          {
            bloom: SIDE,
            tiers,
            ...side,
            ...(levels === undefined ? {} : { levels }),
          },
        ]
  return {
    passes: {
      [low.pass]: {
        name: low.name,
        programs: {
          [low.program]: { graph: first[ONE]['graph'], links: low.links },
        },
        targets: low.targets,
        draws: low.draws,
        settings: low.settings,
        outputs: low.outputs,
      },
    },
    sides,
    composite: { pass: low.pass, output: low.display },
    inputs: Object.fromEntries(
      reads.map((key: string): [string, JsonRecord] => [
        key,
        { side: SIDE, output: SIDE },
      ]),
    ),
    uniforms: isRecord(draw['params']) ? draw['params'] : {},
    ...(low.live === undefined ? {} : { live: low.live }),
    ...(low.scene === undefined ? {} : { scene: low.scene }),
    ...(look.painted === undefined ? {} : { painted: look.painted }),
  }
}

/** The checks no one schema makes: one lowered pass at most, drawn by exactly one chain graph pass; a bloom read needs
 * the chain's bloom with its side params; a painted world needs the lowered pass that draws it. */
function postLoweringRules(look: Readonly<PostLookSource>): string[] {
  const rows = lowered(look)
  const errors = rows.flatMap(
    ([index, entry, draws]: readonly [
      number,
      JsonRecord,
      readonly JsonRecord[],
    ]): string[] => {
      const at = `look.post[${String(index)}]`
      const lowering = isRecord(entry['lowering']) ? entry['lowering'] : {}
      const reads = isRecord(lowering['reads'])
        ? Object.keys(lowering['reads'])
        : []
      return [
        ...(draws.length === ONE
          ? []
          : [
              `${at}: a lowered pass is drawn by one look.style.chain graph pass`,
            ]),
        ...(reads.length === NONE || chainBloom(look) !== undefined
          ? []
          : reads.map(
              (key: string): string =>
                `${at}: reads ${key} needs a look.style.chain bloom pass with threshold, smoothing and radius`,
            )),
      ]
    },
  )
  return [
    ...errors,
    ...(rows.length > ONE ? ['look.post: at most one lowered pass'] : []),
    ...(look.painted !== undefined && rows.length === NONE
      ? [
          'look.painted: a painted world needs a lowered look.post pass to draw it',
        ]
      : []),
  ]
}

export type { PostLookRows, PostLookSource, PostLowering }
export { PostLoweringSchema, postLookOf, postLookRows, postLoweringRules }
