// oxlint-disable import/max-dependencies, eslint/max-statements, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- a test edits its own copy of the corpus
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import { beforeAll, expect, test } from 'vitest'

import { parseIncomingIndex } from './incoming.ts'
import { issueCodeOf } from './issue-codes.ts'
import { assembleOutputShardfile } from './outputIndex.ts'
import { writtenSourceBytes } from './save-revision.ts'
import { prepareAssetDecoders } from './shardfile-assets.ts'
import { nodeStreamPorts } from './shardfile-stream-node.ts'
import { validateShardfileStream } from './shardfile-stream.ts'
import { validateShardfileFolder } from './shardfileValidation.ts'
import { readTar, writeTar } from './tar.ts'
import { validationSourceBytes } from './validationReceipt.ts'

// HOST-AUDIT HA22 (Codex r2): a row naming a director file the folder does not carry is refused alike by the folder
// validator and the streaming one (the upload path), on the made-up CLI product with a `server/quest` section added.

type Files = ReadonlyMap<string, Readonly<Uint8Array>>
type Json = Record<string, unknown>

const CORPUS = new URL('../test/fixtures/cli-fixture/', import.meta.url)
  .pathname
const ROWS = { file: 'quests/rows.json' }

function sha256(bytes: Readonly<Uint8Array>): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function corpusFiles(): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>()
  for (const entry of readdirSync(CORPUS, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isDirectory()) {
      const absolute = path.join(entry.parentPath, entry.name)
      files.set(
        path.relative(CORPUS, absolute).split(path.sep).join('/'),
        new Uint8Array(readFileSync(absolute)),
      )
    }
  }
  return files
}

function parsed(bytes: Readonly<Uint8Array> | undefined): Json {
  return JSON.parse(new TextDecoder().decode(bytes)) as Json
}

/** The corpus with a `server/quest` section whose one composition row names `director`, its source hash restated. */
function withQuest(director: boolean | string): Files {
  const files = corpusFiles()
  const index = parsed(files.get('shard.json'))
  const section = {
    version: 1,
    hosts: [
      {
        host: 'quest.composition',
        rows: ROWS,
        spots: ROWS,
        counters: ROWS,
        director,
      },
    ],
  }
  const bytes = validationSourceBytes(section)
  files.set('sections/server/quest.json', bytes)
  const sections = index['sections'] as Json[]
  sections.push({
    name: 'server/quest',
    path: 'sections/server/quest.json',
    schema: 'wildshard:server/quest@1',
    hash: sha256(bytes),
    bytes: bytes.length,
  })
  const payloads = new Map(
    sections.map((row: Json): [string, unknown] => [
      String(row['name']),
      parsed(files.get(String(row['path']))),
    ]),
  )
  const declared = parseIncomingIndex(structuredClone(index))
  ;(index['build'] as Json)['sourceHash'] = sha256(
    writtenSourceBytes(
      assembleOutputShardfile(declared, payloads),
      declared.formatVersion,
    ),
  )
  files.set('shard.json', validationSourceBytes(index))
  return files
}

function coded(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return `[${issueCodeOf(error) ?? 'none'}] ${message}`
}

async function verdicts(files: Files): Promise<[string, string]> {
  const tar = writeTar(files)
  let folder = 'ok'
  try {
    validateShardfileFolder(
      {
        read: (file: string): Uint8Array =>
          new Uint8Array(readTar(tar).get(file) ?? []),
        paths: (): Iterable<string> => readTar(tar).keys(),
      },
      { hash: sha256 },
    )
  } catch (error) {
    folder = coded(error)
  }
  let stream = 'ok'
  try {
    await validateShardfileStream(
      async function* chunks(): AsyncGenerator<Uint8Array> {
        yield tar
        await Promise.resolve()
      },
      nodeStreamPorts({ brotli: false }),
    )
  } catch (error) {
    stream = coded(error)
  }
  return [folder, stream]
}

beforeAll(async (): Promise<void> => {
  await prepareAssetDecoders()
})

test('HOST-AUDIT HA22 (Codex r2): both validators refuse a named director the folder does not carry', async (): Promise<void> => {
  const [folder, stream] = await verdicts(withQuest('directors/finale.json'))
  expect(folder).toBe(
    '[director-file] server/quest names director directors/finale.json, which the folder does not carry',
  )
  expect(stream).toBe(folder)
})

test('HOST-AUDIT HA22 (Codex r2): both validators let a row read the default director', async (): Promise<void> => {
  expect(await verdicts(withQuest(true))).toEqual(['ok', 'ok'])
})
