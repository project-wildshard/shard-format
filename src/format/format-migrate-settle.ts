// oxlint-disable typescript/prefer-readonly-parameter-types -- a pass's shard is the steps' own, written in place
/** The runner's answer to a copy past the source cap (Codex fit r2, r3). It drops the last repair a pass ran and runs
 *  again from the original. Once a copy fits, it tries each dropped repair but the last back in, so an early oversized
 *  repair never takes a small later one with it. A pass's step callbacks wait until the pass is kept; a dropped repair
 *  is neither applied nor seen. */
import type { FormatMigration, MigratingShard } from './format-migrations.ts'

const NONE = 0
const ONE = 1

/** A registry with these repairs made inert: each still moves the version as it would, and fills nothing. */
function without(
  migrations: readonly FormatMigration[],
  dropped: ReadonlySet<string>,
): FormatMigration[] {
  return migrations.map((step: Readonly<FormatMigration>): FormatMigration =>
    dropped.has(step.id)
      ? { ...step, apply: (): void => undefined, repairs: (): boolean => false }
      : step,
  )
}

/** The last repair a pass ran that is not yet dropped: the one to drop when the copy is past the cap. */
function lastRepair(
  steps: readonly FormatMigration[],
  dropped: ReadonlySet<string>,
): string | undefined {
  for (let at = steps.length - ONE; at >= NONE; at -= ONE) {
    const step = steps[at]
    if (step?.repairs !== undefined && !dropped.has(step.id)) {
      return step.id
    }
  }
  return undefined
}

type OnStep =
  | ((id: string, shard: Readonly<MigratingShard>) => void)
  | undefined
/** What one pass gives back: its result (the copy and what it applied), the steps it ran and why its copy is past the
 *  cap, when it is. */
interface Pass<Result extends { readonly applied: readonly string[] }> {
  readonly result: Result
  readonly steps: FormatMigration[]
  readonly refusal: Error | undefined
}
type Run<Result extends { readonly applied: readonly string[] }> = (
  dropped: ReadonlySet<string>,
  onStep: OnStep,
) => Pass<Result>

/** One pass with these repairs dropped, its callbacks recorded. */
function attempt<Result extends { readonly applied: readonly string[] }>(
  run: Run<Result>,
  dropped: ReadonlySet<string>,
  watch: OnStep,
): Pass<Result> & { calls: [string, MigratingShard][] } {
  const calls: [string, MigratingShard][] = []
  const pass = run(
    dropped,
    watch === undefined
      ? undefined
      : (id: string, shard: Readonly<MigratingShard>): void => {
          calls.push([id, structuredClone(shard)])
        },
  )
  const kept = (id: string): boolean => !dropped.has(id)
  return {
    result: { ...pass.result, applied: pass.result.applied.filter(kept) },
    steps: pass.steps.filter((step: Readonly<FormatMigration>): boolean =>
      kept(step.id),
    ),
    refusal: pass.refusal,
    calls: calls.filter(([id]: readonly [string, unknown]): boolean =>
      kept(id),
    ),
  }
}

/** Passes until a copy fits, each dropping the last repair the one before ran; then the dropped set. */
function shrink<Result extends { readonly applied: readonly string[] }>(
  run: Run<Result>,
  watch: OnStep,
): {
  pass: Pass<Result> & { calls: [string, MigratingShard][] }
  dropped: Set<string>
} {
  const dropped = new Set<string>()
  let pass = attempt(run, dropped, watch)
  while (pass.refusal !== undefined) {
    const drop = lastRepair(pass.steps, dropped)
    if (drop === undefined) {
      throw pass.refusal
    }
    dropped.add(drop)
    pass = attempt(run, dropped, watch)
  }
  return { pass, dropped }
}

/** Passes until the copy fits, then the dropped repairs but the last tried back in; the kept pass's callbacks replayed
 *  (Codex fit r2, r3: a copy past the cap is never returned, and an early oversized repair never takes a small later
 *  one with it; a dropped repair is neither applied nor seen). */
function settle<Result extends { readonly applied: readonly string[] }>(
  run: Run<Result>,
  watch: OnStep,
): Result {
  let { pass, dropped } = shrink(run, watch)
  for (const id of [...dropped].slice(NONE, -ONE)) {
    const fewer = new Set(
      [...dropped].filter((other: string): boolean => other !== id),
    )
    const back = attempt(run, fewer, watch)
    if (back.refusal === undefined) {
      dropped = fewer
      pass = back
    }
  }
  for (const [id, shard] of pass.calls) {
    watch?.(id, shard)
  }
  return pass.result
}

export { settle, without }
