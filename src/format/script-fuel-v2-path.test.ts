/* oxlint-disable capitalized-comments, complexity, curly, id-length, max-lines, max-lines-per-function, max-params, max-statements, no-bitwise, no-inline-comments, no-negated-condition, no-plusplus, sort-vars, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls, unicorn/no-array-sort, unicorn/no-negated-condition, unicorn/number-literal-case, unicorn/numeric-separators-style -- a hand-built opcode interpreter and random program maker, written in script-fuel-path-v2.ts's form */
// WASM-HOST H2c: each v2 fuel region is priced at its longest path, not every instruction it holds. These tests run
// random structured programs through a small interpreter and prove a module charged that way never runs an instruction
// it has not paid for, and never pays more than H0's whole-region price.
import { describe, expect, test } from 'vitest'

import {
  v2PathCosts,
  v2SplitPoints,
  v2SplitStarts,
} from './script-fuel-path-v2.ts'
import { v2BlockCosts } from './scriptFuelV2.ts'

import type { V2Instruction } from './scriptModuleV2.ts'

const op = (code: number, ...args: number[]): V2Instruction => ({
  op: code,
  args,
  literal: undefined,
  at: 0,
  end: 0,
})
/** A deterministic 32-bit generator, so a failure names its seed. */
function rng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** A random structured body: plain ops, calls, blocks, loops, ifs with and without else, br_if, br and return. */
function program(random: () => number): V2Instruction[] {
  const code: V2Instruction[] = []
  const body = (depth: number, labels: number): void => {
    const length = 1 + Math.floor(random() * 6)
    for (let i = 0; i < length; i++) {
      const pick = random()
      if (depth < 4 && pick < 0.12) {
        code.push(op(0x02, 0x40))
        body(depth + 1, labels + 1)
        code.push(op(0x0b))
      } else if (depth < 4 && pick < 0.2) {
        code.push(op(0x03, 0x40))
        body(depth + 1, labels + 1)
        code.push(op(0x0b))
      } else if (depth < 4 && pick < 0.32) {
        code.push(op(0x04, 0x40))
        body(depth + 1, labels + 1)
        if (random() < 0.5) {
          code.push(op(0x05))
          body(depth + 1, labels + 1)
        }
        code.push(op(0x0b))
      } else if (labels > 0 && pick < 0.42)
        code.push(op(0x0d, Math.floor(random() * labels)))
      else if (labels > 0 && pick < 0.45)
        code.push(op(0x0c, Math.floor(random() * labels)))
      else if (pick < 0.47) code.push(op(0x0f))
      else if (pick < 0.55) code.push(op(0x10, 7))
      else
        for (let n = Math.floor(random() * 30); n >= 0; n--) code.push(op(0x6a))
    }
  }
  body(0, 0)
  code.push(op(0x0b))
  return code
}
/** Run `code` with conditions from `random`, charging each region as control reaches its start. Returns the lowest
 *  charged minus executed seen at any step; it must never go below zero. */
