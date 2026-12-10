/** HOST-AUDIT HA22: a director document's file, `directors/<id>.json` under one bounded id, and the one a row reads
 *  when it names none. */
import { boolean, check, pipe, string, union } from 'valibot'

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

/** A quest row's `director`: `true` reads the default director, a file name reads that one. */
const DirectorChoiceSchema: GenericSchema<boolean | string> = union([
  boolean(),
  DirectorFileSchema,
])

export {
  DEFAULT_DIRECTOR_FILE,
  DirectorChoiceSchema,
  DirectorFileSchema,
  isDirectorFile,
}
