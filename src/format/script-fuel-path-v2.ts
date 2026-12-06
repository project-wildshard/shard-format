/* oxlint-disable capitalized-comments, complexity, curly, id-length, max-depth, max-lines-per-function, max-statements, no-magic-numbers, no-plusplus, sort-vars, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn/no-array-callback-reference, unicorn/number-literal-case -- the region walk of scriptFuelV2.ts's v2BlockCosts, in its form; engine test/fixtures/v2Path.ts copies it line for line until engine takes this format */
/** WASM-HOST H2c: v2 fuel regions priced at their longest path. */
import type { V2Instruction } from './scriptModuleV2.ts'

/** WASM-HOST H2c: the same regions, each priced at its longest path instead of every instruction it holds. A call that
 * takes one `if` arm, one `br_table` case or an early exit runs no more than that path, so the charge still covers every
 * instruction run and no charge is added; an if/else or a switch pays for its longest arm, not all of them (H2b read
 * up to 4.18x over-billing on the hot path; meta support/wasm-host/H2C-*). Edges: fall-through, `if` to its arm or
 * past it, `else` past its `end`, a branch to past its block's `end`, and from a nested loop to wherever its body can
 * leave to. A return, `unreachable`, a branch to a loop (the loop charges again) or past the region ends a path. */
export function v2PathCosts(
  code: readonly V2Instruction[],
  constantCalls: ReadonlyMap<number, number> = new Map(),
): ReadonlyMap<number, number> {
  const exit = -1,
    ends = new Map<number, number>(),
    arms = new Map<number, number>(),
    open: number[] = []
  for (let i = 0; i < code.length; i++) {
    const op = code[i]?.op
    if (op === 0x02 || op === 0x03 || op === 0x04) open.push(i)
    else if (op === 0x05) {
      const at = open.at(-1)
      if (at !== undefined) arms.set(at, i)
    } else if (op === 0x0b) {
      const at = open.pop()
      if (at !== undefined) ends.set(at, i)
    }
  }
  const end = (at: number): number => ends.get(at) ?? code.length - 1,
    next: (readonly number[])[] = [],
    labels: number[] = []
  const target = (depth: number): number => {
    const at = labels[labels.length - 1 - depth]
    return at === undefined || code[at]?.op === 0x03 ? exit : end(at) + 1
  }
  for (let i = 0; i < code.length; i++) {
    const value = code[i],
      op = value?.op
    if (op === 0x0c) next.push([target(value?.args[0] ?? 0)])
    else if (op === 0x0d) next.push([i + 1, target(value?.args[0] ?? 0)])
    else if (op === 0x0e) next.push((value?.args ?? []).map(target))
    else if (op === 0x0f || op === 0x00) next.push([exit])
    else if (op === 0x04) next.push([i + 1, (arms.get(i) ?? end(i)) + 1])
    else if (op === 0x05) next.push([end(labels.at(-1) ?? -1) + 1])
    else next.push([i + 1])
    if (op === 0x02 || op === 0x03 || op === 0x04) labels.push(i)
    else if (op === 0x0b) labels.pop()
  }
  const costs = new Map<number, number>(),
    longest: number[] = []
  for (const [start, close] of [
    [0, code.length - 1],
    ...[...ends]
      .filter(([at]) => code[at]?.op === 0x03)
      .map(([at, last]) => [at + 1, last]),
  ]) {
    if (start === undefined || close === undefined)
      throw new Error('Invalid v2 region')
    for (let at = close; at >= start; at--) {
      const op = code[at]?.op
      let after = next[at] ?? [exit]
      if (op === 0x03) {
        // a nested loop is its own region; the path goes on wherever its body can leave to
        const last = end(at),
          out = new Set([last + 1])
        for (let j = at + 1; j <= last; j++)
          for (const to of next[j] ?? [])
            if (to !== exit && (to <= at || to > last + 1)) out.add(to)
        after = [...out]
      }
      let best = 0
      for (const to of after)
        if (to >= start && to <= close) best = Math.max(best, longest[to] ?? 0)
      longest[at] =
        1 +
        (op === 0x10 ? (constantCalls.get(code[at]?.args[0] ?? -1) ?? 0) : 0) +
        best
    }
    costs.set(start, longest[start] ?? 0)
  }
  return costs
}
