import { execFile } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

import { contractUsers } from './contract-users.ts'
import { KEEP, rowOf } from './ha24-rows.ts'
import { pinnedProducts } from './one-way-pins.ts'
import { productFacts } from './one-way-products.ts'

import type { ContractUsers } from './contract-users.ts'
import type { Field } from './ha24-rows.ts'
import type { ProductFacts } from './one-way-products.ts'
import type { SourceFile } from './one-way-source.ts'

// HOST-AUDIT HA24 (meta plan, Wave 4): its done-when, measured. (1) The HA1 one-user counters read 0, or each name
// left is a KEEP row Jake approved: every one-user section, client plan kind, server host and file family of the
// engine-pinned products, with the HOST-AUDIT row that removes it. (2) A fresh `wildshard new` shard uses no new
// section: `new` copies the template (its pinned slug, `--template <slug>`), so the template's pinned product may use
// no name that no other pinned shard uses, and a fresh product built from today's sdk (`--fresh <dir>`, a built shard
// folder) may use no name that no pinned shard uses.
//   node src/tools/ha24-report.ts [<engine checkout>] --template <slug> [--fresh <product dir>] [--json]
// Exit 0 when both hold, 1 when a name is left (the report lists each), 2 on a usage error.

interface Left {
  readonly field: Field
  readonly name: string
  readonly user: string
  readonly row: string
}
interface Ha24Report {
  readonly engine: string
  readonly shards: number
  readonly left: readonly Left[]
  /** One-user names whose row is a KEEP candidate: they close HA24 only once Jake approves the KEEP. */
  readonly keep: readonly Left[]
  readonly template: Readonly<{ slug: string; alone: readonly Left[] }>
  readonly fresh?: Readonly<{ slug: string; added: readonly Left[] }>
}

const ONE = 1
const NONE = 0
const ABSENT = -1
const ROW_WIDTH = 10
const FIELD_WIDTH = 9
const SHA_WIDTH = 12
const START = 0
const EXIT_LEFT = 1
const EXIT_USAGE = 2
const FIRST_ARG = 2
const GIT_BUFFER = 16_777_216
const FIELDS: readonly Field[] = ['sections', 'kinds', 'hosts', 'families']
const PRODUCT_FIELD: Readonly<Record<Field, keyof ProductFacts>> = {
  sections: 'sections',
  kinds: 'pageKinds',
  hosts: 'hosts',
  families: 'families',
}
const PINS_PATH = 'test/pins/shardfiles.json'
// eslint-disable-next-line typescript/strict-void-return -- Node execFile returns a child while its callback supplies the result.
const run = promisify(execFile)

/** Every name that one pinned shard alone uses, with its row. */
function oneUserNames(users: ContractUsers): readonly Left[] {
  return FIELDS.flatMap((field: Field): readonly Left[] =>
    Object.entries(users[field])
      .filter(
        ([, slugs]: readonly [string, readonly string[]]): boolean =>
          slugs.length === ONE,
      )
      .map(([name, slugs]: readonly [string, readonly string[]]): Left => ({
        field,
        name,
        user: slugs.join(', '),
        row: rowOf(field, name),
      })),
  )
}

/** A fresh product's names that no pinned shard uses. */
function addedNames(
  users: ContractUsers,
  fresh: Readonly<ProductFacts>,
): readonly Left[] {
  return FIELDS.flatMap((field: Field): readonly Left[] => {
    const names = fresh[PRODUCT_FIELD[field]]
    return (Array.isArray(names) ? (names as readonly string[]) : [])
      .filter(
        (name: string): boolean => (users[field][name] ?? []).length === NONE,
      )
      .map((name: string): Left => ({
        field,
        name,
        user: fresh.slug,
        row: rowOf(field, name),
      }))
  })
}

/** HA24's done-when over the engine-pinned products, and over a fresh product when one is given. */
function ha24Report(
  engine: string,
  products: readonly ProductFacts[],
  {
    template,
    fresh,
  }: Readonly<{ template: string; fresh?: Readonly<ProductFacts> | undefined }>,
): Ha24Report {
  const users = contractUsers(engine, products)
  const one = oneUserNames(users)
  return {
    engine,
    shards: users.shards.length,
    left: one.filter((row: Readonly<Left>): boolean => row.row !== KEEP),
    keep: one.filter((row: Readonly<Left>): boolean => row.row === KEEP),
    template: {
      slug: template,
      alone: one.filter(
        (row: Readonly<Left>): boolean => row.user === template,
      ),
    },
    ...(fresh === undefined
      ? {}
      : { fresh: { slug: fresh.slug, added: addedNames(users, fresh) } }),
  }
}

