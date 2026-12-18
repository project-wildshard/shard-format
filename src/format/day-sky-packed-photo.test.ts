/* oxlint-disable typescript/no-unsafe-type-assertion -- HA6 fixture: the step's own made-up JSON */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { dayRows, lookDayRow } from './keyed-sky-day.ts'
import { RowsSchema } from './rows.ts'
import { assertStandaloneArt } from './standalone-art.ts'

import type { CookMount } from './cook-data.ts'
import type { MigratingShard } from './format-migrations.ts'

// HOST-AUDIT HA6 (G2): a packed photo (its texels and horizon given, `file` its packed key) needs no unpacked image. A
// shard that ships only its packed keys writes its row without `image` and `gain`: admitted, and the art check names
// nothing for it to mount. The keyed look's repair names the unpacked pair from the look's `keyFiles`, which the art
// check asks the shard to ship.
const STEP = new URL('fixtures/step-ha6-day-sky.json', import.meta.url)
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as {
  before: { sections: Record<string, unknown> }
}

interface Photo {
  file: string
  width?: number
  image?: string
  gain?: string
}
interface Row {
  sky: { dome: { photos: Photo[] } }
}
interface FixedRow {
  readonly sky: {
    readonly dome: { readonly photos: readonly Readonly<Photo>[] }
  }
}

/** The keyed sky reading's two halves, as the chain's HA6 steps ran them before 0.122.0. */
const daySky = {
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the step edits the shard in place
  apply: (shard: MigratingShard): void => {
    const row = lookDayRow(shard)
    if (row !== undefined) {
      dayRows(shard)?.push(row)
    }
  },
}

function repairedRow(): Row {
  const shard = {
    index: {},
    sections: new Map(Object.entries(structuredClone(fixture.before.sections))),
    mounts: new Map<string, unknown>(),
  }
  daySky.apply(shard)
  const section = shard.sections.get('world/days') as { rows: { days: Row[] } }
  const [row] = section.rows.days
  if (row === undefined) {
    throw new Error('the keyed sky made no row')
  }
  return row
}

function admitted(days: readonly unknown[]): boolean {
  const rows = {
    strikes: [],
    weather: [],
    days,
    species: [],
    looks: [],
    compendiums: [],
    loot: [],
  }
  return safeParse(RowsSchema, rows).success
}

function mount(url: string): CookMount {
  return { url, path: `mounts${url}`, hash: 'a'.repeat(64), bytes: 1 }
}

/** The art an unpacked photo names (its image is its `file`), which a shard ships either way. */
function unpackedArt(row: FixedRow): CookMount[] {
  return row.sky.dome.photos
    .filter((photo: Readonly<Photo>): boolean => photo.width === undefined)
    .flatMap((photo: Readonly<Photo>): (string | undefined)[] => [
      photo.file,
      photo.image,
      photo.gain,
    ])
    .filter((url): url is string => url?.startsWith('/assets/') === true)
    .map((url: string): CookMount => mount(url))
}

/** The row with each packed photo's unpacked pair left out. */
function packedOnly(row: FixedRow): Row {
  const packed = structuredClone(row) as Row
  for (const photo of packed.sky.dome.photos) {
    if (photo.width !== undefined) {
      delete photo.image
      delete photo.gain
    }
  }
  return packed
}

test('HA6: a packed photo that names no unpacked image is admitted and asks for no art', (): void => {
  const row = repairedRow()
  const packedPhotos = row.sky.dome.photos.filter(
    (photo: Readonly<Photo>): boolean => photo.width !== undefined,
  )
  expect(packedPhotos.length).toBeGreaterThan(0)
  expect(
    packedPhotos.every(
      (photo: Readonly<Photo>): boolean => photo.gain !== undefined,
    ),
  ).toBe(true)
  // As repaired: the packed photo names its unpacked pair from the look's `keyFiles`, refused unmounted
  expect((): void => {
    assertStandaloneArt([row], unpackedArt(row))
  }).toThrow(/Missing shardfile asset/u)
  // Packed only: the pair left out
  const packed = packedOnly(row)
  expect(admitted([packed])).toBe(true)
  expect((): void => {
    assertStandaloneArt([packed], unpackedArt(packed))
  }).not.toThrow()
})
