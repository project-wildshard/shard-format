/* oxlint-disable node/no-sync, eslint/no-magic-numbers, eslint/curly, eslint/max-lines-per-function, eslint/max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- Author-side export driver run by hand, like the old rebake.ts: synchronous and one pass; the format never imports it (only the export test reads its tree hash). */
// SS4 (meta SHARD-SOURCE-PLAN, J342): the corpus export, run by hand. A pinned zone's source lives in its own shard
// repo; shard-format keeps only the shard file folder that one pinned commit of it builds, in corpus/exports/<name>/,
// for its smoke tests and engine's. The folder's name is neutral (meta HOST-AUDIT HA5: no path names a zone); its pin,
// corpus/exports/<name>.pin.json, holds the repo, the shard's slug, the first commit with the source (`floor`) and
// the commit built. This script:
//   1. resolves the commit in a local checkout of the pin's repo (`floor` or later);
//   2. extracts that commit with `git archive` into tmp/corpus-export/ (never the checkout's working tree);
//   3. installs its own lockfile there (`pnpm install --frozen-lockfile --ignore-scripts`);
//   4. runs `wildshard build . <work>/out/<slug>` there, from the sdk that commit pins;
//   5. replaces corpus/exports/<name>/ with the built folder, less every file over the repo's 1 MB blob cap
//      (.githooks/lib.mjs MAX_BYTES), and writes the pin file beside it.
// J506: the pin keeps the whole build's file count and tree hash (engine's test/fixtures/corpus copy names the same
// ones), lists what it left out, and hashes what is kept; tests that need a whole folder read the made-up src/test/fixtures/cli-fixture (ZS5, J507).
// No three.js lands in shard-format: three is installed in the scratch folder only, and goes with it. Nothing
// runs in CI; the export test checks the committed folder against the pin's tree hash.
//   node src/tools/corpus-export.ts [--as <name>] [--commit <rev>] [--repo <checkout>] [--check] [--keep]
// --as defaults to the one pin under corpus/exports/; --commit to the pin's commit (a rebuild of what is committed);
// --repo to a sibling checkout named as the pin's repo. --check builds and compares, writing nothing, and exits 1 on
// a difference. Two runs on one commit write identical bytes.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const EXPORTS = path.join(ROOT, 'corpus/exports')
/** The repo's blob cap (.githooks/lib.mjs MAX_BYTES): a larger built file stays out of the copy. */
const MAX_BYTES = 1024 * 1024

interface Pin {
  readonly about: string
  readonly repo: string
  /** The built shard's own slug (its `identity.slug`). */
  readonly slug: string
  /** The repo's first commit that holds the shard's source; an export bakes it or a later one. */
  readonly floor: string
  readonly commit: string
  readonly folder: string
  readonly files: number
  readonly tree: string
  readonly omitted: {
    readonly maxBytes: number
    readonly files: readonly string[]
  }
  readonly kept: { readonly files: number; readonly tree: string }
}

/** Every regular file under `folder`, as sorted `/`-joined relative paths. */
function listFiles(folder: string): readonly string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry): boolean => entry.isFile())
    .map((entry): string =>
      path
        .relative(folder, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join('/'),
    )
    .toSorted()
}

/** One hash for a whole folder (or the listed files of it): sha256 over each file's `path NUL sha256 LF`, in path order. */
function treeHash(
  folder: string,
  files: readonly string[] = listFiles(folder),
): string {
  const tree = createHash('sha256')
  for (const file of files) {
    const bytes = readFileSync(path.join(folder, file))
    tree.update(
      `${file}\0${createHash('sha256').update(bytes).digest('hex')}\n`,
    )
  }
  return tree.digest('hex')
}

/** The build's files, those over the blob cap, and the rest (the copy). */
function split(built: string): {
  all: readonly string[]
  big: readonly string[]
  kept: readonly string[]
} {
  const all = listFiles(built)
  const big = all.filter(
    (file: string): boolean =>
      statSync(path.join(built, file)).size > MAX_BYTES,
  )
  const kept = all.filter((file: string): boolean => !big.includes(file))
  return { all, big, kept }
}

/** --check: is the committed copy what this commit builds? */
function checkExport(exported: string, pin: Pin, pinned: Pin): boolean {
  const short = pin.commit.slice(0, 7)
  const same =
    existsSync(exported) &&
    treeHash(exported) === pin.kept.tree &&
    pinned.tree === pin.tree &&
    pinned.commit === pin.commit
  process.stdout.write(
    same
      ? `ok: ${pin.folder} is ${pin.slug} ${short} (${pin.files} files, tree ${pin.tree})\n`
      : `stale: ${pin.slug} ${short} builds tree ${pin.tree}; committed is ${pinned.tree} at ${pinned.commit.slice(0, 7)}\n`,
  )
  return same
}

