// oxlint-disable typescript/prefer-readonly-parameter-types -- a migrated copy's file map is built in place
/** The migration chain's runner (SHARD-COMPAT CP1, J486): `migrateShardfile` turns an original shard file into its
 * migrated copy at a reader's format version. It verifies the original first (every listed byte and the author
 * preparation), runs each registered step the file is below, then rebuilds the inventory (`format-migrate-rebuild.ts`).
 * It is deterministic (canonical JSON, no clock, network or randomness), always starts from the original, and twice
 * equals once. */
import { readCookData } from './cook-data.ts'
import { isPreparedCook, requireCookPreparation } from './cook-preparation.ts'
import {
  atCap,
  checkWindow,
  formatOf,
  pastCap,
  preparationOf,
  rendersAgain,
  runChain,
} from './format-migrate-chain.ts'
import {
  INDEX,
  listed,
  readJson,
  readSections,
  record,
  verifyInventory,
} from './format-migrate-inventory.ts'
import { rebuildInventory } from './format-migrate-rebuild.ts'
import { settle, without } from './format-migrate-settle.ts'
import {
  FORMAT_MIGRATIONS,
  chainIdOf,
  checkMigrations,
} from './format-migrations.ts'
import { validationSourceBytes } from './validationReceipt.ts'
import { SHARDFILE_VERSION } from './version.ts'

import type { CookData } from './cook-data.ts'
import type { Files, Hash, JsonRecord } from './format-migrate-inventory.ts'
import type { FormatMigration, MigratingShard } from './format-migrations.ts'
import type { OutputIndex } from './outputIndex.ts'

interface MigrateOptions {
  /** Lowercase hex SHA-256 of exact bytes. */
  readonly hash: Hash
  /** The reader's format version; the current one by default. */
  readonly to?: string
  /** The steps to run; the registry by default (tests inject their own). */
  readonly migrations?: readonly FormatMigration[]
  /** FE11: called after each step with the shard as that step left it (the per-step goldens). */
  readonly onStep?: (id: string, shard: Readonly<MigratingShard>) => void
}

interface MigratedShardfile {
  /** The migrated copy: the original's own map when nothing ran. */
  readonly files: Files
  /** The original's format version, as spelled. */
  readonly from: string
  /** The copy's format version. */
  readonly to: string
  /** Migration ids, in the order they ran, then each deleted field the copy was mended of (`format-migration-deleted.ts`). */
  readonly applied: readonly string[]
  /** Hash over every registered step and the runner (`migrated_shardfiles.chain_id`). */
  readonly chainId: string
  /** The copy's `shard.json` hash, which names every byte it inventories. */
  readonly digest: string
  /** `author` re-sealed or untouched, `stale` after a render step (the box's cook re-prepares), `none` unprepared. */
  readonly preparation: 'author' | 'none' | 'stale'
}

/** An original that passed its own inventory and preparation. */
interface Admitted {
  readonly index: JsonRecord
  readonly cook: CookData | undefined
  readonly from: string
}

const NONE = 0

/** Verify the original's bytes, preparation and format window before any step runs. */
function admitOriginal(files: Files, hash: Hash, to: string): Admitted {
  const index = record(readJson(files, INDEX), INDEX)
  const cookPath =
    index['cook'] === undefined
      ? undefined
      : listed(record(index['cook'], 'cook')).path
  const rawCook =
    cookPath === undefined
      ? undefined
      : record(readJson(files, cookPath), 'cook.json')
  verifyInventory(files, { index, cook: rawCook }, hash)
  const cook = rawCook === undefined ? undefined : readCookData(rawCook)
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- read only for its slug, sdk, files and cook row
  requireCookPreparation(index as unknown as OutputIndex, cook, hash)
  return { index, cook, from: checkWindow(formatOf(index), to) }
}

const MOUNT = /^mounts\/.*\.json$/u

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Each JSON cook mount under `mounts/`, parsed, with its text as read (to write back only what a step changed). */
function readMounts(
  files: Files,
  cook: Readonly<CookData> | undefined,
): { mounts: Map<string, unknown>; mountText: Map<string, string> } {
  const mounts = new Map<string, unknown>()
  const mountText = new Map<string, string>()
  for (const { path } of cook?.mounts ?? []) {
    const bytes = files.get(path)
    if (MOUNT.test(path) && bytes !== undefined && !mounts.has(path)) {
      const value: unknown = JSON.parse(new TextDecoder().decode(bytes))
      mounts.set(path, value)
      mountText.set(path, JSON.stringify(value))
    }
  }
  return { mounts, mountText }
}

/** What a copy is written from: the original's cook and mount text, the steps that ran, the hash and the paths gone. */
type CopyPlan = Readonly<{
  /** Whether the copy is at this reader's version, so this reader assembles it to measure it. */
  current?: boolean
  cook: CookData | undefined
  mountText: ReadonlyMap<string, string>
  steps: readonly FormatMigration[]
  hash: Hash
  gone: ReadonlySet<string>
}>

