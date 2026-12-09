/**
 * HOST-AUDIT HA19: a decision row bound to a `quests/quests` happening (`binding: {happening: id}`), active while it
 * runs. Codex HA19 r2: the id takes the quest table's own grammar, so any declared happening can be bound, and the
 * binding has no self (0), so its state is the binding's own.
 */
import { maxLength, minLength, pipe, string } from 'valibot'

import type { GenericSchema } from 'valibot'

const ONE = 1
const MAX_ID = 128

/** A happening id, in the quest table's grammar. */
const happeningId: GenericSchema<string> = pipe(
  string(),
  minLength(ONE),
  maxLength(MAX_ID),
)

/** A happening-bound row's errors: actor- or player-scoped state needs a self it does not have. */
function happeningBindingRules(
  row: Readonly<{
    binding: Readonly<object>
    state: readonly Readonly<{ scope: string }>[]
  }>,
): string[] {
  return 'happening' in row.binding &&
    row.state.some(
      (slot: Readonly<{ scope: string }>): boolean => slot.scope !== 'binding',
    )
    ? ['a happening binding keeps binding-scoped state']
    : []
}

/** A happening binding resolves among the declared happenings; with none in hand it resolves nowhere. */
function happeningReferenceErrors(
  binding: Readonly<object>,
  happenings: ReadonlySet<string> | undefined,
): string[] {
  return 'happening' in binding &&
    (typeof binding.happening !== 'string' ||
      happenings?.has(binding.happening) !== true)
    ? ['script binding resolves in its platform section']
    : []
}

export { happeningBindingRules, happeningId, happeningReferenceErrors }
