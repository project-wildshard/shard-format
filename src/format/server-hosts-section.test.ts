import { expect, test } from 'vitest'

import { parseNativeAssembly } from './nativeAssembly.ts'
import {
  PLATFORM_DATA_SECTIONS,
  parsePlatformDataSection,
} from './platformDataSections.ts'
import { ACCEPTED_SECTION_VERSIONS } from './section-versions.ts'

// FORMAT-PRUNE FP16d (meta): `server/riding`, `server/boss` and `server/patrol` hold a family's native host rows, so a
// plan names none. Each row names its host; the engine admits it with the plan's own row schema, and a plan may now be
// empty of hosts.
const SECTIONS = ['server/boss', 'server/patrol'] as const
const planOf = (row: unknown): unknown => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  features: [row],
})

// HOST-AUDIT HA18 (lane enc-home, D32): the last two family sections went with their hosts; a fight's encounter row
// holds its host as its `stand` (encounter-stand.ts)
test('no family section is left: server/boss and server/patrol are unknown', (): void => {
  for (const name of SECTIONS) {
    expect(Object.hasOwn(ACCEPTED_SECTION_VERSIONS, name)).toBe(false)
    expect(Object.hasOwn(PLATFORM_DATA_SECTIONS, name)).toBe(false)
  }
})

test('a native plan may name no host', (): void => {
  const plan = parseNativeAssembly({
    kind: 'native-assembly',
    level: { speed: 5, ground: { size: 500, height: 0 } },
    terrain: { kind: 'flat' },
    navigation: 'shard',
    entries: {},
    features: [],
  })
  expect(plan.features).toEqual([])
})

test('server/world holds a native plan without its kind and hosts, at version 1', (): void => {
  const world = {
    version: 1,
    level: { speed: 5, ground: { size: 500, height: 0 } },
    terrain: { kind: 'bake-ground' },
    navigation: 'shard',
    entries: { walk: { lanes: 23 } },
    collision: { resolution: 256 },
  }
  expect(parsePlatformDataSection('server/world', world)).toEqual(world)
  expect(ACCEPTED_SECTION_VERSIONS['server/world']).toEqual([1])
  expect((): unknown =>
    parsePlatformDataSection('server/world', { ...world, features: [] }),
  ).toThrow()
})

test("HOST-AUDIT HA17 (lane ha17): riding.trample is no host; the trail is the page's painted grass rows", (): void => {
  expect(parseNativeAssembly(planOf({ host: 'decisions' })).features).toEqual([
    { host: 'decisions' },
  ])
  expect((): unknown =>
    parseNativeAssembly(
      planOf({
        host: 'riding.trample',
        id: 'nalati.trample',
        radius: 0.55,
        strength: 1,
        speedLimit: 30,
      }),
    ),
  ).toThrow(/riding\.trample/u)
})
