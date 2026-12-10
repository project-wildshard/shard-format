// oxlint-disable typescript/consistent-type-definitions -- part entries are type aliases (valibot entries need an index signature)
/**
 * HOST-AUDIT HA7 (G30): a world field's bytes and how a script writes one.
 *
 * **The baked layout.** A `bake` field's file is its cells and nothing else: no header. The grid is
 * `width = ceil((max[0] - min[0]) / cell)` cells along +x and `depth = ceil((max[1] - min[1]) / cell)` along +z. Cells
 * run row by row from `min[1]` (z) up, each row from `min[0]` (x) up, so cell (i, j) is at index `j * width + i`, its
 * centre at `min + (i + 0.5, j + 0.5) * cell`. A cell's `channels` values sit together (RGBA order), each in the row's
 * `encoding`, little-endian:
 *
 * - `u8` (the default): 0 to 255 for 0 to 1, one byte;
 * - `u16`: 0 to 65535 for 0 to 1, two bytes;
 * - `f16` and `f32`: the value itself, two or four bytes (IEEE 754 half or single).
 *
 * So the file is exactly `width * depth * channels * bytes` long, which admission checks.
 *
 * **The script write.** A `script` field is written by a shard's view script through the view command
 * `view.worldField` (id 106, `WORLD_FIELD_COMMANDS`): target the field, its row's place in `look.fields` (0 first;
 * only a `script` row takes writes), operands `[channel, x, z, radius, value, mode]` (view-world-field.ts): the
 * cells whose centres lie within `radius` metres of (x, z), and always the cell holding (x, z) even at radius 0, set
 * (`mode` 0), raised to at least (1) or lowered to at most (2) `value`, which the engine clamps to 0..1, each relaxing
 * back to `rest` over the row's `relax`. It is
 * a view id (100 up), so a sim row refuses it. The id sits in its own table until the engine lowers it, as the style
 * graph ops did, so `SCRIPT_COMMANDS` stays as engine lowers it today.
 */
import { exactOptional, picklist } from 'valibot'

import type { ExactOptionalSchema, GenericSchema } from 'valibot'

const NONE = 0
const ONE = 1
const WORLD_FIELD_ENCODINGS = ['u8', 'u16', 'f16', 'f32'] as const
type WorldFieldEncoding = (typeof WORLD_FIELD_ENCODINGS)[number]
const ENCODING_BYTES: Readonly<Record<WorldFieldEncoding, number>> = {
  u8: 1,
  u16: 2,
  f16: 2,
  f32: 4,
}

/** The view command a script writes a world field with (HA7), beside `SCRIPT_COMMANDS` until the engine lowers it. */
// oxlint-disable-next-line eslint/no-magic-numbers -- the ABI id is the table's own value, as in SCRIPT_COMMANDS
const WORLD_FIELD_COMMANDS: Readonly<{ 'view.worldField': 106 }> =
  Object.freeze({ 'view.worldField': 106 })

type WorldFieldByteEntries = {
  readonly encoding: ExactOptionalSchema<
    GenericSchema<WorldFieldEncoding>,
    undefined
  >
}
/** The field entries this module adds (spread into `look.fields` rows). */
const WORLD_FIELD_BYTE_ENTRIES: WorldFieldByteEntries = {
  encoding: exactOptional(picklist(WORLD_FIELD_ENCODINGS)),
}

/** What the byte rules read of a field row. */
type FieldBytes = {
  readonly id: string
  readonly channels: number
  readonly cell: number
  readonly min: readonly [number, number]
  readonly max: readonly [number, number]
  readonly file?: string
  readonly encoding?: WorldFieldEncoding
}

/** The exact byte length a baked field's file has. */
function worldFieldByteLength(row: FieldBytes): number {
  const width = Math.ceil((row.max[NONE] - row.min[NONE]) / row.cell)
  const depth = Math.ceil((row.max[ONE] - row.min[ONE]) / row.cell)
  return width * depth * row.channels * ENCODING_BYTES[row.encoding ?? 'u8']
}

/** Each baked field's file is exactly its layout's length (a file not at hand is the files rule's to refuse). */
function worldFieldByteErrors(
  fields: readonly FieldBytes[],
  bytesOf: (hash: string) => Uint8Array | undefined,
): string[] {
  return fields.flatMap((row: FieldBytes): string[] => {
    const bytes = row.file === undefined ? undefined : bytesOf(row.file)
    const want = worldFieldByteLength(row)
    return bytes === undefined || bytes.byteLength === want
      ? []
      : [
          `look.fields ${row.id}: its baked file is ${String(bytes.byteLength)} bytes, not the ${String(want)} its layout takes`,
        ]
  })
}

/** A baked world field whose file is not exactly its layout's bytes, as a validator warning (`assets` by hash; a
 *  file not in hand is skipped). Codex HA7 r1: a warning, not a refusal, so a bake written before this layout still
 *  admits; the D step makes it a refusal. */
function worldFieldWarnings(
  fields: readonly FieldBytes[],
  assets: ReadonlyMap<string, Uint8Array>,
): string[] {
  const errors = worldFieldByteErrors(
    fields,
    (hash: string): Uint8Array | undefined => assets.get(hash),
  )
  return errors.length === NONE
    ? []
    : [`world field files: ${errors.join('; ')}`]
}

export {
  ENCODING_BYTES,
  WORLD_FIELD_BYTE_ENTRIES,
  WORLD_FIELD_COMMANDS,
  WORLD_FIELD_ENCODINGS,
  worldFieldByteErrors,
  worldFieldByteLength,
  worldFieldWarnings,
}
export type { FieldBytes, WorldFieldEncoding }
