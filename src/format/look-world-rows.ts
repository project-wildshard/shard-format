/**
 * HOST-AUDIT HA7 (G5, lane ha7-5): the rest of a `look/toon` section has generic homes on `look/look`, rows any look may
 * name: `look.style.fog` (a colour-ramp fog), `look.style.shadows` (the shadow rig), `look.ground` (a baked terrain mesh
 * and its slab drawn in look materials, and the materials the low-poly kit's variants lend) and `look.backdrop` (a
 * graph dome and instanced cloud puffs at sky depth, and the numeric channel group that drives them). The section's
 * light is already `look.style.lighting`'s toon preset (HA7) and its day the first `world/days` row (HA6). Its `id` has
 * no home: the engine keys the look's state by the shard.
 *
 * `toonLookRows` splits a section into the rows; `toonLookOf` joins them back into the section the engine draws.
 */
import {
  array,
  boolean,
  check,
  exactOptional,
  finite,
  integer,
  literal,
  maxLength,
  maxValue,
  minLength,
  minValue,
  number,
  picklist,
  pipe,
  record,
  safeParse,
  strictObject,
  string,
  tuple,
} from 'valibot'

import { drawsToonDome } from './look-day-rules.ts'
import { ToonLookSchema } from './toonLook.ts'

import type { GenericSchema } from 'valibot'

type Rgb = [number, number, number]
type Puff = [number, number, number, number, number, number, number]
type JsonRecord = Record<string, unknown>

/** A colour-ramp fog: from `start` to `end` metres toward the horizon colour `near`, the sky's `zenith` above. */
interface RampFog {
  start: number
  end: number
  near: Rgb
  zenith: Rgb
  order: number
}
/** The shadow rig: the tier rig, or the phone's split cascades, and its filter, fade and biases. */
interface ShadowRig {
  rig: 'tier' | 'phoneSplits'
  filter?: 'tent'
  fade?: boolean
  normalBias: number
  radius: number
  texelBias?: 'phone'
  depth16?: 'phone'
  phoneFar?: number
}
/** A baked terrain: its ground and slab meshes (files), the look materials they draw in, and each kit variant's. */
interface LookGround {
  materials: { ground: string; slab: string }
  files: { ground: string; slab: string }
  kit: Record<string, string>
}
/** A graph dome and instanced cloud puffs at sky depth, the channel group that drives them, and the midday palette. */
interface LookBackdrop {
  name: string
  channels: string
  dome: {
    look: string
    radius: number
    segments: [number, number]
    order: number
  }
  clouds: { look: string; order: number; puffs: Puff[]; detail: number }
  midday: { zenith: Rgb; horizon: Rgb; cloudLit: Rgb; sunGlow: Rgb }
  environment: { near: number; far: number }
  crisp: number
}
/** A toon section's four rows. */
interface ToonLookRows {
  fog: RampFog
  shadows: ShadowRig
  ground: LookGround
  backdrop: LookBackdrop
}

const LEAST = 0.0001
const FIRST = 0
const ONE = 1
const MAX_ID = 256
const NEAREST_FAR = 30
const FURTHEST_FAR = 200
const MAX_DETAIL = 3
const MAX_PUFFS = 8192
/** The id the joined section carries: the state the engine keeps is keyed by the shard and this. */
const TOON_ROWS_ID = 'look'

const scalar = pipe(number(), finite())
const positive = pipe(scalar, minValue(LEAST))
const count = pipe(positive, integer())
const rgb = tuple([scalar, scalar, scalar])
const id = pipe(string(), minLength(ONE), maxLength(MAX_ID))
const pairOf = strictObject({ ground: id, slab: id })
const phoneFar = pipe(number(), minValue(NEAREST_FAR), maxValue(FURTHEST_FAR))
const puffRow = tuple([
  scalar,
  scalar,
  scalar,
  positive,
  scalar,
  scalar,
  scalar,
])
const puffs = pipe(array(puffRow), minLength(ONE), maxLength(MAX_PUFFS))
const detail = pipe(scalar, integer(), minValue(ONE), maxValue(MAX_DETAIL))

