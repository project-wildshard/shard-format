// oxlint-disable typescript/prefer-readonly-parameter-types -- the steps write the shard in place
/** The migration chain's steps over one shard (J486): which steps run, in what order and how many sweeps, and the
 *  deleted fields mended after. `format-migrate.ts` reads the original and writes the copy around it. */
import { SHARDFILE_ADMISSION_LIMITS } from './admissionLimits.ts'
import { isPreparedCook } from './cook-preparation.ts'
import {
  declaredShardfileFormat,
  writeShardfileFormat,
} from './declared-format.ts'
import {
  INDEX,
  RECEIPT,
  listedRows,
  readJson,
  readSections,
  record,
} from './format-migrate-inventory.ts'
import { mendDeletedFields, versionBelow } from './format-migrations.ts'
import { assembleOutputShardfile } from './outputIndex.ts'
import { preflightShardfile } from './preflight.ts'
import { SHARDFILE_FLOOR, compareShardfileVersions } from './version.ts'

import type { CookData } from './cook-data.ts'
import type { FormatMigration, MigratingShard } from './format-migrations.ts'

const NONE = 0
const ONE = 1
const CAP = SHARDFILE_ADMISSION_LIMITS.sourceBytes
/** The rebuild's own refusals of a section total or a source past the cap (Codex fit r3: never a wire limit). */
const PAST_CAP =
  /^(?:Output sections exceed the source byte cap|Shardfile source exceeds admission cap)$/u

/** Refuse a format above the reader or below the floor. */
function checkWindow(from: unknown, to: string): string {
  if (typeof from !== 'string') {
    throw new TypeError('Original needs a format version')
  }
  if (compareShardfileVersions(from, to) > NONE) {
    throw new Error(`Format ${from} is newer than the reader's ${to}`)
  }
  if (compareShardfileVersions(from, SHARDFILE_FLOOR) < NONE) {
    throw new Error(`Format ${from} is below the floor ${SHARDFILE_FLOOR}`)
  }
  return from
}

/** The format version an index declares, as a string (the window's lower end once checked). */
function formatOf(index: Readonly<Record<string, unknown>>): string {
  return String(declaredShardfileFormat(index))
}

/** Whether a step runs: the file is below it, or sits at it with the shape a repair step mends (an in-place repair: at
 * or below it); never above the reader. */
function runs(
  step: Readonly<FormatMigration>,
  shard: Readonly<MigratingShard>,
  window: Readonly<{ from: string; to: string }>,
): boolean {
  if (compareShardfileVersions(step.to, window.to) > NONE) {
    return false
  }
  if (step.inPlace === true) {
    return (
      compareShardfileVersions(window.from, step.to) <= NONE &&
      step.repairs?.(shard) === true
    )
  }
  if (versionBelow(window.from, step.to)) {
    return true
  }
  return (
    compareShardfileVersions(window.from, step.to) === NONE &&
    step.repairs?.(shard) === true
  )
}

/** One sweep of the registry, each step checked on the shard as the steps before it left it. */
function sweep(
  shard: MigratingShard,
  plan: Readonly<{
    migrations: readonly FormatMigration[]
    window: Readonly<{ from: string; to: string }>
    onStep: ((id: string, shard: Readonly<MigratingShard>) => void) | undefined
  }>,
): FormatMigration[] {
  const ran: FormatMigration[] = []
  for (const step of plan.migrations) {
    if (runs(step, shard, plan.window)) {
      step.apply(shard)
      if (step.inPlace !== true) {
        writeShardfileFormat(shard.index, step.to)
      }
      plan.onStep?.(step.id, shard)
      ran.push(step)
    }
  }
  return ran
}

/** One pass: the paths the copy drops (the receipt, each section's old path); a sweep from the file's version; then
 *  sweeps of the repairs at the version it reached, until none runs (a later step can free the bytes an earlier repair
 *  needed, Codex fit r1), so one pass does what two would; then the deleted fields mended. A registry whose repairs
 *  never settle stops after as many sweeps as it has steps. */
function runChain(
  shard: MigratingShard,
  plan: Readonly<{
    migrations: readonly FormatMigration[]
    window: Readonly<{ from: string; to: string }>
    onStep: ((id: string, shard: Readonly<MigratingShard>) => void) | undefined
  }>,
): { gone: Set<string>; steps: FormatMigration[]; mended: readonly string[] } {
  const gone = new Set([
    RECEIPT,
    ...listedRows(shard.index['sections']).map(
      (row: Readonly<{ path: string }>): string => row.path,
    ),
  ])
  let ran = sweep(shard, plan)
  const steps = [...ran]
  for (
    let round = ONE;
    ran.length > NONE && round < plan.migrations.length;
    round += ONE
  ) {
    const reached = formatOf(shard.index)
    ran = sweep(shard, { ...plan, window: { ...plan.window, from: reached } })
    steps.push(...ran)
  }
  return { gone, steps, mended: mendDeletedFields(shard) }
}

/** Whether a step changes what is drawn, so the author preparation goes stale. */
function rendersAgain(steps: readonly FormatMigration[]): boolean {
  return steps.some(
    (step: Readonly<FormatMigration>): boolean =>
      step.affects.includes('render') || step.touches === 'files',
  )
}

/** The copy's preparation: none without a prepared cook, stale after a render step, else the author's. */
function preparationOf(
  cook: Readonly<CookData> | undefined,
  ran: readonly FormatMigration[],
  dropped: ReadonlySet<string> = new Set(),
): 'none' | 'stale' | 'author' {
  // A dropped repair ran inert: its render flags do not count
  const steps = ran.filter(
    (step: Readonly<FormatMigration>): boolean => !dropped.has(step.id),
  )
  if (!isPreparedCook(cook)) {
    return 'none'
  }
  return rendersAgain(steps) ? 'stale' : 'author'
}

/** Whether a refusal says a copy is past the source cap. */
function atCap(error: unknown): error is Error {
  return error instanceof Error && PAST_CAP.test(error.message)
}

/** The bytes an index lists for its sections. */
function listedBytes(index: Readonly<Record<string, unknown>>): number {
  return listedRows(index['sections']).reduce(
    (sum: number, row: Readonly<{ bytes: number }>): number => sum + row.bytes,
    NONE,
  )
}

/** Codex fit r3: any refusal of the assembled copy (the byte walk, the JSON node bound) is one the reader would make. */
function assembledRefusal(
  index: Readonly<Record<string, unknown>>,
  files: ReadonlyMap<string, Uint8Array>,
): Error | undefined {
  try {
    preflightShardfile(
      assembleOutputShardfile(index, readSections(files, index)),
    )
    return undefined
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

/** Why a written copy does not fit the source cap as admission measures it (its index, and its assembled source parsed
 *  in full, defaults filled), or undefined when it fits. Codex fit r2: the step-side estimate cannot see a cook rewrite
 *  or every default, so the runner measures the copy itself. Far below the cap it is not assembled. */
function pastCap(
  files: ReadonlyMap<string, Uint8Array>,
  current: boolean,
): Error | undefined {
  const index = record(readJson(files, INDEX), INDEX)
  const bytes = files.get(INDEX)?.length ?? NONE
  if (bytes > CAP || listedBytes(index) > CAP) {
    return new Error(
      `The migrated copy is past the source byte cap (index ${String(bytes)})`,
    )
  }
  // An older reader's copy is not assembled by this one
  return current ? assembledRefusal(index, files) : undefined
}

export {
  atCap,
  checkWindow,
  formatOf,
  pastCap,
  preparationOf,
  rendersAgain,
  runChain,
}
