#!/usr/bin/env node
// Zone-words guard (meta HOST-AUDIT HA3 and HA5, ported from engine's src/scripts/zone-words-guard.mjs): shard-format's
// source and docs name no zone: code, comments, prose or data. Counts zone names (a pinned zone's slug or display name:
// one word, or two words in a row) split on camelCase, kebab and snake so `fooPineBar` and `nine-dragon` count and
// `spine` does not. Scope: every text file under src/ and docs/ (code, Markdown, JSON), and packages/' code. Out of
// it, as in engine's guard: tests and proofs (a test names the pin it loads), fixtures and goldens (test data),
// generated files (src/format/lock/), and the guards' own name lists. Data that records real uploads by zone (the
// corpus export, corpus/usage.json, corpus/contract-users.json, the memory sweep) lives in corpus/, out of scope.
// The baseline (src/scripts/zone-words-guard.baseline.json) may only shrink: a new file, or a listed file with more
// than its count, fails; a smaller count passes and asks for `--prune`. It is empty: HA3's done-when for the format.
// Paths: no tracked path outside project/ (the history) names a zone either, held by its own shrink-only list,
// src/scripts/zone-words-guard.paths.json (empty). One segment is the product's, not ours: a built shard folder's
// `mounts/shardfiles/<slug>/` is its own layout, inside its tree hash, so the corpus export keeps it and the rule reads
// past it.
import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], {cwd: import.meta.dirname, encoding: 'utf8'}).trim()
const BASELINE_FILE = join(import.meta.dirname, 'zone-words-guard.baseline.json')
const PATHS_FILE = join(import.meta.dirname, 'zone-words-guard.paths.json')
/** Every text file under these. */
const SCOPE = ['src/', 'docs/']
/** Only code under these. */
const CODE_SCOPE = ['packages/']
const TEXT = /\.(?:[cm]?[jt]sx?|mts|md|json)$/u
const CODE = /\.(?:[cm]?[jt]sx?|mts)$/u
const SKIP = /(?:\.test\.|\.proof\.|\.golden\.|\.generated\.|\/generated\/|\/fixtures\/|\.d\.m?ts$|^src\/format\/lock\/)/u
/** The guards' own name lists. */
const SELF = new Set(['src/scripts/zone-words-guard.mjs', 'src/tools/zone-snapshot-names.json'])
/** A zone's one-word names. */
const SINGLE = new Set(['driftwood', 'pine', 'nalati', 'sunscar', 'glowfen', 'brasscap', 'mossgate', 'cratefall', 'ninedragon', 'farreach', 'skyreach', 'mirrorsalt'])
/** A zone's two-word names, as their two words in a row. */
const PAIRS = [['nine', 'dragon'], ['far', 'reach'], ['sky', 'reach'], ['mirror', 'salt'], ['signal', 'dunes']]
/** A built shard folder's own mount segment, named by the product's slug. */
const PRODUCT_MOUNT = /(^|\/)mounts\/shardfiles\/[^/]+\//u

/** The words of a text: camelCase, kebab, snake and spaces split, lower-cased. @param {string} text */
function words(text) {
  return text.replace(/([a-z0-9])([A-Z])/gu, '$1 $2').toLowerCase().split(/[^a-z0-9]+/u).filter(Boolean)
}

/** How many zone names a text carries. @param {string} text */
export function zoneWordCount(text) {
  const list = words(text)
  let count = 0
  for (let at = 0; at < list.length; at++) {
    if (SINGLE.has(list[at] ?? '')) {
      count++
      continue
    }
    if (PAIRS.some(([a, b]) => list[at] === a && list[at + 1] === b)) {
      count++
      at++
    }
  }
  return count
}

