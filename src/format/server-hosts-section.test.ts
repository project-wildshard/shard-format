import { expect, test } from 'vitest'

import { parseNativeAssembly } from './nativeAssembly.ts'
import { parsePlatformDataSection } from './platformDataSections.ts'
import { ACCEPTED_SECTION_VERSIONS } from './section-versions.ts'

// FORMAT-PRUNE FP16d (meta): `server/riding`, `server/boss` and `server/patrol` hold a family's native host rows, so a
// plan names none. Each row names its host; the engine admits it with the plan's own row schema, and a plan may now be
// empty of hosts.
// HOST-AUDIT HA17 (lane ha17): `riding.trample` is deleted; the taming row stands for any host row (ha17-6: and
// `riding.groups`; ha17-8: and `riding.hunt`; ha17-9: and `riding.elites`, `riding.elites-ready`)
const trample = {
  host: 'riding.taming',
  rows: { file: 'server/taming.json' },
  poses: { file: 'sim/taming-poses.json' },
  pose: { file: 'actors/species-looks.json' },
}
const SECTIONS = ['server/riding', 'server/boss', 'server/patrol'] as const
const planOf = (row: unknown): unknown => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  features: [row],
})

test('each family section holds host rows at version 1', (): void => {
  for (const name of SECTIONS) {
    const value = { version: 1, hosts: [trample, { host: 'riding.roster' }] }
    expect(parsePlatformDataSection(name, value)).toEqual(value)
    expect(ACCEPTED_SECTION_VERSIONS[name]).toEqual([1])
  }
})

test('a family section refuses a row with no host, no rows and a wrong version', (): void => {
  for (const bad of [
    { version: 1, hosts: [{ id: 'no host' }] },
    { version: 1, hosts: [] },
    { version: 2, hosts: [trample] },
  ]) {
    expect((): unknown =>
      parsePlatformDataSection('server/riding', bad),
    ).toThrow()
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
  expect(
    parseNativeAssembly(planOf({ host: 'riding.roster' })).features,
  ).toEqual([{ host: 'riding.roster' }])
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
