/**
 * Whether a data step's new section still fits the shard's source byte cap (`SHARDFILE_ADMISSION_LIMITS.sourceBytes`):
 * the sections' total, which output index admission holds every file to, and the assembled shardfile, which preflight
 * holds to the same cap and to the reader's 100,000-node JSON bound. A step that fills rows checks this before it writes, so a file near the cap stays one the
 * reader admits.
 *
 * It measures the copy the chain will write, not the shard as it stands mid-chain: every deleted field mended
 * (`format-migration-deleted.ts`), and the index as the rebuild writes it (`format-migrate-rebuild.ts`), with every
 * section row's bytes and hash and every pack's members and offsets projected from the sections as they now are. So
 * rows that steps earlier in the same pass rewrote count at their new width, and one pass admits what a second would.
 */
import { SHARDFILE_ADMISSION_LIMITS } from './admissionLimits.ts'
import {
  deletedFieldsIn,
  mendDeletedFields,
} from './format-migration-deleted.ts'
import { isJsonData } from './json.ts'
import { assembleOutputTransport } from './outputFields.ts'
import { assembleOutputFields, parseOutputIndex } from './outputIndex.ts'
import { validationSourceBytes } from './validationReceipt.ts'

import type { OutputIndex } from './outputIndex.ts'

type JsonRecord = Record<string, unknown>

const NONE = 0
const ONE = 1
const HEX = 16
/** A rebuilt row's hash, as long as the real one. */
const HASH_LENGTH = 64
const HASH = '0'.repeat(HASH_LENGTH)

