import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { array, parse, record, strictObject, string } from 'valibot'

import { pinnedProducts } from './one-way-pins.ts'

import type { ProductFacts } from './one-way-products.ts'

// HOST-AUDIT HA23 (NEXT N6): RUNTIME-CONTRACT's users column. The pins are not in this repo, so the page cannot read
// them; `node src/tools/contract-users.ts write` reads engine's product pins (origin/main `test/pins/shardfiles.json`,
// the tars from ~/.cache/wildshard/pins or the pins release) and records which pinned shard uses each section,
// client plan kind, server host and named-file family in contract-users.json. The page is generated from that file, so
// a clean copy regenerates the page; the file is re-measured by hand, as runtime-hosts.json is copied by hand.

/** Data on real uploads (which pinned shard uses what), so it sits with the corpus: meta HOST-AUDIT HA3 keeps zone
 *  slugs out of src/ and docs/, and the page prints counts only. */
const USERS_URL = new URL('../../corpus/contract-users.json', import.meta.url)
const COMMAND_ARG = 2
const ENGINE_ARG = 3
const EXIT_USAGE = 2
const INDENT = 1
const PINS_PATH = 'test/pins/shardfiles.json'

const Names = array(string())
const Users = record(string(), Names)
const UsersSchema = strictObject({
  $doc: string(),
  engine: string(),
  shards: Names,
  sections: Users,
  kinds: Users,
  hosts: Users,
  families: Users,
})
type UsersTable = Readonly<Record<string, readonly string[]>>
/** Which pinned shards use each contract name. */
type ContractUsers = Readonly<{
  $doc: string
  engine: string
  shards: readonly string[]
  sections: UsersTable
  kinds: UsersTable
  hosts: UsersTable
  families: UsersTable
}>
const NONE = '—'
const EMPTY = 0
// eslint-disable-next-line typescript/strict-void-return -- Node execFile returns a child while its callback supplies the result.
const run = promisify(execFile)

/** Each name's users, sorted, from one list per product. */
function usersOf(
  products: readonly ProductFacts[],
  names: (product: Readonly<ProductFacts>) => readonly string[],
): Record<string, string[]> {
  const users = new Map<string, Set<string>>()
  for (const product of products) {
    for (const name of names(product)) {
      users.set(name, (users.get(name) ?? new Set()).add(product.slug))
    }
  }
  return Object.fromEntries(
    [...users]
      .toSorted(
        (
          [left]: readonly [string, Set<string>],
          [right]: readonly [string, Set<string>],
        ): number => left.localeCompare(right),
      )
      .map(
        ([name, slugs]: readonly [string, Set<string>]): [string, string[]] => [
          name,
          [...slugs].toSorted(),
        ],
      ),
  )
}

/** The users record from the pinned products. */
function contractUsers(
  engine: string,
  products: readonly ProductFacts[],
): ContractUsers {
  return {
    $doc: 'HOST-AUDIT HA23: which engine-pinned shard uses each RUNTIME-CONTRACT name. Written by `node src/tools/contract-users.ts write`; never by hand.',
    engine,
    shards: products
      .map((product: Readonly<ProductFacts>): string => product.slug)
      .toSorted(),
    sections: usersOf(
      products,
      (product: Readonly<ProductFacts>): readonly string[] => product.sections,
    ),
    kinds: usersOf(
      products,
      (product: Readonly<ProductFacts>): readonly string[] => product.pageKinds,
    ),
    hosts: usersOf(
      products,
      (product: Readonly<ProductFacts>): readonly string[] => product.hosts,
    ),
    families: usersOf(
      products,
      (product: Readonly<ProductFacts>): readonly string[] => product.families,
    ),
  }
}

/** Read and check contract-users.json. */
async function readContractUsers(): Promise<ContractUsers> {
  const parsed: unknown = JSON.parse(await readFile(USERS_URL, 'utf8'))
  return parse(UsersSchema, parsed)
}

/** Engine's origin/main revision and product pins, read from its checkout without touching its tree. */
async function enginePinsAt(
  dir: string,
): Promise<Readonly<{ sha: string; text: string }>> {
  const git = async (args: readonly string[]): Promise<string> => {
    const { stdout } = await run('git', ['-C', dir, ...args], {
      encoding: 'utf8',
    })
    return stdout.trim()
  }
  const sha = await git(['rev-parse', 'origin/main'])
  return { sha, text: await git(['show', `${sha}:${PINS_PATH}`]) }
}

/** HA23: the pinned shards that use a name, as a page cell: how many of all (the page names no zone, HA3; which ones
 *  is in corpus/contract-users.json). */
function usersCell(users: UsersTable, name: string, of: number): string {
  const slugs = users[name] ?? []
  if (slugs.length === EMPTY) {
    return NONE
  }
  return `${String(slugs.length)} of ${String(of)}`
}

if (import.meta.main) {
  if (process.argv[COMMAND_ARG] === 'write') {
    const dir =
      process.argv[ENGINE_ARG] ??
      path.resolve(import.meta.dirname, '../../../engine')
    const { sha, text } = await enginePinsAt(dir)
    const products = await pinnedProducts([{ path: PINS_PATH, text }])
    const users = contractUsers(sha, products)
    await writeFile(USERS_URL, `${JSON.stringify(users, undefined, INDENT)}\n`)
    // The repo's formatter owns JSON layout too, so the record is written in its shape (format:check passes)
    await run('pnpm', ['exec', 'npr', 'oxfmt', fileURLToPath(USERS_URL)], {
      encoding: 'utf8',
    })
    process.stdout.write(
      `contract-users.json: ${String(users.shards.length)} pinned shards at engine ${sha}\n`,
    )
  } else {
    process.stderr.write(
      'usage: node src/tools/contract-users.ts write [<engine checkout>]\n',
    )
    process.exitCode = EXIT_USAGE
  }
}

export { contractUsers, readContractUsers, usersCell }
export type { ContractUsers }
