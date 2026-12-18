import { DELETED_FIELD_IDS } from './format-migration-deleted.ts'
import { spawnPosts } from './format-migration-places.ts'
// oxlint-disable typescript/prefer-readonly-parameter-types -- a step edits the shard it is handed, in place
/** The migration chain's registry (SHARD-COMPAT CP1, J486). A migration is one pure, data-only step that rewrites an
 * older shard file's JSON to a newer format version. It is not a save migration (`migrations.ts`) and not a catalogue
 * schema change (api-server). The change's author adds its migration here in the same release (J486, Q49). */
import { validationSourceBytes } from './validationReceipt.ts'
import {
  SHARDFILE_FLOOR,
  SHARDFILE_VERSIONS,
  compareShardfileVersions,
  parseShardfileVersion,
} from './version.ts'

/** What a migration may read and rewrite: the parsed `shard.json`, each section by name and each JSON cook mount under
 * `mounts/` by path. `named` (read only, HA7 lane ha7-4) is each named JSON file the runner holds, parsed, by name;
 * a runner with no blobs leaves it out, and a step that needs it does nothing there. */
interface MigratingShard {
  readonly index: Record<string, unknown>
  readonly sections: Map<string, unknown>
  readonly mounts: Map<string, unknown>
  readonly named?: ReadonlyMap<string, unknown> | undefined
}

/** One step of the chain. `to` is the format version the step writes; it runs on every file below it. A repair step
 * (`repairs`) also runs on a file already at `to` when `repairs` finds the old shape there: a break that shipped
 * inside `to`, or a second way `to` still admits. */
interface FormatMigration {
  readonly id: string
  readonly to: string
  /** `data` edits JSON the preparation does not fence; `files` reaches what it does (named JSON blobs, programs), so
   * like `affects: render` the copy's author preparation is stale and the box's cook prepares again (SP1b). */
  readonly touches: 'data' | 'files'
  /** `render` leaves the author preparation stale for the box's cook (SP1b); `save` needs a save migration (J197). */
  readonly affects: readonly ('render' | 'save')[]
  /** The save migration a step that `affects: save` ships with (J197): what players' saved state does across it. */
  readonly saveMigration?: string
  readonly apply: (shard: MigratingShard) => void
  readonly repairs?: (shard: Readonly<MigratingShard>) => boolean
  /** A repair that learned to mend more names its revision, so stored copies are queued again (the chain id hashes it). */
  readonly revision?: number
  /** Format 0.122.3: an in-place repair runs only where `repairs` finds the old shape, on a file at or below `to`, and
   * never writes the version. The chain's other steps went in 0.122.0, so a file below `to` could not reach it. */
  readonly inPlace?: true
}

const ZERO = 0
const ONE = 1

/** Every migration, oldest first. Format 0.122.0 emptied it (HOST-AUDIT nuke-tail): the corpus of 12-17 found no
 * live upload that any step changed. 0.122.3 put HA29's repair back, because a production head the corpus did not
 * judge (proof-stranger r3) still needs it. A change that needs another adds it here in its own release. */
const FORMAT_MIGRATIONS: readonly FormatMigration[] = [spawnPosts]

/** Whether a file at `version` still needs a step that writes `to`. */
function versionBelow(version: string, to: string): boolean {
  const left = parseShardfileVersion(version)
  const right = parseShardfileVersion(to)
  for (let index = ZERO; index < left.length; index += ONE) {
    const difference = (left[index] ?? ZERO) - (right[index] ?? ZERO)
    if (difference !== ZERO) {
      return difference < ZERO
    }
  }
  return false
}

/** Refuse one step: a `to` that is no format version, out of version order after `last`, or a save-affecting step with
 * no save migration. */
function checkStep(step: Readonly<FormatMigration>, last: string): void {
  if (
    !SHARDFILE_VERSIONS.some((version: string): boolean => version === step.to)
  ) {
    throw new Error(`Migration ${step.id} writes ${step.to}, no format version`)
  }
  if (compareShardfileVersions(step.to, last) < ZERO) {
    throw new Error(`Migration ${step.id} is out of version order`)
  }
  if (step.affects.includes('save') && step.saveMigration === undefined) {
    throw new Error(
      `Migration ${step.id} affects saves without a save migration`,
    )
  }
}

/** Refuse a registry the chain cannot run as written (FE8): a repeated id, or a step `checkStep` refuses. */
function checkMigrations(migrations: readonly FormatMigration[]): void {
  const ids = new Set<string>()
  let last: string = SHARDFILE_FLOOR
  for (const step of migrations) {
    if (ids.has(step.id)) {
      throw new Error(`Migration ${step.id} is registered twice`)
    }
    ids.add(step.id)
    checkStep(step, last)
    last = step.to
  }
}

/** The runner's own version: a change in how it runs the steps changes every chain id. 2: each repair is checked on the
 * shard as the steps before it left it (the byte-cap fix). */
const RUNNER = 2

/** Hash over every registered step, the deleted fields the runner mends and the runner (`migrated_shardfiles.chain_id`). */
function chainIdOf(
  migrations: readonly FormatMigration[],
  hash: (bytes: Uint8Array) => string,
): string {
  const steps = migrations.map(
    (step: Readonly<FormatMigration>): Record<string, unknown> => ({
      id: step.id,
      to: step.to,
      touches: step.touches,
      affects: [...step.affects],
      ...(step.revision === undefined ? {} : { revision: step.revision }),
      ...(step.inPlace === true ? { inPlace: true } : {}),
    }),
  )
  return hash(
    validationSourceBytes({
      runner: RUNNER,
      migrations: steps,
      deleted: DELETED_FIELD_IDS,
    }),
  )
}

export {
  FORMAT_MIGRATIONS,
  chainIdOf,
  checkMigrations,
  type FormatMigration,
  type MigratingShard,
  versionBelow,
}
export {
  deletedFieldsIn,
  mendDeletedFields,
} from './format-migration-deleted.ts'
