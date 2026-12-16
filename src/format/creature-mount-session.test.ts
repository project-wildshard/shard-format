// oxlint-disable typescript/prefer-readonly-parameter-types -- a test: fixtures and copies
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { CreatureMountSchema, creatureMountRules } from './creature-mount.ts'
import { MountedSpecimenSchema } from './mountedSpecimenRows.ts'
import { ClientRidingSessionSchema } from './riding.ts'

import type { BaseIssue, GenericSchema } from 'valibot'

const GAITS = { walk: 1.6, trot: 4, canter: 7, gallop: 11 }
const THROWN = { damage: 5, label: 'Thrown from the saddle' }

/** Each issue's dotted path. */
function paths(schema: GenericSchema, input: unknown): string[] {
  const issues: readonly BaseIssue<unknown>[] =
    safeParse(schema, input).issues ?? []
  return issues.map((issue: BaseIssue<unknown>): string =>
    (issue.path ?? [])
      .map((item: { readonly key: unknown }): string => String(item.key))
      .join('.'),
  )
}

test('HA17: a mount row carries its page session', (): void => {
  const issues = paths(CreatureMountSchema, {
    gaits: GAITS,
    thrown: THROWN,
    session: {},
  })
  expect(issues.length).toBeGreaterThan(0)
  expect(
    issues.every((path: string): boolean => path.startsWith('session.')),
  ).toBe(true)
  for (const key of ['preset', 'programs', 'rest', 'taming', 'naming']) {
    expect(issues).toContain(`session.${key}`)
  }
  expect(issues).not.toContain('session.owner')
  expect(issues).not.toContain('session.figure')
})

test("HA17: the session's speeds, thrown hit and roads are the mount's own", (): void => {
  for (const key of ['profile', 'roads']) {
    expect(
      paths(CreatureMountSchema, {
        gaits: GAITS,
        thrown: THROWN,
        session: { [key]: [] },
      }),
    ).toContain(`session.${key}`)
  }
  const file = paths(ClientRidingSessionSchema, {})
  expect(file).toContain('preset')
  expect(file).not.toContain('profile')
  expect(file).not.toContain('roads')
})

test('HA17: one session a shard, on a thrown mount, publishing under its owner', (): void => {
  const body = { volumes: [{ part: 'seat' }] }
  const rules = (rows: Record<string, unknown>[]): string[] =>
    creatureMountRules(
      rows.map(
        (
          mount: Record<string, unknown>,
          at: number,
        ): Record<string, unknown> & { id: string } => ({
          id: `horse-${String(at)}`,
          body,
          mount: { gaits: GAITS, ...mount },
        }),
      ),
    )
  expect(
    rules([{ thrown: THROWN, session: { owner: 'zone.riding' } }]),
  ).toEqual([])
  expect(
    rules([
      { thrown: THROWN, session: {} },
      { thrown: THROWN, session: {} },
    ]),
  ).toEqual(['One mount session a shard: horse-0, horse-1'])
  expect(rules([{ session: {} }])).toEqual([
    'Mount session on horse-0 needs a thrown hit',
  ])
  expect(
    rules([{ session: { owner: 'zone.riding', thrown: THROWN } }]),
  ).toEqual([])
  expect(rules([{ thrown: THROWN, session: { thrown: THROWN } }])).toEqual([
    "Mount session on horse-0 repeats the mount's thrown hit",
  ])
  expect(
    rules([{ thrown: THROWN, session: { taming: { publish: 'riding' } } }]),
  ).toEqual(['Mount session on horse-0 publishes its taming with no owner'])
  expect(
    rules([
      {
        thrown: THROWN,
        session: { owner: 'zone.riding', taming: { object: 'ride' } },
      },
    ]),
  ).toEqual([
    'Mount session on horse-0 names a taming object it does not publish',
  ])
})

test("HA17: a mounted specimen without a seat file reads its species' session figure", (): void => {
  expect(paths(MountedSpecimenSchema, { slug: 'zone' })).not.toContain('json')
})
