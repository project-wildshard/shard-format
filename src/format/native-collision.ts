// oxlint-disable typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, eslint/id-length -- valibot's output rows have mutable types and nothing here writes them; a valibot schema nests its pipes; x, y and z are the format's axis names
/**
 * HOST-AUDIT HA11 (G6): `world/native-collision`, a native world's collision bake: the floor lattice and the primitive
 * solids a bake reader installs, in their order. The order is the physics handles' order, so a world that moves its bake
 * here from `world/physics` plays tick for tick as before. A platform data section, outside the Shardfile manifest: a
 * forest's thousands of solids would pass the manifest's 100,000-node and 2 MB caps, and every page's preflight would walk
 * them. It stands beside `terrain` (the drawn and queried height field); a server world's `bake.rows` reads it as
 * `{ section: 'world/native-collision' }`.
 */
import {
  array,
  check,
  exactOptional,
  finite,
  integer,
  literal,
  maxLength,
  maxValue,
  minValue,
  number,
  pipe,
  regex,
  strictObject,
  string,
  union,
} from 'valibot'

import {
  NativeGroundFileSchema,
  nativeBodySchema,
  nativeColliderRecordSchema,
} from './nativePhysics.ts'

import type { NativeWorld, NativeWorldInput } from './worldPhysics.ts'
import type { GenericSchema } from 'valibot'

const MAX_LATTICE = 65_535
const MAX_SOLIDS = 65_535
const MAX_PARKED = 4096
const MAX_ENCODED = 24_000_000
const VERSION = 1
const NONE = 0
const BOX = 1
const BALL = 2
const MESH = 6
const HULL = 9
const PIECE_SHAPES = [BOX, BALL, MESH, HULL] as const
const TAGGED_SHAPES = [BOX, BALL, HULL] as const
const BASE64 =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u

const real = pipe(number(), finite())
const count = pipe(number(), integer(), minValue(NONE), maxValue(MAX_LATTICE))
const xyz = strictObject({ x: real, y: real, z: real })
const encoded = pipe(string(), regex(BASE64), maxLength(MAX_ENCODED))

/** The native floor lattice a bake reads: a square of heights, inline or in a declared file (`world/physics` too). */
const NativeFloorSchema: GenericSchema<
  NativeWorldInput['ground'],
  NativeWorld['ground']
> = pipe(
  strictObject({
    rows: count,
    cols: count,
    heights: union([encoded, NativeGroundFileSchema]),
    friction: real,
    groups: real,
    scale: xyz,
    at: xyz,
  }),
  check((row): boolean => row.rows === row.cols, 'Native floor must be square'),
)

/** Exact admitted data: `world/physics`'s policy, floor and solids, with its parked bodies for one wave. */
type NativeCollision = Pick<
  NativeWorld,
  'version' | 'rig' | 'provenance' | 'ground' | 'solids' | 'parked'
>
type NativeCollisionInput = Pick<
  NativeWorldInput,
  'version' | 'rig' | 'provenance' | 'ground' | 'solids' | 'parked'
>

function bake(
  rig: 'segments' | 'axis',
  provenance: 'piece' | 'tagged',
): GenericSchema<NativeCollisionInput, NativeCollision> {
  const body = strictObject({
    id: string(),
    kind: string(),
    variant: string(),
    spec: nativeBodySchema(rig),
    seed: real,
    scale: real,
  })
  const shapes = provenance === 'piece' ? PIECE_SHAPES : TAGGED_SHAPES
  return strictObject({
    version: literal(VERSION),
    rig: literal(rig),
    provenance: literal(provenance),
    ground: NativeFloorSchema,
    solids: pipe(
      array(nativeColliderRecordSchema(shapes, provenance, true)),
      maxLength(MAX_SOLIDS),
    ),
    // HOST-AUDIT HA15 deletes this: bodies a roster keeps out of the world until it spawns them, which are no collision.
    // They ride here for one wave, so a world that moves its bake off `world/physics` keeps its dormant recipes.
    parked: exactOptional(pipe(array(body), maxLength(MAX_PARKED))),
  })
}

/** One id per parked body, each naming its own spec's kind and variant. */
function parkedOnce(row: NativeCollision): boolean {
  const parked = row.parked ?? []
  return (
    new Set(parked.map((body): string => body.id)).size === parked.length &&
    parked.every(
      (body): boolean =>
        body.kind === body.spec.kind && body.variant === body.spec.variant,
    )
  )
}

const NativeCollisionSchema: GenericSchema<
  NativeCollisionInput,
  NativeCollision
> = pipe(
  union([bake('segments', 'piece'), bake('axis', 'tagged')]),
  check(parkedOnce, 'Divergent or duplicate parked native body identity'),
)

export { NativeCollisionSchema, NativeFloorSchema }
export type { NativeCollision, NativeCollisionInput }
