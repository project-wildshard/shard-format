import { parse } from 'valibot'

import { bootMemoryCosts } from './boot-memory-cost.ts'
import { worstContentCost } from './budget.ts'
import { cookedImageSource } from './cooked-image-cost.ts'
import {
  ARMED_LINES,
  armedZone,
  ratchetNote,
  ratchetSeverity,
} from './memory-armed.ts'
import { runtimeAccountedBytes, RuntimeCostSchema } from './runtimeCost.ts'

import type { ZoneRef } from './memory-armed.ts'
import type { TierIndex } from './phone-files.ts'
import type { Shardfile } from './shardSchema.ts'

/** The hard loading ceiling in decimal bytes (J445). */
const MEMORY_HARD_BYTES: number = ARMED_LINES.loading
const GB = 1e9
const DIGITS = 1
const EMPTY_BYTES = 0

/** The refusal's words for an estimate over the hard line; empty under it. */
function overHardLine(bytes: number): string {
  if (bytes <= MEMORY_HARD_BYTES) {
    return ''
  }
  return ` (over the ${(MEMORY_HARD_BYTES / GB).toFixed(DIGITS)} GB phone line, J408: a phone would close the page)`
}

/** J445: the playing target reports. Only an armed zone over the loading
 * ceiling refuses. */
function hardLineIssue(
  kind: 'playing' | 'loading',
  bytes: number,
  zone?:
    | ZoneRef
    | Readonly<{ slug?: string | undefined; armed?: boolean; line: number }>,
): {
  readonly code: 'perf-playing-memory' | 'perf-loading-memory'
  readonly metric: string
  readonly actual: number
  readonly limit: number
  readonly severity: 'refusal' | 'warning'
} {
  // FP27c: a zone with its own line carries the catalogue's armed word beside its slug, as a ZoneRef does.
  const { slug, line } =
    typeof zone === 'object' && 'line' in zone
      ? {
          slug:
            zone.armed === undefined
              ? zone.slug
              : { slug: zone.slug, armed: zone.armed },
          line: zone.line,
        }
      : { slug: zone, line: ARMED_LINES[kind] }
  const severity = ratchetSeverity(slug, kind, { line, actual: bytes })
  const over =
    kind === 'playing'
      ? ` (over the ${(line / GB).toFixed(DIGITS)} GB playing target, J445)`
      : overHardLine(bytes)
  return {
    code: `perf-${kind}-memory`,
    metric: `worst ${kind} total bytes${over}${severity === 'warning' ? ratchetNote(slug) : ''}`,
    actual: bytes,
    limit: line,
    severity,
  }
}

/** The offline memory thresholds apply equally to a build and its report. */
function memoryLineIssues(
  cost: Readonly<Record<'playing' | 'loading', number>>,
  slug: ZoneRef,
): ReturnType<typeof hardLineIssue>[] {
  return (['playing', 'loading'] as const)
    .filter((kind): boolean => cost[kind] > ARMED_LINES[kind])
    .map((kind): ReturnType<typeof hardLineIssue> =>
      hardLineIssue(kind, cost[kind], slug),
    )
}

/**
 * MG6 epoch 3 (mini-estcal, 2026-11-17): the offline gates charge a runtime home from the engine base, never less a
 * matched pre-entry resident set. The phone-tier probe found that set live at the boot peak: the renderer's
 * ArrayBuffers stay at their peak after ready (509 of 531 MB in the largest shard, 484 and 284 in two more), so
 * subtracting `residentBaseMB` (685 and 671 MB in the two largest, against a 299 MB engine) dropped 386 and 372 MB
 * from the estimate.
 */
function runtimeOfflineBytes(input: unknown): number {
  const row = parse(RuntimeCostSchema, input)
  return runtimeAccountedBytes({
    ...row,
    residentBaseMB: row.engineBaseMB,
    imagesFirst: undefined,
  })
}

/** What the offline estimate knows of the product beyond its sections: the decoded engine images its cook mounts and,
 *  from MG6 epoch 5, the output index, so its terms count only the files a phone fetches. */
type MemoryContext =
  | ReadonlyMap<string, unknown>
  | Readonly<{
      sections: ReadonlyMap<string, unknown>
      mountedImages: number
      index?: TierIndex
      /** SF25: the image files the cook leaves raw, charged decoded and as RGBA. */
      rawImages?: ReadonlySet<string>
      judged?: 'upload' | 'stored'
      /** FP27b: the API catalogue's armed state for this shard; absent, the shard is not armed (FP27c). */
      armed?: boolean | ReadonlySet<string> | undefined
    }>

function memoryContext(context: MemoryContext): Readonly<{
  sections: ReadonlyMap<string, unknown>
  mountedImages: number
  index?: TierIndex
  rawImages?: ReadonlySet<string>
  judged?: 'upload' | 'stored'
  armed?: boolean | ReadonlySet<string> | undefined
}> {
  return context instanceof Map
    ? { sections: context, mountedImages: EMPTY_BYTES }
    : // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union's other arm
      (context as Readonly<{
        sections: ReadonlyMap<string, unknown>
        mountedImages: number
        index?: TierIndex
        rawImages?: ReadonlySet<string>
      }>)
}

/** Count cold-boot costs and any opaque runtime residency in offline admission. */
function offlineMemoryIssues(
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- format's shard type, read only
  source: Shardfile,
  context: MemoryContext,
): ReturnType<typeof hardLineIssue>[] {
  const { sections, mountedImages, index, rawImages, armed } =
    memoryContext(context)
  const native = source.runtime?.cost
  const runtime =
    native === undefined ? EMPTY_BYTES : runtimeOfflineBytes(native)
  const commons = Object.values(source.requires.commonsCosts).reduce(
    (sum, row): number => sum + row.decoded + row.gpu,
    EMPTY_BYTES,
  )
  // SF5g: a library image is charged as the KTX2 the cook makes from it (J525); SF25: one it leaves raw is not.
  const cost = worstContentCost(cookedImageSource(source, rawImages), {
    commons: runtime + commons,
    boot: bootMemoryCosts(source, sections, {
      mountedImages,
      index,
      rawImages,
    }),
  })
  return memoryLineIssues(cost, armedZone(source.identity.slug, armed))
}

export {
  MEMORY_HARD_BYTES,
  type MemoryContext,
  hardLineIssue,
  memoryLineIssues,
  memoryContext,
  offlineMemoryIssues,
  overHardLine,
  runtimeOfflineBytes,
}
