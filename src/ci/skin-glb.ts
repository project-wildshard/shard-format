// ZONE-SNAPSHOTS ZS5 (J507): a skin GLB's first mesh's POSITION accessor, for skin-variants-fixture.ts: it finds the
// corpus export's look whose GLB keeps plain floats, and alters one position to make a second skin.
// oxlint-disable-next-line import/no-nodejs-modules -- An offline test helper hashes the committed corpus.
import { createHash } from 'node:crypto'

import { array, number, object, optional, parse, string } from 'valibot'

import type { InferOutput } from 'valibot'

const names = array(string())
const offsetSchema = object({ byteOffset: optional(number()) })
const accessorSchema = object({
  componentType: number(),
  bufferView: number(),
  byteOffset: optional(number()),
})
const primitiveSchema = object({ attributes: object({ POSITION: number() }) })
const meshSchema = object({ primitives: array(primitiveSchema) })
const glbFixtureSchema = object({
  meshes: array(meshSchema),
  accessors: array(accessorSchema),
  bufferViews: array(offsetSchema),
  extensionsUsed: optional(names),
})

const GLB_JSON_LENGTH = 12
const GLB_JSON_START = 20
const ZERO = 0
/** The FLOAT component type of glTF. */
const FLOAT_COMPONENT = 5126

/** A file's sha256, hex. */
function hash(value: Readonly<Uint8Array>): string {
  return createHash('sha256').update(value).digest('hex')
}

/** A GLB's JSON chunk length, document and first mesh's POSITION accessor; `plain` when that accessor is float data
 *  as stored (no meshopt-packed buffers). */
function positionAccessor(glb: Readonly<Uint8Array>): {
  readonly length: number
  readonly doc: InferOutput<typeof glbFixtureSchema>
  readonly accessor: InferOutput<typeof accessorSchema> | undefined
  readonly plain: boolean
} {
  const length = new DataView(glb.buffer, glb.byteOffset).getUint32(
    GLB_JSON_LENGTH,
    true,
  )
  const json: unknown = JSON.parse(
    new TextDecoder().decode(
      glb.subarray(GLB_JSON_START, GLB_JSON_START + length),
    ),
  )
  const doc = parse(glbFixtureSchema, json)
  const index = doc.meshes[ZERO]?.primitives[ZERO]?.attributes.POSITION
  const accessor = index === undefined ? undefined : doc.accessors[index]
  const packed =
    doc.extensionsUsed?.includes('EXT_meshopt_compression') ?? false
  return {
    length,
    doc,
    accessor,
    plain: !packed && accessor?.componentType === FLOAT_COMPONENT,
  }
}

export { FLOAT_COMPONENT, hash, positionAccessor }
