/**
 * Whether a data step's new section still fits the shard's source byte cap (`SHARDFILE_ADMISSION_LIMITS.sourceBytes`):
 * the sections' total, which output index admission holds every file to, and the assembled shardfile, which preflight
 * holds to the same cap and to the reader's 100,000-node JSON bound. A step that fills rows checks this before it writes, so a file near the cap stays one the
 * reader admits.
 */
import { SHARDFILE_ADMISSION_LIMITS } from './admissionLimits.ts'
import { isJsonData } from './json.ts'
import { assembleOutputTransport } from './outputFields.ts'
import { validationSourceBytes } from './validationReceipt.ts'

import type { OutputIndex } from './outputIndex.ts'

const NONE = 0
const ONE = 1
/** A rebuilt row's hash, as long as the real one. */
const HASH_LENGTH = 64
const HASH = '0'.repeat(HASH_LENGTH)

/** What `fitsSourceBytes` reads of a migrating shard. */
interface FitShard {
  readonly index: Readonly<Record<string, unknown>>
  readonly sections: ReadonlyMap<string, unknown>
}

/** The shard's sections with `name` set to `section`. */
function withSection(
  sections: ReadonlyMap<string, unknown>,
  name: string,
  section: unknown,
): Map<string, unknown> {
  return new Map([...sections, [name, section]])
}

/** The index with a row for `name` when it lists none. */
function withRow(
  index: Readonly<Record<string, unknown>>,
  name: string,
): Record<string, unknown> {
  const { sections } = index
  const rows: unknown[] = Array.isArray(sections) ? sections : []
  const listed = rows.some(
    (row: unknown): boolean =>
      typeof row === 'object' &&
      row !== null &&
      'name' in row &&
      row.name === name,
  )
  // Codex HA11 r2: the row as the rebuild writes it (a schema, a 64-hex hash, the bytes), so its size counts in full
  // Codex HA9 r1: a listed row's bytes grow with its section, so count it at the cap's width too
  return listed
    ? {
        ...index,
        sections: rows.map((row: unknown): unknown =>
          typeof row === 'object' &&
          row !== null &&
          'name' in row &&
          row.name === name
            ? { ...row, bytes: SHARDFILE_ADMISSION_LIMITS.sourceBytes }
            : row,
        ),
      }
    : {
        ...index,
        sections: [
          ...rows,
          {
            name,
            path: `sections/${name}.json`,
            schema: `wildshard:${name}@1`,
            hash: HASH,
            bytes: SHARDFILE_ADMISSION_LIMITS.sourceBytes,
          },
        ],
      }
}

/** The assembled shardfile's source bytes (past the cap when it passes the reader's JSON node and depth bound), or
 *  `undefined` when this file cannot be assembled mid-chain. */
function assembledBytes(
  index: Readonly<Record<string, unknown>>,
  sections: ReadonlyMap<string, unknown>,
): number | undefined {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a mid-chain index, read only by the assembler, which throws on a shape it cannot read
  const listed = index as unknown as OutputIndex
  try {
    const assembled = assembleOutputTransport(listed, sections)
    return isJsonData(assembled)
      ? validationSourceBytes(assembled).length
      : SHARDFILE_ADMISSION_LIMITS.sourceBytes + ONE
  } catch {
    return undefined
  }
}

/** Whether the shard, with `name` set to `section`, fits the source byte cap as sections and as an assembled file. */
function fitsSourceBytes(
  shard: Readonly<FitShard>,
  name: string,
  section: unknown,
): boolean {
  const next = withSection(shard.sections, name, section)
  let total = NONE
  for (const value of next.values()) {
    total += validationSourceBytes(value).length
  }
  const index = withRow(shard.index, name)
  const assembled = assembledBytes(index, next) ?? NONE
  return (
    total <= SHARDFILE_ADMISSION_LIMITS.sourceBytes &&
    assembled <= SHARDFILE_ADMISSION_LIMITS.sourceBytes &&
    validationSourceBytes(index).length <=
      SHARDFILE_ADMISSION_LIMITS.sourceBytes
  )
}

export { fitsSourceBytes }
