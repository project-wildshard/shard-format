import { parse, safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ClientFeatureSchema } from './clientPlan.ts'
import { CLIENT_FEATURE_SIDES } from './feature-sides.ts'

// HOST-AUDIT HA12 (ha12-3): the generic scene-page row. It names a page document and its optional interior (the old
// `cave` sub-row) with no zone noun, and the engine installs it as it installed `world.forest-page`.
const interior = {
  file: 'world/interiors/one.json',
  cap: { shard: { through: 1, max: 512 }, grid: { through: 2, max: 1024 } },
  spots: { ranged: 'ranged', zone: 'inside', fade: 2, max: 8 },
}

test('world.scene-page admits a page file and its interior', (): void => {
  const row = parse(ClientFeatureSchema, {
    kind: 'world.scene-page',
    file: 'world/biome-pages/one.json',
    interior,
  })
  expect(row).toEqual({
    kind: 'world.scene-page',
    file: 'world/biome-pages/one.json',
    interior,
  })
  expect(
    parse(ClientFeatureSchema, { kind: 'world.scene-page', file: 'a.json' }),
  ).toEqual({
    kind: 'world.scene-page',
    file: 'a.json',
  })
})

test('world.scene-page refuses the old zone word for its interior', (): void => {
  expect(
    safeParse(ClientFeatureSchema, {
      kind: 'world.scene-page',
      file: 'a.json',
      cave: interior,
    }).success,
  ).toBe(false)
})

test('world.scene-page is on both sides, as world.forest-page was', (): void => {
  expect(CLIENT_FEATURE_SIDES['world.scene-page']).toEqual({
    server: 'collision',
    side: 'both',
  })
  expect(
    safeParse(ClientFeatureSchema, {
      kind: 'world.forest-page',
      file: 'a.json',
    }).success,
  ).toBe(false)
})