function slack(
  code: readonly V2Instruction[],
  costs: ReadonlyMap<number, number>,
  random: () => number,
  calls: number,
): number {
  const ends = new Map<number, { otherwise?: number; end: number }>(),
    open: number[] = []
  for (let i = 0; i < code.length; i++) {
    const value = code[i]?.op
    if (value === 0x02 || value === 0x03 || value === 0x04) open.push(i)
    else if (value === 0x05) {
      const at = open.at(-1)
      if (at !== undefined) ends.set(at, { otherwise: i, end: -1 })
    } else if (value === 0x0b) {
      const at = open.pop()
      if (at !== undefined) ends.set(at, { ...ends.get(at), end: i })
    }
  }
  const labels: number[] = []
  let pc = 0,
    charged = 0,
    executed = 0,
    lowest = 0,
    steps = 0
  const branch = (depth: number): void => {
    const target = labels[labels.length - 1 - depth]
    if (target === undefined) {
      pc = code.length
      return
    }
    labels.length -= depth
    if (code[target]?.op === 0x03) {
      pc = target + 1
      return
    }
    labels.pop()
    pc = (ends.get(target)?.end ?? code.length) + 1
  }
  while (pc < code.length && steps++ < 20_000) {
    charged += costs.get(pc) ?? 0
    const value = code[pc]
    if (value === undefined) break
    executed += 1 + (value.op === 0x10 ? calls : 0)
    lowest = Math.min(lowest, charged - executed)
    if (value.op === 0x02 || value.op === 0x03) {
      labels.push(pc)
      pc++
    } else if (value.op === 0x04) {
      const match = ends.get(pc)
      if (random() < 0.5) {
        labels.push(pc)
        pc++
      } else if (match?.otherwise !== undefined) {
        labels.push(pc)
        pc = match.otherwise + 1
      } else pc = (match?.end ?? code.length) + 1
    } else if (value.op === 0x05) {
      const at = labels.pop() ?? -1
      pc = (ends.get(at)?.end ?? code.length) + 1
    } else if (value.op === 0x0b) {
      labels.pop()
      pc++
    } else if (value.op === 0x0c) branch(value.args[0] ?? 0)
    else if (value.op === 0x0d) {
      if (
        random() <
        (code[labels[labels.length - 1 - (value.args[0] ?? 0)] ?? -1]?.op ===
        0x03
          ? 0.3
          : 0.5)
      )
        branch(value.args[0] ?? 0)
      else pc++
    } else if (value.op === 0x0f) pc = code.length
    else pc++
  }
  return lowest
}
describe('WASM-HOST H2c longest-path regions', () => {
  const calls = new Map([[7, 2]])
  test('every region is charged where H0 charged it, and never more', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const code = program(rng(seed)),
        whole = v2BlockCosts(code, calls),
        path = v2PathCosts(code, calls)
      expect(
        [...path.keys()].sort((a, b) => a - b),
        `seed ${seed}`,
      ).toEqual([...whole.keys()].sort((a, b) => a - b))
      for (const [at, cost] of path)
        expect(cost, `seed ${seed} at ${at}`).toBeLessThanOrEqual(
          whole.get(at) ?? 0,
        )
    }
  })
  test('no run ever executes an instruction it has not paid for', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const code = program(rng(seed)),
        costs = v2PathCosts(code, calls)
      for (let run = 0; run < 12; run++)
        expect(
          slack(code, costs, rng(seed * 100 + run), 2),
          `seed ${seed} run ${run}`,
        ).toBeGreaterThanOrEqual(0)
    }
  })
  test('the longest path is reached: some run pays exactly what it runs', () => {
    // straight code with one if/else: the longer arm runs when the condition holds
    const code = [
      op(0x6a),
      op(0x04, 0x40),
      ...Array.from({ length: 9 }, () => op(0x6a)),
      op(0x05),
      op(0x6a),
      op(0x0b),
      op(0x0b),
    ]
    // add, if, 9 adds, else (which jumps past the if's end), the body end
    expect(v2PathCosts(code, calls).get(0)).toBe(1 + 1 + 9 + 1 + 1)
    expect(v2BlockCosts(code, calls).get(0)).toBe(15)
  })
  test('a switch pays for its longest case, not every case', () => {
    // block block block (br_table 0 1 2) end 20 adds br 1 end 30 adds br 0 end 5 adds, end
    const adds = (n: number): V2Instruction[] =>
      Array.from({ length: n }, () => op(0x6a))
    const code = [
      op(0x02, 0x40),
      op(0x02, 0x40),
      op(0x02, 0x40),
      op(0x0e, 0, 1, 2),
      op(0x0b),
      ...adds(20),
      op(0x0c, 1),
      op(0x0b),
      ...adds(30),
      op(0x0c, 0),
      op(0x0b),
      ...adds(5),
      op(0x0b),
    ]
    // the longest case: the three opens, the table, 30 adds, its br, then the 5-add tail and the body end (a branch
    // lands past an `end`, never on it)
    expect(v2PathCosts(code, calls).get(0)).toBe(3 + 1 + 30 + 1 + 5 + 1)
    expect(v2BlockCosts(code, calls).get(0)).toBe(65)
  })
  test('an early return past a big tail is still priced for the tail (the path that runs it)', () => {
    const code = [
      op(0x6a),
      op(0x04, 0x40),
      op(0x0f),
      op(0x0b),
      ...Array.from({ length: 60 }, () => op(0x6a)),
      op(0x0b),
    ]
    // add, if (false: past its end), 60 adds, the body end
    expect(v2PathCosts(code, calls).get(0)).toBe(1 + 1 + 60 + 1)
  })
  test('a nested loop is its own region, and the path goes on where it can leave to', () => {
    // block loop (add br_if 1 add br 0) end 10 adds end, end : the loop can leave past the block, skipping the 10 adds
    const code = [
      op(0x02, 0x40),
      op(0x03, 0x40),
      op(0x6a),
      op(0x0d, 1),
      op(0x6a),
      op(0x0c, 0),
      op(0x0b),
      ...Array.from({ length: 10 }, () => op(0x6a)),
      op(0x0b),
      op(0x0b),
    ]
    const costs = v2PathCosts(code, calls)
    expect(costs.get(2)).toBe(4) // add, br_if, add, br: the loop's end is never reached
    expect(costs.get(0)).toBe(1 + 1 + 10 + 1 + 1)
  })
  test('with splits at any floor, no run executes an instruction it has not paid for', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const code = program(rng(seed))
      for (const splits of [
        v2SplitPoints(code),
        v2SplitStarts(code, calls, 1),
        v2SplitStarts(code, calls, 8),
        v2SplitStarts(code, calls, 40),
      ]) {
        const costs = v2PathCosts(code, calls, splits)
        for (let run = 0; run < 6; run++)
          expect(
            slack(code, costs, rng(seed * 100 + run), 2),
            `seed ${seed} run ${run}`,
          ).toBeGreaterThanOrEqual(0)
      }
    }
  })
  test('a split outside a split point is refused', () => {
    const code = [op(0x6a), op(0x6a), op(0x0b)]
    expect(() => v2PathCosts(code, calls, new Set([1]))).toThrow(
      'V2 split outside a split point',
    )
  })
  test('a big arm a call skips is split off, so skipping it costs nothing', () => {
    // add, if (60 adds) end, add, end: the arm is its own region, priced 60 plus its end
    const code = [
      op(0x6a),
      op(0x04, 0x40),
      ...Array.from({ length: 60 }, () => op(0x6a)),
      op(0x0b),
      op(0x6a),
      op(0x0b),
    ]
    const splits = v2SplitStarts(code, calls, 48),
      costs = v2PathCosts(code, calls, splits)
    expect([...splits]).toEqual([2])
    expect(costs.get(0)).toBe(1 + 1 + 1 + 1)
    expect(costs.get(2)).toBe(61)
  })
  test('a run of small br_ifs guarding one big tail pays one split, not one each', () => {
    const guards = Array.from({ length: 5 }, () => [
      op(0x6a),
      op(0x0d, 0),
    ]).flat()
    const code = [
      op(0x02, 0x40),
      ...guards,
      ...Array.from({ length: 60 }, () => op(0x6a)),
      op(0x0b),
      op(0x0b),
    ]
    expect([...v2SplitStarts(code, calls, 48)]).toEqual([11])
  })
})
