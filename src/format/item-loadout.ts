/**
 * The `combat/items` `loadout` members that are other documents' rows: `level`, the page-start loadout the level
 * manifest carried (ONE-FORMAT OF9b3), and `ranged` (HOST-AUDIT HA14, lane ha14-2), the ranged loadout's slot owners,
 * pouch and saved state, which the one-zone `held/loadout` section held.
 */
import { exactOptional } from 'valibot'

import { LevelLoadoutSchema } from './level-start-rows.ts'
import { LoadoutSchema } from './loadout.ts'

import type { ExactOptionalSchema } from 'valibot'

/** The loadout's borrowed members, each optional. */
const ITEM_LOADOUT_MEMBERS: {
  readonly level: ExactOptionalSchema<typeof LevelLoadoutSchema, undefined>
  readonly ranged: ExactOptionalSchema<typeof LoadoutSchema, undefined>
} = {
  level: exactOptional(LevelLoadoutSchema),
  ranged: exactOptional(LoadoutSchema),
}

export { ITEM_LOADOUT_MEMBERS }
export type { LevelLoadout } from './level-start-rows.ts'
export type { LoadoutRows } from './loadout.ts'
