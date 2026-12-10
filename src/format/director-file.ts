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

/** HOST-AUDIT HA22 (Codex r1): each director file a `server/quest` composition row names, which the folder must
 *  carry (the engine opens it at load). */
function questDirectorErrors(
  quest: unknown,
  files: readonly Readonly<{ name?: string }>[],
): string[] {
  const carried = new Set(
    files.flatMap((file: Readonly<{ name?: string }>): string[] =>
      file.name === undefined ? [] : [file.name],
    ),
  )
  const hosts =
    typeof quest === 'object' && quest !== null && 'hosts' in quest
      ? quest.hosts
      : undefined
  return (Array.isArray(hosts) ? hosts : []).flatMap(
    (row: unknown): string[] => {
      const named =
        typeof row === 'object' && row !== null && 'director' in row
          ? row.director
          : undefined
      return typeof named === 'string' && !carried.has(named)
        ? [
            `server/quest names director ${named}, which the folder does not carry`,
          ]
        : []
    },
  )
}

/** Refuse a product whose `server/quest` names a director file the folder does not carry (`director-file`). */
function checkQuestDirectors(
  quest: unknown,
  files: readonly Readonly<{ name?: string }>[],
): void {
  const [first, ...rest] = questDirectorErrors(quest, files)
  if (first !== undefined) {
    throw issueError('director-file', [first, ...rest].join('; '))
  }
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
  checkQuestDirectors,
  isDirectorFile,
  questDirectorErrors,
}
