/** HOST-AUDIT HA22: a director document's file, `directors/<id>.json` under one bounded id, and the one a row reads
 *  when it names none. */
import { boolean, check, pipe, string, union } from 'valibot'

import { issueError } from './issue-codes.ts'

import type { GenericSchema } from 'valibot'

/** The director a row reads when it names none. */
const DEFAULT_DIRECTOR_FILE = 'directors/main.json'

/** Is this a director file: one bounded id under `directors/`? */
function isDirectorFile(name: string): boolean {
  return /^directors\/[\w-][\w.-]{0,179}\.json$/u.test(name)
}

/** A row's named director file. */
const DirectorFileSchema: GenericSchema<string> = pipe(
  string(),
  check(isDirectorFile, 'A director file is directors/<id>.json'),
)

/** Where rows name a director file: the quest hosts' section and the native assembly plan's server file (its
 *  features, inline chapter rows included), keyed by name without `.json`. Rows kept in a named file are not read
 *  here; the engine refuses a missing one at load. */
const DIRECTOR_SECTIONS = ['server/quest', 'server/native-assembly'] as const

/** Every director file named under a `director` key anywhere in a value (a name that is not a file is a key). */
function namedDirectors(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry: unknown): string[] => namedDirectors(entry))
  }
  if (typeof value !== 'object' || value === null) {
    return []
  }
  return Object.entries(value).flatMap(
    ([key, entry]: readonly [string, unknown]): string[] =>
      key === 'director' && typeof entry === 'string' && isDirectorFile(entry)
        ? [entry]
        : namedDirectors(entry),
  )
}

/** HOST-AUDIT HA22 (Codex r1, r2): each director file a quest or native assembly row names that the folder does not
 *  carry (the engine opens it at load). */
function namedDirectorErrors(
  payloads: ReadonlyMap<string, unknown>,
  files: readonly Readonly<{ name?: string }>[],
): string[] {
  const carried = new Set(
    files.flatMap((file: Readonly<{ name?: string }>): string[] =>
      file.name === undefined ? [] : [file.name],
    ),
  )
  return DIRECTOR_SECTIONS.flatMap((section: string): string[] =>
    namedDirectors(payloads.get(section))
      .filter((named: string): boolean => !carried.has(named))
      .map(
        (named: string): string =>
          `${section} names director ${named}, which the folder does not carry`,
      ),
  )
}

/** Refuse a product whose rows name a director file the folder does not carry (`director-file`). */
function checkNamedDirectors(
  payloads: ReadonlyMap<string, unknown>,
  files: readonly Readonly<{ name?: string }>[],
): void {
  const [first, ...rest] = namedDirectorErrors(payloads, files)
  if (first !== undefined) {
    throw issueError('director-file', [first, ...rest].join('; '))
  }
}

/** HOST-AUDIT HA22 (Codex r3): a server-class file's directors (the native assembly plan's, named here, not in a
 *  section). */
function checkServerFileDirectors(
  name: string,
  value: unknown,
  files: readonly Readonly<{ name?: string }>[],
): void {
  checkNamedDirectors(new Map([[name.replace(/\.json$/u, ''), value]]), files)
}

/** A quest row's `director`: `true` reads the default director, a file name reads that one. */
const DirectorChoiceSchema: GenericSchema<boolean | string> = union([
  boolean(),
  DirectorFileSchema,
])

export {
  DEFAULT_DIRECTOR_FILE,
  DirectorChoiceSchema,
  DirectorFileSchema,
  checkNamedDirectors,
  checkServerFileDirectors,
  isDirectorFile,
  namedDirectorErrors,
}