/** Rebuild the inventory around what the steps and the deleted-field mends changed. */
function writeCopy(
  files: Files,
  shard: MigratingShard,
  plan: CopyPlan,
): Map<string, Uint8Array> {
  const { index } = shard
  const { cook, mountText, gone } = plan
  const out = new Map(
    [...files].filter(
      ([path]: readonly [string, Uint8Array]): boolean => !gone.has(path),
    ),
  )
  const copy = { index, out, hash: plan.hash }
  rebuildInventory(copy, shard, {
    mountText,
    reseal: isPreparedCook(cook) && !rendersAgain(plan.steps),
  })
  copy.out.set(INDEX, validationSourceBytes(index))
  return copy.out
}

/** The copy a pass writes, and why it is past the cap when it is (Codex fit r2: the runner measures the copy itself). */
function writeMeasured(
  files: Files,
  shard: MigratingShard,
  plan: CopyPlan,
): { copy: Files; refusal: Error | undefined } {
  try {
    const copy = writeCopy(files, shard, plan)
    return { copy, refusal: pastCap(copy, plan.current ?? true) }
  } catch (error) {
    // The rebuild refuses a section total past the cap; any other refusal is not a repair to drop
    if (!atCap(error)) {
      throw error
    }
    return { copy: files, refusal: error }
  }
}

/** HA7 (lane ha7-4): each named JSON file the copy holds (`blobs/json/<hash>.json`), parsed, by name; read only. */
function readNamed(files: Files, index: unknown): ReadonlyMap<string, unknown> {
  const named = new Map<string, unknown>()
  const rows =
    isRecord(index) && Array.isArray(index['files']) ? index['files'] : []
  for (const row of rows) {
    const name: unknown = isRecord(row) ? row['name'] : undefined
    const hash: unknown = isRecord(row) ? row['hash'] : undefined
    const bytes =
      typeof hash === 'string'
        ? files.get(`blobs/json/${hash}.json`)
        : undefined
    if (typeof name === 'string' && bytes !== undefined && !named.has(name)) {
      const value: unknown = JSON.parse(new TextDecoder().decode(bytes))
      named.set(name, value)
    }
  }
  return named
}

/** A fresh copy of the original's index and sections for one pass. */
function readShard(
  files: Files,
  admitted: Readonly<Admitted>,
): Pick<MigratingShard, 'index' | 'sections' | 'named'> {
  return {
    index: structuredClone(admitted.index),
    sections: readSections(files, admitted.index),
    named: readNamed(files, admitted.index),
  }
}

/** One pass from the original: the chain, the copy, and why the copy is past the cap when it is. */
function migrateFrom(
  files: Files,
  plan: Readonly<{
    admitted: Admitted
    migrations: readonly FormatMigration[]
    to: string
    options: Readonly<MigrateOptions>
    dropped?: ReadonlySet<string>
  }>,
): {
  result: MigratedShardfile
  steps: FormatMigration[]
  refusal: Error | undefined
} {
  const { admitted, options } = plan
  const { mounts, mountText } = readMounts(files, admitted.cook)
  const shard = { ...readShard(files, admitted), mounts }
  const { gone, steps, mended } = runChain(shard, {
    migrations: plan.migrations,
    window: { from: admitted.from, to: plan.to },
    onStep: options.onStep,
  })
  const { copy, refusal } =
    steps.length === NONE && mended.length === NONE
      ? { copy: files, refusal: undefined }
      : writeMeasured(files, shard, {
          cook: admitted.cook,
          mountText,
          steps,
          hash: options.hash,
          gone,
          current: plan.to === SHARDFILE_VERSION,
        })
  const result = {
    files: copy,
    from: admitted.from,
    to: formatOf(shard.index),
    applied: [
      ...steps.map((step: Readonly<FormatMigration>): string => step.id),
      ...mended,
    ],
    chainId: chainIdOf(plan.migrations, options.hash),
    digest: options.hash(copy.get(INDEX) ?? new Uint8Array()),
    preparation: preparationOf(admitted.cook, steps, plan.dropped),
  }
  return { result, steps, refusal }
}

/** Run the chain from an original to `to`. Throws, naming the path, when the original fails its own inventory or
 * preparation, sits above the reader or below the floor, or a step leaves a file the reader cannot assemble. A copy past
 * the source cap drops its last repair and runs again from the original (Codex fit r2); it is never returned. */
function migrateShardfile(
  files: Files,
  options: Readonly<MigrateOptions>,
): MigratedShardfile {
  const to = options.to ?? SHARDFILE_VERSION
  const migrations = options.migrations ?? FORMAT_MIGRATIONS
  checkMigrations(migrations)
  const admitted = admitOriginal(files, options.hash, to)
  return settle<MigratedShardfile>(
    (
      dropped: ReadonlySet<string>,
      onStep: MigrateOptions['onStep'],
    ): ReturnType<typeof migrateFrom> =>
      migrateFrom(files, {
        admitted,
        to,
        dropped,
        migrations: without(migrations, dropped),
        options:
          onStep === undefined
            ? { hash: options.hash }
            : { hash: options.hash, onStep },
      }),
    options.onStep,
  )
}

export { validateMigrated } from './format-migrate-validate.ts'
export { type MigrateOptions, type MigratedShardfile, migrateShardfile }