function done(report: Readonly<Ha24Report>): boolean {
  return (
    report.left.length === NONE &&
    report.template.alone.length === NONE &&
    (report.fresh?.added.length ?? NONE) === NONE
  )
}

/** One name left, as a report line. */
function line(row: Readonly<Left>): string {
  return `  ${row.row.padEnd(ROW_WIDTH)} ${row.field.padEnd(FIELD_WIDTH)} ${row.name}  (${row.user})`
}

/** The report as text: counts by field and by row, then every name left. */
function reportLines(report: Readonly<Ha24Report>): readonly string[] {
  const byRow = new Map<string, number>()
  for (const row of report.left) {
    byRow.set(row.row, (byRow.get(row.row) ?? NONE) + ONE)
  }
  return [
    `HA24 at engine ${report.engine.slice(START, SHA_WIDTH)}, ${String(report.shards)} pinned shards`,
    ...FIELDS.map(
      (field: Field): string =>
        `  one-user ${field}: ${String(report.left.filter((row: Readonly<Left>): boolean => row.field === field).length)} left, ${String(report.keep.filter((row: Readonly<Left>): boolean => row.field === field).length)} KEEP candidates`,
    ),
    `  by row: ${[...byRow].map(([row, count]: readonly [string, number]): string => `${row} ${String(count)}`).join(', ')}`,
    `template ${report.template.slug}: ${report.template.alone.length === NONE ? 'uses no name of its own' : 'uses names no other pinned shard uses'}`,
    ...report.template.alone.map(line),
    ...(report.fresh === undefined
      ? []
      : [
          `fresh ${report.fresh.slug}: ${report.fresh.added.length === NONE ? 'adds no name' : 'adds names no pinned shard uses'}`,
          ...report.fresh.added.map(line),
        ]),
    'left:',
    ...report.left.map(line),
    'KEEP candidates (Jake approves or a second user takes them):',
    ...report.keep.map(line),
    done(report)
      ? 'HA24 counters: done'
      : `HA24 counters: ${String(report.left.length)} names left`,
  ]
}

/** Every JSON file of a built shard folder, by its path inside the folder. */
async function folderFiles(dir: string): Promise<readonly SourceFile[]> {
  const names = await readdir(dir, { recursive: true })
  return await Promise.all(
    names
      .filter((name: string): boolean => name.endsWith('.json'))
      .map(async (name: string): Promise<SourceFile> => ({
        path: name.split(path.sep).join('/'),
        text: await readFile(path.join(dir, name), 'utf8'),
      })),
  )
}

async function enginePins(
  dir: string,
): Promise<Readonly<{ sha: string; text: string }>> {
  const git = async (args: readonly string[]): Promise<string> => {
    const { stdout } = await run('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      maxBuffer: GIT_BUFFER,
    })
    return stdout.trim()
  }
  const sha = await git(['rev-parse', 'origin/main'])
  return { sha, text: await git(['show', `${sha}:${PINS_PATH}`]) }
}

if (import.meta.main) {
  const args = process.argv.slice(FIRST_ARG)
  const freshAt = args.indexOf('--fresh')
  const freshDir = freshAt === ABSENT ? undefined : args[freshAt + ONE]
  const templateAt = args.indexOf('--template')
  const template = templateAt === ABSENT ? undefined : args[templateAt + ONE]
  const values = new Set([freshAt + ONE, templateAt + ONE])
  const engineDir =
    args.find(
      (arg: string, at: number): boolean =>
        !arg.startsWith('--') && !values.has(at),
    ) ?? path.resolve(import.meta.dirname, '../../../engine')
  if (
    (freshAt !== ABSENT && freshDir === undefined) ||
    template === undefined
  ) {
    process.stderr.write(
      'usage: node src/tools/ha24-report.ts [<engine checkout>] --template <slug> [--fresh <product dir>] [--json]\n',
    )
    process.exitCode = EXIT_USAGE
  } else {
    const { sha, text } = await enginePins(engineDir)
    const products = await pinnedProducts([{ path: PINS_PATH, text }])
    const fresh =
      freshDir === undefined
        ? undefined
        : productFacts(
            `fresh:${path.basename(freshDir)}`,
            await folderFiles(freshDir),
          )
    const report = ha24Report(sha, products, { template, fresh })
    process.stdout.write(
      args.includes('--json')
        ? `${JSON.stringify(report, undefined, ONE)}\n`
        : `${reportLines(report).join('\n')}\n`,
    )
    process.exitCode = done(report) ? NONE : EXIT_LEFT
  }
}

export { done, ha24Report, reportLines }
export type { Ha24Report, Left }
