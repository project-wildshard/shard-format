import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { parse } from 'valibot'

import { fixture, perch } from '../../format/fixtures/perch-authority.ts'
import { ReturnProgramWireDocumentSchema } from '../../format/returnProgramDocument.ts'
import { assetCost } from '../../format/shardfile-assets.ts'
import { parseShardfile } from '../../format/shardSchema.ts'

import type { ScriptAdmissionRows } from '../../format/scriptContract.ts'
import type { Shardfile } from '../../format/shardSchema.ts'

type ReturnProgramWire = ReturnType<
  typeof parse<typeof ReturnProgramWireDocumentSchema>
>

interface AdmissionFixture {
  readonly shard: Shardfile
  readonly assets: ReadonlyMap<string, Uint8Array>
  readonly scripts: ScriptAdmissionRows
}

function digest(bytes: Readonly<Uint8Array>): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function jsonFixture(name: string): object {
  const text = readFileSync(
    new URL(`../../format/fixtures/${name}.json`, import.meta.url),
    'utf8',
  )
  const value: unknown = JSON.parse(text)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Expected fixture object')
  }
  return value
}

// WASM-HOST H26: v1 modules are retired, so the perch VM is the ABI-2 projection fixture's real runtime artifact.
function projection(): ReturnProgramWire & {
  v2: NonNullable<ReturnProgramWire['v2']>
} {
  const program = parse(
    ReturnProgramWireDocumentSchema,
    jsonFixture('perch-projection'),
  )
  if (program.v2 === undefined) {
    throw new Error('Missing ABI-2 perch fixture')
  }
  return { ...program, v2: program.v2 }
}

function contract(): {
  abi: 2
  lane: 'sim' | 'project' | 'view'
  pages: number
  ioBytes: number
  compilerRevision: 1
  admissionRevision: 1
} {
  const { artifact } = projection().v2
  return {
    abi: 2,
    lane: artifact.lane,
    pages: artifact.pages,
    ioBytes: artifact.ioBytes,
    compilerRevision: artifact.compilerRevision,
    admissionRevision: artifact.admissionRevision,
  }
}

/** Real native VM bytes, with distinct valid custom sections for unrelated guests. */
function fixtureBinaries(extraModules: number): Uint8Array[] {
  const bytes = Uint8Array.from(
    readFileSync(
      new URL('../../format/fixtures/perch-projection.wasm', import.meta.url),
    ),
  )
  return [
    bytes,
    ...Array.from(
      { length: extraModules },
      (_unused: unknown, index: number): Uint8Array =>
        new Uint8Array([...bytes, 0, 2, 1, 65 + index]),
    ),
  ]
}

function fixtureFile(binary: Readonly<Uint8Array>): Shardfile['files'][number] {
  return {
    hash: digest(binary),
    kind: 'wasm',
    compressed: binary.length,
    ...assetCost('wasm', binary, contract()),
    dependencies: [],
    critical: true,
  }
}

function fixtureBudget(
  files: readonly Readonly<{
    decoded: number
    gpu: number
    compressed: number
  }>[],
): Pick<Shardfile, 'budgets' | 'serverBudget'> {
  const resident = files.reduce(
    (sum: number, file: Readonly<{ decoded: number; gpu: number }>): number =>
      sum + file.decoded + file.gpu + 65_536 * 2,
    0,
  )
  return {
    budgets: {
      library: { resident: 0, compressed: 0 },
      overlap: 0,
      sim: {
        resident,
        compressed: files.reduce(
          (sum: number, file: Readonly<{ compressed: number }>): number =>
            sum + file.compressed,
          0,
        ),
      },
    },
    serverBudget: {
      tickMicros: 1000,
      memory: resident,
      entities: 100,
      commandsPerTick: 32,
    },
  }
}

/** Checked empty-world declaration, with real inventoried native VM bytes. */
function admissionFixture(extraModules = 0): AdmissionFixture {
  const program = projection()
  const binaries = fixtureBinaries(extraModules)
  const files = binaries.map(
    (bytes: Readonly<Uint8Array>): Shardfile['files'][number] =>
      fixtureFile(bytes),
  )
  const shard = parseShardfile({
    ...jsonFixture('perch-world'),
    files,
    ...fixtureBudget(files),
    critical: files.map(
      (file: Readonly<{ hash: string }>): string => file.hash,
    ),
    creatures: {
      ...fixture(),
      perchBodies: [{ ...perch, program: { ...program, bytes: '' } }],
    },
  })
  const { pages, ioBytes, compilerRevision, admissionRevision } = contract()
  const scripts: ScriptAdmissionRows = files
    .slice(1)
    .map(
      (
        file: Readonly<{ hash: string }>,
        index: number,
      ): ScriptAdmissionRows[number] => ({
        abi: 2,
        // The fixture's artifact is a project-lane projection (perch-projection.json).
        lane: 'project',
        pages,
        ioBytes,
        compilerRevision,
        admissionRevision,
        id: `fixture.extra.${index}`,
        side: 'sim',
        module: `blobs/wasm/${file.hash}.wasm`,
      }),
    )
  return {
    shard,
    scripts,
    assets: new Map(
      binaries.map((bytes: Readonly<Uint8Array>): [string, Uint8Array] => [
        digest(bytes),
        Uint8Array.from(bytes),
      ]),
    ),
  }
}

export { admissionFixture, digest, fixtureBudget, jsonFixture }
