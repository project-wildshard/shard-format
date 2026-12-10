/**
 * HOST-AUDIT HA16: a view frame plays a declared sound as a SCRIPT-ABI v2 view command record (kind 10, lane 3): binding
 * 0 (zero-based), the id `op` (the shared command table's `view.sound`, whose v1 record no host reads since WASM-HOST
 * H13), its target the zero-based index of the cue in the program rows' `sounds.cues`, its request word zero and its
 * operands `x, y, z, gain, at, 0`. At 1 the cue sounds once at the world point (x, y, z), at 0 unplaced (x, y and z
 * then zero); the gain is 0 to `gainMax` (1 is the cue as authored). Any other record refuses the whole frame before
 * any of it lands. The rows name at most `cues` cues and a `capacity` (`least` to `capacity`), which joins
 * `worldFields.capacity` (view-world-field.ts) in one pool of records a frame that either id may spend. A cue id resolves as every cue row's does, through the shard's audio cues; one the client cannot
 * play is silent.
 */
import { SCRIPT_COMMANDS } from './script-abi-ids.ts'

const VIEW_SOUND: Readonly<
  Record<'op' | 'gainMax' | 'cues' | 'least' | 'capacity', number>
> = {
  op: SCRIPT_COMMANDS['view.sound'],
  gainMax: 4,
  cues: 32,
  least: 1,
  capacity: 16,
}

export { VIEW_SOUND }