const RampFogSchema: GenericSchema<RampFog, RampFog> = pipe(
  strictObject({
    start: scalar,
    end: scalar,
    near: rgb,
    zenith: rgb,
    order: scalar,
  }),
  check(
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- valibot's check hands the parsed row
    (fog: RampFog): boolean => fog.start < fog.end,
    'a ramp fog starts before it ends',
  ),
)
const ShadowRigSchema: GenericSchema<ShadowRig, ShadowRig> = strictObject({
  rig: picklist(['tier', 'phoneSplits']),
  filter: exactOptional(literal('tent')),
  fade: exactOptional(boolean()),
  normalBias: scalar,
  radius: scalar,
  texelBias: exactOptional(literal('phone')),
  depth16: exactOptional(literal('phone')),
  phoneFar: exactOptional(phoneFar),
})
const LookGroundSchema: GenericSchema<LookGround, LookGround> = strictObject({
  materials: pairOf,
  files: pairOf,
  kit: record(id, id),
})
const LookBackdropSchema: GenericSchema<LookBackdrop, LookBackdrop> =
  strictObject({
    name: id,
    channels: id,
    dome: strictObject({
      look: id,
      radius: positive,
      segments: tuple([count, count]),
      order: scalar,
    }),
    clouds: strictObject({
      look: id,
      order: scalar,
      puffs,
      detail,
    }),
    midday: strictObject({
      zenith: rgb,
      horizon: rgb,
      cloudLit: rgb,
      sunGlow: rgb,
    }),
    environment: strictObject({ near: positive, far: positive }),
    crisp: scalar,
  })

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A toon section's rows, when it is a toon section that names no light (the light is the style's toon preset). */
function toonLookRows(section: unknown): ToonLookRows | undefined {
  const parsed = safeParse(ToonLookSchema, section)
  if (!parsed.success || parsed.output.lighting !== undefined) {
    return undefined
  }
  const { fog, shadows, ground, sky } = structuredClone(parsed.output)
  const { name, channels, dome, clouds, midday, environment, crisp } = sky
  return {
    fog,
    shadows,
    ground,
    backdrop: { name, channels, dome, clouds, midday, environment, crisp },
  }
}

/** The toon section the rows of `look` stand for (its day the first `world/days` row's, its light the style's), when
 * the look names all four. */
function toonLookOf(look: unknown): JsonRecord | undefined {
  const style = isRecord(look) ? look['style'] : undefined
  const fog = isRecord(style) ? style['fog'] : undefined
  const shadows = isRecord(style) ? style['shadows'] : undefined
  const ground = isRecord(look) ? look['ground'] : undefined
  const sky = isRecord(look) ? look['backdrop'] : undefined
  if (
    fog === undefined ||
    shadows === undefined ||
    ground === undefined ||
    sky === undefined
  ) {
    return undefined
  }
  return { id: TOON_ROWS_ID, fog, shadows, ground, sky }
}

/** A look's ground or backdrop draws as the toon look: with the style's fog and shadows, the toon light preset, and
 * the first `world/days` row's toon sky. */
function lookWorldRowsRules(look: unknown, days: readonly unknown[]): string[] {
  const named =
    isRecord(look) &&
    (look['ground'] !== undefined || look['backdrop'] !== undefined)
  if (!named) {
    return []
  }
  const { style } = look
  const lighting = isRecord(style) ? style['lighting'] : undefined
  return [
    ...(toonLookOf(look) === undefined
      ? [
          'look.ground and look.backdrop draw with look.style.fog and look.style.shadows: name all four',
        ]
      : []),
    ...(isRecord(lighting) && lighting['preset'] === 'toon'
      ? []
      : [
          "look.ground and look.backdrop draw in look.style.lighting's toon preset",
        ]),
    ...(drawsToonDome(days[FIRST])
      ? []
      : [
          "look.backdrop draws the first world/days row's toon sky with its curves and its placed cloud puffs",
        ]),
  ]
}

export type { LookBackdrop, LookGround, RampFog, ShadowRig, ToonLookRows }
export {
  LookBackdropSchema,
  LookGroundSchema,
  RampFogSchema,
  ShadowRigSchema,
  TOON_ROWS_ID,
  lookWorldRowsRules,
  toonLookOf,
  toonLookRows,
}