/** What `fitsSourceBytes` reads of a migrating shard. */
interface FitShard {
  readonly index: Readonly<Record<string, unknown>>
  readonly sections: ReadonlyMap<string, unknown>
  readonly mounts?: ReadonlyMap<string, unknown>
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function recordsOf(value: unknown): JsonRecord[] {
  return Array.isArray(value)
    ? value.filter((item: unknown): item is JsonRecord => isRecord(item))
    : []
}

/** The shard's sections with `name` set to `section`, every deleted field mended as the chain mends the copy. A copy
 *  (deep only when there is something to mend), so the shard itself is never touched. */
function projected(
  shard: Readonly<FitShard>,
  name: string,
  section: unknown,
): { index: Readonly<JsonRecord>; sections: ReadonlyMap<string, unknown> } {
  const probe = {
    index: shard.index,
    sections: new Map([...shard.sections, [name, section]]),
    mounts: new Map(shard.mounts),
  }
  if (deletedFieldsIn(probe).length === NONE) {
    return probe
  }
  const copy = structuredClone(probe)
  // A field the chain drops or renames after its steps counts as it will be written, not as it is
  mendDeletedFields(copy)
  return copy
}

/** A stand-in 64-hex hash, distinct for each `at` (Codex fit r2: the index parser refuses two packed members or packs
 *  that share a hash, and a refused projection fell back to the raw count). */
function standIn(at: number): string {
  return (at + ONE).toString(HEX).padStart(HASH.length, '0')
}

/** A section row as the rebuild writes it: a schema, a 64-hex hash and its real bytes (Codex HA11 r2). */
function sectionRow(
  row: Readonly<JsonRecord>,
  name: string,
  section: Readonly<{ value: unknown; at: number }>,
): JsonRecord {
  return {
    name,
    path: `sections/${name}.json`,
    schema: `wildshard:${name}@1`,
    ...row,
    hash: standIn(section.at),
    bytes: validationSourceBytes(section.value).length,
  }
}

/** Each listed section row as the rebuild writes it, a new row for a section the index does not list yet, and each row
 *  whose section is gone dropped; with each rewritten row's old hash and new bytes, for its pack. */
function projectSections(
  index: Readonly<JsonRecord>,
  sections: ReadonlyMap<string, unknown>,
): { rows: JsonRecord[]; resized: Map<string, JsonRecord> } {
  const kept = recordsOf(index['sections']).filter(
    (row: Readonly<JsonRecord>): boolean => sections.has(String(row['name'])),
  )
  const names = new Set(
    kept.map((row: Readonly<JsonRecord>): string => String(row['name'])),
  )
  const rows = [
    ...kept.map((row: Readonly<JsonRecord>, at: number): JsonRecord =>
      sectionRow(row, String(row['name']), {
        value: sections.get(String(row['name'])),
        at,
      }),
    ),
    ...[...sections]
      .filter(([name]: readonly [string, unknown]): boolean => !names.has(name))
      .map(
        ([name, section]: readonly [string, unknown], at: number): JsonRecord =>
          sectionRow({}, name, { value: section, at: kept.length + at }),
      ),
  ]
  const resized = new Map(
    kept.map((row: Readonly<JsonRecord>, at: number): [string, JsonRecord] => [
      String(row['hash']),
      { hash: rows[at]?.['hash'], bytes: Number(rows[at]?.['bytes']) },
    ]),
  )
  return { rows, resized }
}

/** A pack as the rebuild writes it: each rewritten section member at its new bytes, offsets and the pack's own size
 *  summed again, every hash at full width. */
function projectPack(
  pack: Readonly<JsonRecord>,
  plan: Readonly<{ resized: ReadonlyMap<string, JsonRecord>; hash: string }>,
): JsonRecord {
  let offset = NONE
  const entries = recordsOf(pack['entries']).map(
    (entry: Readonly<JsonRecord>): JsonRecord => {
      const rewritten = plan.resized.get(String(entry['hash']))
      const bytes = Number(rewritten?.['bytes'] ?? entry['bytes'])
      // The rebuild writes each entry as these three, nothing else
      const row = { hash: rewritten?.['hash'] ?? entry['hash'], offset, bytes }
      offset += bytes
      return row
    },
  )
  return {
    ...pack,
    path: `blobs/pack/${plan.hash}.pack`,
    hash: plan.hash,
    bytes: offset,
    entries,
  }
}

/** The index the rebuild will write around `sections`: section rows and packs projected, and the cook row (a
 *  rewritten JSON mount changes it) at a full hash and its least width. The estimate is a lower bound, never above what
 *  the rebuild writes (Codex fit r2: a wider guess refused in pass one what fit in pass two); the runner measures the
 *  copy itself and drops the last repair while it does not fit (`format-migrate-chain.ts` `copyFits`). */
function projectIndex(
  index: Readonly<JsonRecord>,
  sections: ReadonlyMap<string, unknown>,
): JsonRecord {
  const { rows, resized } = projectSections(index, sections)
  const { packs, cook } = index
  const projectedPacks = Array.isArray(packs)
    ? {
        packs: recordsOf(packs).map(
          (pack: Readonly<JsonRecord>, at: number): JsonRecord =>
            projectPack(pack, { resized, hash: standIn(rows.length + at) }),
        ),
      }
    : {}
  const projectedCook = isRecord(cook)
    ? {
        cook: {
          ...cook,
          hash: HASH,
          bytes: NONE,
        },
      }
    : {}
  return { ...index, ...projectedPacks, ...projectedCook, sections: rows }
}

/** The bytes of an assembled source, past the cap when it passes the reader's JSON node and depth bound. */
function sourceBytes(assembled: unknown): number {
  // Codex fit r3: admission counts the JSON, not the canonical trailing newline
  return isJsonData(assembled)
    ? validationSourceBytes(assembled).length - ONE
    : SHARDFILE_ADMISSION_LIMITS.sourceBytes + ONE
}

/** The assembled shardfile's source bytes as admission measures it, or `undefined` when this file cannot be assembled
 *  mid-chain. Codex fit r1: the rebuild parses the index first, which fills defaults (`requires`' wire and cost
 *  floors), and parses each section, which fills its own; so it is measured both raw and parsed, and the larger
 *  counts. */
function assembledBytes(
  index: Readonly<Record<string, unknown>>,
  sections: ReadonlyMap<string, unknown>,
): number | undefined {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a mid-chain index, read only by the assembler, which throws on a shape it cannot read
  const listed = index as unknown as OutputIndex
  let raw: number | undefined = undefined
  try {
    raw = sourceBytes(assembleOutputTransport(listed, sections))
    const parsed = parseOutputIndex(index)
    return Math.max(raw, sourceBytes(assembleOutputFields(parsed, sections)))
  } catch {
    return raw
  }
}

/** Whether the shard, with `name` set to `section`, fits the source byte cap as sections, as an assembled file and as
 *  its rebuilt index, measured on the copy the chain will write. */
function fitsSourceBytes(
  shard: Readonly<FitShard>,
  name: string,
  section: unknown,
): boolean {
  const next = projected(shard, name, section)
  let total = NONE
  for (const value of next.sections.values()) {
    total += validationSourceBytes(value).length
  }
  const index = projectIndex(next.index, next.sections)
  const assembled = assembledBytes(index, next.sections) ?? NONE
  return (
    total <= SHARDFILE_ADMISSION_LIMITS.sourceBytes &&
    assembled <= SHARDFILE_ADMISSION_LIMITS.sourceBytes &&
    validationSourceBytes(index).length <=
      SHARDFILE_ADMISSION_LIMITS.sourceBytes
  )
}

export { fitsSourceBytes }
