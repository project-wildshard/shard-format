/** Validate a migrated copy (CP1, J486): `format-migrate.ts` writes it, the reader's validation reads it. */
import { validateShardfileFolder } from './shardfileValidation.ts'

import type { Files } from './format-migrate-inventory.ts'
import type {
  ShardfileValidationPorts,
  ValidatedShardfile,
} from './shardfileValidation.ts'

/** Validate a migrated copy at the reader's format. A render step leaves the author preparation stale, so by default this
 * skips `requireCookPreparation` (the box's cook re-prepares, SP1b); pass `preparation: 'author'` to hold a data-only
 * copy's re-sealed preparation to the full check. */
function validateMigrated(
  files: Files,
  ports: Readonly<ShardfileValidationPorts>,
): ValidatedShardfile {
  const read = (path: string, maxBytes: number): Uint8Array => {
    const bytes = files.get(path)
    if (bytes === undefined || bytes.length > maxBytes) {
      throw new Error(`Missing or oversized migrated file: ${path}`)
    }
    return bytes
  }
  return validateShardfileFolder(
    { read, paths: (): Iterable<string> => files.keys() },
    { preparation: 'migrated', ...ports },
  )
}

export { validateMigrated }
