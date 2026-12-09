/**
 * HOST-AUDIT HA15 (G8): a decision row bound to an `actors/creatures` camp (`binding: {camp: id}`). The row runs once
 * per standing body of the camp, each run's self that body, so an elite's or a pack's program follows its camp's
 * bodies wherever the camp stands them, rather than a hand-listed spawn group. Like a spawn group, its state is
 * actor-scoped (one copy per body), and each body counts as one logical binding against the host's 64.
 */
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

/** What the whole-file camp binding rules read of a camp. */
type BoundCamp = Readonly<{
  id: string
  brain: string | null
  count: Readonly<{ max: number }>
}>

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

/** Camp-bound rows name declared camps, one row a camp, and the camp keeps no brain of its own. */
function ownershipErrors(
  bound: readonly string[],
  declared: ReadonlyMap<string, BoundCamp>,
): string[] {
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
  ]
}

/** HA15 over a whole file: a camp-bound row names a declared camp that has no brain of its own, one row binds a
 *  camp, and the logical bindings, a camp's most standing bodies each (under the population's slots), stay within
 *  the host's 64 (Codex r1). */
function campBindingErrors(
  camps: readonly BoundCamp[],
  sections: ReadonlyMap<string, unknown> | undefined,
  slots?: number,
): string[] {
  const rows = decisionRowsOf(sections)
  const bound = rows
    .map((row: unknown): string | undefined => campOf(row))
    .filter((camp: string | undefined): camp is string => camp !== undefined)
  if (bound.length === NONE) {
    return []
  }
  const declared = new Map(
    camps.map((camp: BoundCamp): [string, BoundCamp] => [camp.id, camp]),
  )
  const most = new Map(
    camps.map((camp: BoundCamp): [string, number] => [
      camp.id,
      Math.min(camp.count.max, slots ?? camp.count.max),
    ]),
  )
  const errors = ownershipErrors(bound, declared)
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
export type { BoundCamp }
