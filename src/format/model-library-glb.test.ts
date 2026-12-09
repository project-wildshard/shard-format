// oxlint-disable max-statements, unicorn/number-literal-case, unicorn/numeric-separators-style, typescript/no-unsafe-type-assertion -- a test: a GLB header written byte by byte, its magic in hex
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import {
  glbDocument,
  libraryChannelAttribute,
  modelLibraryFolderErrors,
  modelLibraryWarnings,
} from './model-library-glb.ts'
import { ModelLibrarySchema } from './model-library.ts'

const HEADER = 20
const ALIGN = 4

/** A GLB of one JSON chunk. */
function glb(json: object): Uint8Array {
  let text = JSON.stringify(json)
  while (text.length % ALIGN !== 0) {
    text += ' '
  }
  const body = new TextEncoder().encode(text)
  const bytes = new Uint8Array(HEADER + body.length)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, 0x46546c67, true)
  view.setUint32(4, 2, true)
  view.setUint32(8, bytes.length, true)
  view.setUint32(12, body.length, true)
  view.setUint32(16, 0x4e4f534a, true)
  bytes.set(body, HEADER)
  return bytes
}

const ROCK = glb({
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'Rock', mesh: 0 }],
  meshes: [
    { name: 'Rock', primitives: [{ attributes: { POSITION: 0, _SWAY: 1 } }] },
  ],
  accessors: [
    { type: 'VEC3', count: 8 },
    { type: 'SCALAR', count: 8 },
  ],
})
const FILES = [{ name: 'rock.glb', hash: 'a'.repeat(64) }]
const ASSETS = new Map([['a'.repeat(64), ROCK]])

test('HA11: a vertex channel aName rides the glTF attribute _NAME', (): void => {
  expect(libraryChannelAttribute('aSway')).toBe('_SWAY')
  expect(typeof glbDocument(ROCK)).toBe('object')
  expect(glbDocument(new Uint8Array(4))).toBe('is shorter than a GLB header')
})

test('HA11: folder admission reads the library GLBs: named files, meshes and channels', (): void => {
  const row = { id: 'rock', file: 'rock.glb', mesh: 'Rock' }
  expect(
    modelLibraryFolderErrors(
      { models: [{ ...row, channels: [{ name: 'aSway', size: 1 }] }] },
      FILES,
      ASSETS,
    ),
  ).toEqual([])
  expect(modelLibraryFolderErrors(undefined, FILES, ASSETS)).toEqual([])
  expect(
    modelLibraryFolderErrors(
      { models: [{ ...row, file: 'gone.glb' }] },
      FILES,
      ASSETS,
    ),
  ).toEqual(['models/library names gone.glb, which the product does not hold'])
  expect(
    modelLibraryFolderErrors(
      { models: [{ ...row, mesh: 'Tree' }] },
      FILES,
      ASSETS,
    ),
  ).toEqual(['models/library rock file: rock.glb holds no mesh named Tree'])
  expect(
    modelLibraryFolderErrors(
      { models: [{ ...row, channels: [{ name: 'aSway', size: 2 }] }] },
      FILES,
      ASSETS,
    ),
  ).toEqual([
    'models/library rock file mesh Rock primitive 0 carries aSway (_SWAY) 1 wide, not 2',
  ])
})

test('HA11: a variant carries its own far image only beside the row’s far form', (): void => {
  const far = {
    kind: 'impostor',
    from: 80,
    file: 'rock-far.png',
    size: [2, 2],
    frames: 8,
    views: 'ring',
    grid: [8, 1],
  }
  const row = {
    id: 'rock',
    file: 'rock.glb',
    variants: [{ id: 'mossy', far: { file: 'mossy-far.png' } }],
  }
  expect(
    safeParse(ModelLibrarySchema, { models: [{ ...row, far }] }).success,
  ).toBe(true)
  expect(safeParse(ModelLibrarySchema, { models: [row] }).success).toBe(false)
})

test('Codex HA11 r1: far images are named product files; the folder check warns, it never refuses', (): void => {
  const far = {
    kind: 'impostor' as const,
    from: 80,
    file: 'rock-far.png',
    size: [2, 2] as [number, number],
    frames: 8,
    views: 'ring' as const,
    grid: [8, 1] as [number, number],
  }
  const row = {
    id: 'rock',
    file: 'rock.glb',
    far,
    variants: [{ id: 'mossy', far: { file: 'mossy-far.png' } }],
  }
  const files = [
    ...FILES,
    { name: 'rock-far.png', hash: 'b'.repeat(64) },
    { name: 'mossy-far.png', hash: 'c'.repeat(64) },
  ]
  expect(
    modelLibraryFolderErrors({ models: [row] as never }, files, ASSETS),
  ).toEqual([])
  expect(
    modelLibraryFolderErrors({ models: [row] as never }, FILES, ASSETS),
  ).toEqual([
    'models/library names rock-far.png, which the product does not hold',
    'models/library names mossy-far.png, which the product does not hold',
  ])
  expect(modelLibraryWarnings({ models: [row] }, files, ASSETS)).toEqual([])
  expect(modelLibraryWarnings({ models: [row] }, FILES, ASSETS)).toEqual([
    'model library files: models/library names rock-far.png, which the product does not hold; models/library names mossy-far.png, which the product does not hold',
  ])
  expect(modelLibraryWarnings({ nonsense: true }, FILES, ASSETS)).toEqual([])
})

test('Codex HA11 r2: a GLB the reader cannot walk is a warning, never a thrown validation', (): void => {
  const odd = glb({
    scene: 0,
    scenes: [{ nodes: 42 }],
    nodes: [],
    meshes: [],
  })
  const assets = new Map([['a'.repeat(64), odd]])
  const row = { id: 'rock', file: 'rock.glb', mesh: 'Rock' }
  expect((): string[] =>
    modelLibraryFolderErrors({ models: [row] }, FILES, assets),
  ).toThrow()
  const warnings = modelLibraryWarnings({ models: [row] }, FILES, assets)
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toMatch(/^model library files: /u)
})