function readPin(file: string): Pin {
  return JSON.parse(readFileSync(file, 'utf8')) as Pin
}

/** The export's name: `--as`, else the one pin under corpus/exports/. */
function exportName(as: string | undefined): string {
  if (as !== undefined) return as
  const pins = readdirSync(EXPORTS).filter((name: string): boolean =>
    name.endsWith('.pin.json'),
  )
  if (pins.length !== 1)
    throw new Error(
      `${pins.length} pins under corpus/exports: pass --as <name>`,
    )
  return (pins[0] ?? '').slice(0, -'.pin.json'.length)
}

function run(command: string, args: readonly string[], cwd: string): string {
  return execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
}

function main(): void {
  const args = process.argv.slice(2)
  const flag = (name: string): string | undefined => {
    const at = args.indexOf(name)
    return at === -1 ? undefined : args[at + 1]
  }
  const check = args.includes('--check')
  const keep = args.includes('--keep')
  const name = exportName(flag('--as'))
  const exported = path.join(EXPORTS, name)
  const pinFile = path.join(EXPORTS, `${name}.pin.json`)
  if (!existsSync(pinFile))
    throw new Error(
      `no ${name}.pin.json: write one with its repo, slug and floor first`,
    )
  const pinned = readPin(pinFile)
  const repo = path.resolve(
    ROOT,
    flag('--repo') ?? `../${path.basename(pinned.repo)}`,
  )
  const rev = flag('--commit') ?? pinned.commit
  if (!existsSync(path.join(repo, '.git')))
    throw new Error(
      `no ${pinned.repo} checkout at ${repo} (pass --repo <path>)`,
    )
  const commit = run(
    'git',
    ['rev-parse', '--verify', `${rev}^{commit}`],
    repo,
  ).trim()
  try {
    run('git', ['merge-base', '--is-ancestor', pinned.floor, commit], repo)
  } catch {
    throw new Error(
      `${commit} does not contain ${pinned.floor.slice(0, 7)} (SS3): pin that commit or a later one`,
    )
  }

  const work = path.join(ROOT, 'tmp/corpus-export')
  rmSync(work, { recursive: true, force: true })
  mkdirSync(work, { recursive: true })
  try {
    const archive = path.join(work, 'source.tar')
    const source = path.join(work, 'source')
    mkdirSync(source)
    run('git', ['archive', '--format=tar', '-o', archive, commit], repo)
    run('tar', ['-xf', archive, '-C', source], work)
    run(
      'pnpm',
      ['install', '--frozen-lockfile', '--prefer-offline', '--ignore-scripts'],
      source,
    )
    // The folder is named, not left to the sdk's default (public/shardfiles/<slug> before 0.5.0, out/<slug> after).
    const built = path.join(source, 'out', pinned.slug)
    run('pnpm', ['exec', 'wildshard', 'build', '.', built], source)
    const index = JSON.parse(
      readFileSync(path.join(built, 'shard.json'), 'utf8'),
    ) as { identity?: { slug?: string } }
    if (index.identity?.slug !== pinned.slug)
      throw new Error(`the build at ${commit} is not ${pinned.slug}`)
    const { all, big, kept } = split(built)
    const pin: Pin = {
      about: `SS4 (J342, J506): corpus/exports/${name}/ is \`wildshard build\` of this commit of the repo less the files over the 1 MB blob cap (omitted; files and tree are the whole build, kept is the copy), written by node src/tools/corpus-export.ts. Do not edit it by hand: change the shard repo, then re-export.`,
      repo: pinned.repo,
      slug: pinned.slug,
      floor: pinned.floor,
      commit,
      folder: `corpus/exports/${name}`,
      files: all.length,
      tree: treeHash(built, all),
      omitted: { maxBytes: MAX_BYTES, files: big },
      kept: { files: kept.length, tree: treeHash(built, kept) },
    }
    const short = commit.slice(0, 7)
    if (check) {
      if (!checkExport(exported, pin, pinned)) process.exitCode = 1
      return
    }
    rmSync(exported, { recursive: true, force: true })
    mkdirSync(path.dirname(exported), { recursive: true })
    for (const file of kept) {
      mkdirSync(path.dirname(path.join(exported, file)), { recursive: true })
      cpSync(path.join(built, file), path.join(exported, file))
    }
    writeFileSync(pinFile, `${JSON.stringify(pin, undefined, 2)}\n`)
    process.stdout.write(
      `exported ${pin.slug} ${short} to ${pin.folder}: ${pin.kept.files} of ${pin.files} files (less ${big.length} over ${MAX_BYTES} bytes), tree ${pin.tree}\n`,
    )
  } finally {
    if (!keep) rmSync(work, { recursive: true, force: true })
  }
}

if (import.meta.main) main()

export { listFiles, treeHash }
