// oxlint-disable typescript/explicit-function-return-type, unicorn/consistent-function-scoping -- a test: a byte source built inline
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { WorldFieldsSchema } from './look-style.ts'
import { SCRIPT_COMMANDS } from './script-abi-ids.ts'
import {
  WORLD_FIELD_COMMANDS,
  worldFieldByteErrors,
  worldFieldByteLength,
  worldFieldWarnings,
} from './world-field-bytes.ts'

const HASH = 'a'.repeat(64)
const FIELD = {
  id: 'grass',
  channels: 2,
  cell: 0.5,
  min: [-10, -5] as [number, number],
  max: [10, 5] as [number, number],
  rest: [0, 0],
  source: 'bake' as const,
  file: HASH,
}

test('HA7: a baked field is width x depth cells of its channels in its encoding, no header', (): void => {
  expect(worldFieldByteLength(FIELD)).toBe(40 * 20 * 2)
  expect(worldFieldByteLength({ ...FIELD, encoding: 'f32' })).toBe(
    40 * 20 * 2 * 4,
  )
  expect(worldFieldByteLength({ ...FIELD, max: [10.2, 5] })).toBe(41 * 20 * 2)
  expect(
    safeParse(WorldFieldsSchema, [{ ...FIELD, encoding: 'u16' }]).success,
  ).toBe(true)
  expect(
    safeParse(WorldFieldsSchema, [{ ...FIELD, encoding: 'u32' }]).success,
  ).toBe(false)
  const bytes = (length: number) => (): Uint8Array => new Uint8Array(length)
  expect(worldFieldByteErrors([FIELD], bytes(1600))).toEqual([])
  expect(worldFieldByteErrors([FIELD], bytes(1599))).toEqual([
    'look.fields grass: its baked file is 1599 bytes, not the 1600 its layout takes',
  ])
  expect(worldFieldByteErrors([FIELD], (): undefined => undefined)).toEqual([])
})

test('HA7: a script writes a world field through its own view id, apart from the lowered commands', (): void => {
  expect(WORLD_FIELD_COMMANDS['view.worldField']).toBe(106)
  expect(Object.values(SCRIPT_COMMANDS)).not.toContain(106)
})

test('Codex HA7 r1: a mis-sized bake is a validator warning, never a refusal', (): void => {
  const assets = (length: number): ReadonlyMap<string, Uint8Array> =>
    new Map([[HASH, new Uint8Array(length)]])
  expect(worldFieldWarnings([FIELD], assets(1600))).toEqual([])
  expect(worldFieldWarnings([FIELD], new Map())).toEqual([])
  expect(worldFieldWarnings([FIELD], assets(1))).toEqual([
    'world field files: look.fields grass: its baked file is 1 bytes, not the 1600 its layout takes',
  ])
})
