import type { SourceFile } from './one-way-source.ts'

/**
 * HOST-AUDIT HA1: format names that carry a zone noun. A zone noun is a word of a pinned shard's slug or display name
 * (`shard.json` `identity`), so a new pinned zone brings its own words and the format keeps no slug list (FP13). A word
 * that also names a generic thing (far tiles, the sky, a post stack) counts only beside another of its zone's words
 * (`far reach`, `open plot`); two adjacent words of one zone always count. Engine's `lint/engine-words.json` seeded the
 * two place nouns below that are neither slug nor name.
 */
const GENERIC_WORDS = new Set([
  'far',
  'floating',
  'ice',
  'mirror',
  'night',
  'open',
  'plain',
  'plot',
  'race',
  'reach',
  'signal',
  'sky',
  'stack',
  'thin',
])
const SEED_WORDS = ['kurgan', 'titan']
const NEXT = 1
const MODULE = /^src\/format\/(?<name>[^/]+)\.ts$/u
const EXPORT_DECLARATION =
  /^export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:const|let|function\*?|interface|type|class|enum)\s+(?<name>[A-Za-z_$][\w$]*)/gmu
const EXPORT_LIST = /^export\s+(?:type\s+)?\{(?<names>[^}]*)\}/gmu
const FAMILY_PATTERN = /\bpattern:\s*\/(?<source>(?:\\.|[^/\\\r\n])+)\//gu

/** A named-group match, as `matchAll` yields it. */
type Match = Readonly<{
  groups?: Readonly<Record<string, string>> | undefined
}>

interface ZoneWords {
  readonly words: ReadonlySet<string>
  readonly pairs: ReadonlySet<string>
}

/** Lower-case words of an identifier, path or name: camelCase, acronyms and every non-alphanumeric split. */
function tokens(text: string): readonly string[] {
  return text
    .replaceAll(/(?<lower>[a-z0-9])(?<upper>[A-Z])/gu, '$<lower> $<upper>')
    .replaceAll(/(?<run>[A-Z]+)(?<next>[A-Z][a-z])/gu, '$<run> $<next>')
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter((token: string): boolean => token !== '')
}

function pairsOf(words: readonly string[]): readonly string[] {
  return words
    .slice(NEXT)
    .map(
      (word: string, index: number): string => `${words[index] ?? ''} ${word}`,
    )
}

/** The zone words of every pinned shard's slug and display name. */
function zoneWords(names: readonly string[]): ZoneWords {
  const words = new Set(SEED_WORDS)
  const pairs = new Set<string>()
  for (const name of names) {
    const parts = tokens(name)
    for (const part of parts) {
      if (!GENERIC_WORDS.has(part)) {
        words.add(part)
      }
    }
    for (const pair of pairsOf(parts)) {
      pairs.add(pair)
    }
  }
  return { words, pairs }
}

function carriesZoneNoun(text: string, zone: Readonly<ZoneWords>): boolean {
  const parts = tokens(text)
  return (
    parts.some((part: string): boolean => zone.words.has(part)) ||
    pairsOf(parts).some((pair: string): boolean => zone.pairs.has(pair))
  )
}

/** The format library's own modules: `src/format/<name>.ts`, tests aside. */
function libraryModules(files: readonly SourceFile[]): readonly SourceFile[] {
  return files.filter(
    (file: Readonly<SourceFile>): boolean =>
      MODULE.test(file.path) && !/\.(?:test|spec)\.ts$/u.test(file.path),
  )
}

function exportedNames(text: string): readonly string[] {
  const declared = [...text.matchAll(EXPORT_DECLARATION)].map(
    (match: Match): string => match.groups?.['name'] ?? '',
  )
  const listed = [...text.matchAll(EXPORT_LIST)].flatMap(
    (match: Match): readonly string[] =>
      (match.groups?.['names'] ?? '').split(',').map(
        (entry: string): string =>
          entry
            .trim()
            .replace(/^type\s+/u, '')
            .split(/\s+as\s+/u)
            .at(-NEXT) ?? '',
      ),
  )
  return [...declared, ...listed].filter((name: string): boolean => name !== '')
}

/** Each format module (its package export), exported name and named-file family pattern, once. */
function formatNames(files: readonly SourceFile[]): readonly string[] {
  const names = new Set<string>()
  for (const file of libraryModules(files)) {
    names.add(`module ${MODULE.exec(file.path)?.groups?.['name'] ?? ''}`)
    for (const name of exportedNames(file.text)) {
      names.add(`export ${name}`)
    }
    for (const match of file.text.matchAll(FAMILY_PATTERN)) {
      names.add(`pattern ${match.groups?.['source'] ?? ''}`)
    }
  }
  return [...names]
}

/** The format modules, exports and file patterns that carry a zone noun. */
function zoneNounNames(
  files: readonly SourceFile[],
  shardNames: readonly string[],
): readonly string[] {
  const zone = zoneWords(shardNames)
  return formatNames(files).filter((name: string): boolean =>
    carriesZoneNoun(name.slice(name.indexOf(' ') + NEXT), zone),
  )
}

function zoneNounCount(
  files: readonly SourceFile[],
  shardNames: readonly string[],
): number {
  return zoneNounNames(files, shardNames).length
}

export { zoneNounCount, zoneNounNames, zoneWords }
