import { colourFunctions } from './format-migration-colour.ts'
import { heldDay } from './format-migration-day-held.ts'
import { daySky } from './format-migration-day.ts'
import { DELETED_FIELD_IDS } from './format-migration-deleted.ts'
// oxlint-disable typescript/prefer-readonly-parameter-types, import/max-dependencies -- a step edits the shard it is handed, in place; the registry imports every step
/** The migration chain's registry (SHARD-COMPAT CP1, J486). A migration is one pure, data-only step that rewrites an
 * older shard file's JSON to a newer format version. It is not a save migration (`migrations.ts`) and not a catalogue
 * schema change (api-server). The change's author adds its migration here in the same release (J486, Q49). */
import {
  dropEmptyIndexFields,
  dropRequiresCapabilities,
  dropRequiresSdk,
  formatVersionField,
  preparationMarker,
  saveRevisionName,
} from './format-migration-envelope.ts'
import { homesToMembers } from './format-migration-homes.ts'
import { hudRowsStep } from './format-migration-hud.ts'
import { itemTemplates } from './format-migration-items.ts'
import { journalGlyphImages } from './format-migration-journal.ts'
import {
  discoveryMovedWords,
  levelLook,
  manifestMovedWords,
} from './format-migration-manifest.ts'
import { modelLibrary } from './format-migration-models.ts'
import { spawnPosts } from './format-migration-places.ts'
import { postGraphFile } from './format-migration-post.ts'
import {
  dropRuntimeTrust,
  schemaSource,
  shardfilePointer,
} from './format-migration-prune.ts'
import { skyLeftovers } from './format-migration-sky-leftovers.ts'
import { lookStyle } from './format-migration-style.ts'
import { toonRows } from './format-migration-toon.ts'
import { seaSwell } from './format-migration-water.ts'
import { weatherClimate } from './format-migration-weather.ts'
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
}

const ZERO = 0
const ONE = 1

/** Every migration, oldest first. FORMAT-PRUNE FP24 deleted FP6's `fp6-four-part-version` (`0.1` to `0.1.0.0`) with
 * the two-part spelling: the chain starts at the floor. */
const FORMAT_MIGRATIONS: readonly FormatMigration[] = [
  journalGlyphImages,
  shardfilePointer,
  dropRuntimeTrust,
  formatVersionField,
  dropEmptyIndexFields,
  preparationMarker,
  saveRevisionName,
  schemaSource,
  dropRequiresCapabilities,
  dropRequiresSdk,
  homesToMembers,
  manifestMovedWords,
  discoveryMovedWords,
  levelLook,
  daySky,
  heldDay,
  seaSwell,
  spawnPosts,
  itemTemplates,
  hudRowsStep,
  lookStyle,
  colourFunctions,
  postGraphFile,
  modelLibrary,
  weatherClimate,
  skyLeftovers,
  toonRows,
]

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
