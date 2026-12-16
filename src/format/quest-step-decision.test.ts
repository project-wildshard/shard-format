// oxlint-disable typescript/prefer-readonly-parameter-types, typescript/no-unsafe-type-assertion -- a test: fixtures and copies
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { QuestTableStepRulesSchema } from './quest-runtime-parts.ts'

type Json = Record<string, unknown>

// HOST-AUDIT HA19 (lane quest-wasm, 0.118): a step rules row may carry the zone's step decision, which the engine asks
// in place of evaluating the rows' conditions itself
const aliases = (values: string[]): Record<string, string> =>
  Object.fromEntries(values.map((value): [string, string] => [value, value]))
const program = (names: {
  signals: string[]
  fields: string[]
  channels: string[]
}): Json => ({
  bytes: '',
  script: {
    abi: '2.0',
    binding: { shard: true },
    commands: ['channel'],
    id: 'zone.life',
    module: `blobs/wasm/${'c'.repeat(64)}.wasm`,
    on: ['signal'],
    onFail: 'hold',
    pages: 1,
    params: {},
    reads: ['field'],
    side: 'sim',
    source: 'behaviour/life.as',
    state: [],
    stateVersion: 1,
    // oxlint-disable-next-line unicorn/no-null -- the program row's own null tick
    tick: null,
    fields: aliases(names.fields),
    signals: aliases(names.signals),
    channels: aliases(names.channels),
  },
})
const RULES: Json = {
  version: 1,
  guards: [],
  steps: [
    {
      id: 'pay',
      kind: 'talk',
      target: 'keeper',
      when: { all: ['thanked'] },
      effects: [{ kind: 'flag', flag: 'paid' }],
    },
    {
      id: 'walk',
      kind: 'follow',
      target: 'guide',
      effects: [{ kind: 'flag', flag: 'followed' }],
    },
  ],
}
const DECISION: Json = {
  program: program({
    signals: ['quest.talkKeeper', 'quest.followGuide'],
    fields: ['quest.thanked'],
    channels: ['quest.pay', 'quest.walk'],
  }),
  signals: {
    'quest.talkKeeper': { kind: 'talk', target: 'keeper' },
    'quest.followGuide': { kind: 'follow', target: 'guide' },
  },
  observations: {
    'quest.thanked': { source: { flag: 'thanked' }, on: 'quest.talkKeeper' },
  },
  actions: {
    'quest.talkKeeper': { 'quest.pay': [{ kind: 'flag', flag: 'paid' }] },
    'quest.followGuide': { 'quest.pay': [{ kind: 'flag', flag: 'followed' }] },
  },
}
const admits = (decision?: Json, rules: Json = RULES): boolean =>
  safeParse(QuestTableStepRulesSchema, {
    id: 'hollow',
    rules,
    ...(decision === undefined ? {} : { decision }),
  }).success

test('quest-wasm 0.118: a step rules row admits its zone decision, signals sharing a channel', (): void => {
  expect(admits()).toBe(true)
  expect(admits(DECISION)).toBe(true)
})

test('quest-wasm 0.118: the decision covers each signal step once, with a target', (): void => {
  const signals = DECISION['signals'] as Json
  expect(
    admits({
      ...DECISION,
      signals: { 'quest.talkKeeper': signals['quest.talkKeeper'] },
    }),
  ).toBe(false)
  expect(
    admits({
      ...DECISION,
      signals: {
        ...signals,
        'quest.followGuide': { kind: 'kill', target: 'guide' },
      },
    }),
  ).toBe(false)
  const steps = RULES['steps'] as Json[]
  expect(
    admits(DECISION, {
      ...RULES,
      steps: [
        ...steps,
        { id: 'any', kind: 'kill', effects: [{ kind: 'flag', flag: 'k' }] },
      ],
    }),
  ).toBe(false)
  expect(
    admits(DECISION, {
      ...RULES,
      steps: [
        ...steps,
        {
          id: 'w',
          kind: 'wait',
          seconds: 1,
          effects: [{ kind: 'flag', flag: 'w' }],
        },
      ],
    }),
  ).toBe(false)
  expect(
    admits(DECISION, {
      ...RULES,
      guards: [{ id: 'g', actor: 'wolf', message: 'no' }],
    }),
  ).toBe(false)
})

test('quest-wasm 0.118: the decision names only what its program declares', (): void => {
  expect(
    admits({
      ...DECISION,
      observations: { 'quest.other': { source: { flag: 'thanked' } } },
    }),
  ).toBe(false)
  expect(
    admits({
      ...DECISION,
      actions: {
        'quest.talkKeeper': { 'quest.extra': [{ kind: 'flag', flag: 'x' }] },
      },
    }),
  ).toBe(false)
  expect(
    admits({
      ...DECISION,
      actions: {
        'quest.elsewhere': { 'quest.pay': [{ kind: 'flag', flag: 'x' }] },
      },
    }),
  ).toBe(false)
  expect(
    admits({
      ...DECISION,
      observations: {
        'quest.thanked': { source: { flag: 'thanked' }, on: 'quest.nothing' },
      },
    }),
  ).toBe(false)
  expect(
    admits({
      ...DECISION,
      actions: { 'quest.talkKeeper': { 'quest.pay': [] } },
    }),
  ).toBe(false)
})
