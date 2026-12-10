import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { outputFixture } from '../test/helpers/output-fixture.ts'
import { ToonArmsLookSchema } from './heldArms.ts'
import { shardfileRules } from './shardSchema.ts'
import { StreamedCoverSchema } from './streamedCover.ts'
import { toonLightingRules } from './toon-lighting-rules.ts'
import { ToonLookSchema } from './toonLook.ts'

// HOST-AUDIT HA7 (G5, 0.110): a toon look may leave its lighting to the look/look style's toon preset, and the held
// arms and a streamed cover theirs to the look's.
const LIGHT = { id: 'fixture.day', initial: {} }
const PRESET = { preset: 'toon', params: { lift: [0.1, 0.1, 0.2] } }
const LOOK =
  'look/toon names no lighting, so look/look style.lighting is the toon preset'
const FOLLOW =
  'so look/toon names one or look/look style.lighting is the toon preset'

/** A plan whose world assembly has one streamed cover, naming `lighting` or none. */
function plan(lighting?: string): object {
  const rows = lighting === undefined ? {} : { lighting }
  return {
    features: [
      {
        kind: 'world.assembly',
        rows: {
          stages: [
            { kind: 'place', id: 'a' },
            { kind: 'streamed-cover', id: 'cover', rows },
          ],
        },
      },
    ],
  }
}

test('HA7: the toon look, held arms and streamed cover may name no lighting', (): void => {
  for (const schema of [
    ToonLookSchema,
    ToonArmsLookSchema,
    StreamedCoverSchema,
  ]) {
    // An empty row is refused for its other fields, never for its lighting
    const keys: string[] = []
    for (const issue of safeParse(schema, {}).issues ?? []) {
      keys.push(String(issue.path?.[0]?.key))
    }
    expect(keys.length).toBeGreaterThan(1)
    expect(keys).not.toContain('lighting')
  }
})

test('HA7: a look naming its own lighting, or a toon preset, needs nothing more', (): void => {
  const sections = new Map<string, unknown>([
    ['look/toon', { lighting: LIGHT }],
    ['held/arms', { look: {} }],
    ['client/plan', plan()],
  ])
  expect(toonLightingRules(sections, {})).toEqual([])
  const bare = new Map<string, unknown>([
    ['look/toon', {}],
    ['held/arms', { look: {} }],
    ['client/plan', plan()],
    ['server/plan', plan()],
  ])
  expect(toonLightingRules(bare, PRESET)).toEqual([])
  expect(toonLightingRules(new Map(), {})).toEqual([])
  expect(toonLightingRules(undefined, {})).toEqual([])
})

test('HA7: a look, arms or cover naming no lighting, with no light to follow, is refused by name', (): void => {
  const bare = new Map<string, unknown>([
    ['look/toon', {}],
    ['held/arms', { look: {} }],
    ['client/plan', plan()],
    ['server/plan', plan('fixture.day')],
  ])
  expect(toonLightingRules(bare, { preset: 'painted' })).toEqual([
    LOOK,
    `held/arms look names no lighting, ${FOLLOW}`,
    `client/plan world.assembly stage cover names no lighting, ${FOLLOW}`,
  ])
  // Arms and covers that name their own need no look
  const own = new Map<string, unknown>([
    ['held/arms', { look: { lighting: LIGHT } }],
    ['client/plan', plan('fixture.day')],
  ])
  expect(toonLightingRules(own, {})).toEqual([])
})

test('HA7: the headless projection, plans only, is not judged again', (): void => {
  const projection = new Map<string, unknown>([
    ['client/plan', plan()],
    ['server/plan', plan()],
  ])
  expect(toonLightingRules(projection, {})).toEqual([])
  const full = new Map<string, unknown>([
    ['server/plan', plan()],
    ['ui/strings', {}],
  ])
  expect(toonLightingRules(full, {})).toEqual([
    `server/plan world.assembly stage cover names no lighting, ${FOLLOW}`,
  ])
})

test('HA7: shard admission runs the rule', (): void => {
  const source = outputFixture()
  const sections = new Map<string, unknown>([['look/toon', {}]])
  expect(shardfileRules(source, sections)).toContain(LOOK)
  const styled = {
    ...source,
    look: { ...source.look, style: { lighting: { preset: 'toon' as const } } },
  }
  expect(shardfileRules(styled, sections)).not.toContain(LOOK)
})

test('HA7: no authored lighting id takes a preset id, and toon params have their shapes', (): void => {
  const taken = new Map<string, unknown>([
    ['look/toon', { lighting: { id: 'look.style.toon:fixture', initial: {} } }],
    ['client/plan', plan('look.style.toon:fixture')],
  ])
  expect(toonLightingRules(taken, {})).toEqual([
    'look/toon lighting takes an id under look.style., which the engine keeps for style presets',
    'client/plan world.assembly stage cover lighting takes an id under look.style., which the engine keeps for style presets',
  ])
  const params = {
    preset: 'toon',
    params: { lift: [0.3, 0.4], rim: [1, 1, 1], cloudShadow: [0.7], night: 0 },
  }
  expect(toonLightingRules(new Map(), params)).toEqual([
    'look/look style.lighting toon param lift is three numbers',
    'look/look style.lighting toon param cloudShadow is a number',
  ])
  expect(toonLightingRules(new Map(), PRESET)).toEqual([])
})
