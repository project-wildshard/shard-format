// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-params, unicorn/max-nested-calls -- valibot's camp rows have mutable nested types and nothing here writes them; the whole-file rule reads four parts of the file
/**
 * HOST-AUDIT HA15 (G8): a decision row bound to an `actors/creatures` camp (`binding: {camp: id}`). The row runs once
 * per standing body of the camp, each run's self that body, so an elite's or a pack's program follows its camp's
 * bodies wherever the camp stands them, rather than a hand-listed spawn group. Like a spawn group, its state is
 * actor-scoped (one copy per body), and each body counts as one logical binding against the host's 64.
 */
import { campBodyRows, campMost } from './camp-parts.ts'

import type { CampParts } from './camp-parts.ts'

const MOST_BINDINGS = 64
const NONE = 0
const ONE = 1
/** A return script row on the v2 ABI, which binds no decision row. */
const RETURN_V2 = 2

/** A camp-bound row's errors: its state is the body's own. */
function campBindingRules(
  row: Readonly<{
    binding: Readonly<object>
    state: readonly Readonly<{ scope: string }>[]
  }>,
): string[] {
  return 'camp' in row.binding &&
    row.state.some(
      (slot: Readonly<{ scope: string }>): boolean => slot.scope !== 'actor',
    )
    ? ['a camp binding keeps actor-scoped state']
    : []
}

/** A camp binding resolves among the declared camps; with none in hand it resolves nowhere. */
function campReferenceErrors(
  binding: Readonly<object>,
  camps: ReadonlySet<string> | undefined,
): string[] {
  return 'camp' in binding &&
    (typeof binding.camp !== 'string' || camps?.has(binding.camp) !== true)
    ? ['script binding resolves in its platform section']
    : []
}

/** The camp a raw `sim/scripts` row binds, if any. */
function campOf(row: unknown): string | undefined {
  if (typeof row !== 'object' || row === null || !('binding' in row)) {
    return undefined
  }
  const { binding } = row
  return typeof binding === 'object' &&
    binding !== null &&
    'camp' in binding &&
    typeof binding.camp === 'string'
    ? binding.camp
    : undefined
}

/** How many logical bindings a raw row takes: a camp's most bodies, a spawn group's actors, else one. */
function logicalBindings(
  row: unknown,
  camps: ReadonlyMap<string, number>,
): number {
  const camp = campOf(row)
  if (camp !== undefined) {
    return camps.get(camp) ?? ONE
  }
  if (
    typeof row === 'object' &&
    row !== null &&
    'binding' in row &&
    typeof row.binding === 'object' &&
    row.binding !== null &&
    'spawnGroup' in row.binding &&
    'actors' in row &&
    typeof row.actors === 'object' &&
    row.actors !== null
  ) {
    return Object.keys(row.actors).length
  }
  return ONE
}

/** Every raw decision row a file holds: `sim/scripts`, the spawn scripts' rows and the v1 return scripts. */
function decisionRowsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): unknown[] {
  const list = (name: string): unknown[] => {
    const value = sections?.get(name)
    return Array.isArray(value) ? value : []
  }
  return [
    ...list('sim/scripts'),
    ...list('actors/spawn-scripts').map((row: unknown): unknown =>
      typeof row === 'object' && row !== null && 'script' in row
        ? row.script
        : undefined,
    ),
    ...list('actors/return-scripts').filter(
      (row: unknown): boolean =>
        !(
          typeof row === 'object' &&
          row !== null &&
          'abi' in row &&
          row.abi === RETURN_V2
        ),
    ),
  ]
}

/** The body ids a raw `spawnGroup` row's actors name. */
function groupActorIds(row: unknown): string[] {
  if (
    typeof row !== 'object' ||
    row === null ||
    !('binding' in row) ||
    typeof row.binding !== 'object' ||
    row.binding === null ||
    !('spawnGroup' in row.binding) ||
    !('actors' in row) ||
    typeof row.actors !== 'object' ||
    row.actors === null
  ) {
    return []
  }
  return Object.values(row.actors).filter(
    (value: unknown): value is string => typeof value === 'string',
  )
}

/** Camp-bound rows name declared camps, one row a camp, the camp keeps no brain of its own, and no other owner
 *  (an encounter or a spawn group's row, `claimed`) names one of its fixed bodies (Codex HA15 r2). */
function ownershipErrors(
  bound: readonly string[],
  camps: readonly CampParts[],
  claimed: ReadonlySet<string>,
): string[] {
  const declared = new Map(
    camps.map((camp: CampParts): [string, CampParts] => [camp.id, camp]),
  )
  const fixed = campBodyRows(
    camps.filter((camp: CampParts): boolean => bound.includes(camp.id)),
  )
  return [
    ...(bound.some((camp: string): boolean => !declared.has(camp))
      ? ['a decision row bound to a camp names a declared camp']
      : []),
    ...(new Set(bound).size === bound.length
      ? []
      : ['one decision row binds a camp']),
    ...(bound.some(
      (camp: string): boolean => typeof declared.get(camp)?.brain === 'string',
    )
      ? ['a camp bound by a decision row has no brain of its own']
      : []),
    ...(fixed.some((body: Readonly<{ id: string }>): boolean =>
      claimed.has(body.id),
    )
      ? ['a camp-bound body has no other controller']
      : []),
  ]
}

/** HA15 over a whole file: camp-bound rows own their camps' bodies alone, and the logical bindings, a camp's most
 *  standing bodies each (under the slots the camps before it leave), stay within the host's 64 (Codex r1, r2).
 *  `encounters` are the encounter entity ids, which an encounter controls. */
function campBindingErrors(
  camps: readonly CampParts[],
  sections: ReadonlyMap<string, unknown> | undefined,
  slots: number | undefined,
  encounters: ReadonlySet<string> = new Set(),
): string[] {
  const rows = decisionRowsOf(sections)
  const bound = rows
    .map((row: unknown): string | undefined => campOf(row))
    .filter((camp: string | undefined): camp is string => camp !== undefined)
  if (bound.length === NONE) {
    return []
  }
  const claimed = new Set([
    ...encounters,
    // Codex HA15 r3: a spawn script's actors are its own slots, not world bodies; only sim/scripts claim those
    ...decisionRowsOf(
      sections === undefined
        ? undefined
        : new Map([['sim/scripts', sections.get('sim/scripts')]]),
    ).flatMap((row: unknown): string[] => groupActorIds(row)),
  ])
  const errors = ownershipErrors(bound, camps, claimed)
  const most = campMost(camps, slots)
  if (
    rows.reduce(
      (sum: number, row: unknown): number => sum + logicalBindings(row, most),
      NONE,
    ) > MOST_BINDINGS
  ) {
    errors.push('at most 64 logical decision bindings, a camp’s bodies each')
  }
  return errors
}

export {
  campBindingErrors,
  campBindingRules,
  campReferenceErrors,
  decisionRowsOf,
}