/** Every format source file in scope that names a zone, with its count. @param {{ paths: string[], read: (path: string) => string }} input */
export function zoneWordOffenders({paths, read}) {
  /** @type {Record<string, number>} */
  const found = {}
  for (const path of [...paths].sort()) {
    const inText = SCOPE.some(prefix => path.startsWith(prefix)) && TEXT.test(path)
    const inCode = CODE_SCOPE.some(prefix => path.startsWith(prefix)) && CODE.test(path)
    if ((!inText && !inCode) || SKIP.test(path) || SELF.has(path)) continue
    let text
    try {
      text = read(path)
    } catch {
      continue
    }
    const count = zoneWordCount(text)
    if (count > 0) found[path] = count
  }
  return found
}

/** Every tracked path outside project/ whose own name names a zone. @param {readonly string[]} paths */
export function zonePathOffenders(paths) {
  return [...paths].filter(path => !path.startsWith('project/') && zoneWordCount(path.replace(PRODUCT_MOUNT, '$1mounts/shardfiles/')) > 0).sort()
}

/** Compare with the shrink-only baseline. @param {Record<string, number>} found @param {Record<string, number>} baseline */
export function judge(found, baseline) {
  const added = Object.keys(found).filter(path => (found[path] ?? 0) > (baseline[path] ?? 0)).map(path => `${path} (${found[path]}, baseline ${baseline[path] ?? 0})`)
  const shrunk = Object.keys(baseline).filter(path => (found[path] ?? 0) < (baseline[path] ?? 0))
  return {added, shrunk}
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const write = process.argv.includes('--prune')
  const tracked = execFileSync('git', ['ls-files'], {cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28}).split('\n').filter(Boolean)
  const named = zonePathOffenders(tracked)
  /** @type {string[]} */
  const listed = existsSync(PATHS_FILE) ? JSON.parse(readFileSync(PATHS_FILE, 'utf8')) : []
  const listedSet = new Set(listed), namedSet = new Set(named)
  if (write) {
    const next = listed.filter(path => namedSet.has(path))
    writeFileSync(PATHS_FILE, `${JSON.stringify(next, null, 1)}\n`)
    console.log(`zone-words: paths list written, ${next.length} paths`)
  } else {
    const newPaths = named.filter(path => !listedSet.has(path))
    if (newPaths.length > 0) {
      console.error(`zone-words: a path names a zone (HOST-AUDIT HA5):\n  ${newPaths.join('\n  ')}`)
      console.error('  Name the file for what it tests or holds; a zone\'s own data belongs in its shard repo.')
      process.exit(1)
    }
    const gone = listed.filter(path => !namedSet.has(path)).length
    if (gone > 0) console.log(`zone-words: ${gone} listed paths are gone; run node src/scripts/zone-words-guard.mjs --prune`)
    console.log(`zone-words: ${named.length} paths name a zone (shrink-only)`)
  }
  const found = zoneWordOffenders({paths: tracked, read: path => readFileSync(join(ROOT, path), 'utf8')})
  const total = Object.values(found).reduce((sum, count) => sum + count, 0)
  /** @type {Record<string, number>} */
  const baseline = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : {}
  if (write) {
    const next = Object.fromEntries(Object.entries(baseline).flatMap(([path, count]) => {
      const now = Math.min(count, found[path] ?? 0)
      return now > 0 ? [[path, now]] : []
    }))
    writeFileSync(BASELINE_FILE, `${JSON.stringify(next, null, 1)}\n`)
    console.log(`zone-words: baseline written, ${Object.values(next).reduce((sum, count) => sum + count, 0)} names in ${Object.keys(next).length} files`)
    process.exit(0)
  }
  const {added, shrunk} = judge(found, baseline)
  if (added.length > 0) {
    console.error(`zone-words: format source names a zone (HOST-AUDIT HA3):\n  ${added.join('\n  ')}`)
    console.error('  Name the mechanic, not the zone; zone data comes from the shard\'s own rows.')
    process.exit(1)
  }
  if (shrunk.length > 0) console.log(`zone-words: ${shrunk.length} files shrank; run node src/scripts/zone-words-guard.mjs --prune`)
  console.log(`zone-words: ${total} zone names in ${Object.keys(found).length} format source files (shrink-only)`)
}
