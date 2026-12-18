/** HOST-AUDIT HA6 (G2): a keyed sky (`look/keyed-sky`'s section) read as one `world/days` row, its leftovers filled:
 *  what the chain's `ha6-day-sky` and `ha6-sky-leftovers` steps wrote before 0.122.0 emptied the chain. A shard that
 *  still bakes its sky keyed (a generator) reads its day row here. */
import { dayRows, lookDayRow } from './keyed-sky-day.ts'
import { leftoversRow } from './keyed-sky-leftovers.ts'

import type { MigratingShard } from './format-migrations.ts'

const FIRST = 0

/** The keyed sky's `world/days` rows: one row, or none when the format would refuse the one it reads. */
function keyedSkyDayRows(keyedSky: unknown): unknown[] {
  const shard: MigratingShard = {
    index: { sections: [] },
    mounts: new Map(),
    sections: new Map<string, unknown>([
      ['look/keyed-sky', structuredClone(keyedSky)],
      ['world/days', { rows: { days: [] } }],
    ]),
  }
  const row = lookDayRow(shard)
  const days = dayRows(shard)
  if (row === undefined || days === undefined) {
    return []
  }
  days.push(row)
  days[FIRST] = leftoversRow(shard) ?? row
  return days
}

export { keyedSkyDayRows }
