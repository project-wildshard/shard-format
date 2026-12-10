/**
 * HOST-AUDIT HA7 (Wave 2): a view frame writes a shard's `script` world field as a SCRIPT-ABI v2 view command record.
 *
 * **Command records on the view lane.** A view program (`view.program` rows) runs on the page's view lane (lane 3). Its
 * frame outputs are transforms, channels, arrays and batches, and, when its rows lend them, command records: the sim
 * lanes' 64-byte record in the header's region of kind 10. Each record is binding (u32, zero-based), the command id
 * (u32), its target (u32), a request word (u32, zero) and six f64 operands. The lane's command capacity is the sum of
 * what its rows lend (`sounds.capacity` plus `worldFields.capacity`; none when both are absent). The host clears the counts before each frame; after
 * the frame the region's count must equal the header's (offset 56), sit inside the capacity, and each record must name
 * an id its rows lend from a binding the lane holds, with a zero request word and finite operands, or the whole frame is
 * refused before any of it lands (the lane's freeze). Records land in order after the frame validates; a frozen
 * binding's are skipped. Two ids ride the view lane: `view.sound` (view-sound.ts) and `view.worldField`.
 *
 * **`view.worldField` (106).** Its target is the field's place in `look.fields` (0 first; only a `script` row takes
 * writes), its operands `channel, x, z, radius, value, mode`: the cells of that channel whose centres lie within
 * `radius` metres (at most 256) of (x, z), and always the cell holding (x, z), are set to `value` (mode 0), raised to at
 * least it (1) or lowered to at most it (2), `value` held to 0 to 1, and each then relaxes back to the row's `rest` over
 * its `relax`. A record that passes the lane's checks but names a row that is not `script`, a channel the row lacks,
 * another mode or a radius out of range writes nothing. The lane's records are one pool: `sounds.capacity` plus
 * `worldFields.capacity` records a frame, of either id, and together they fit inside `budget.ioBytes`. The engine
 * page's wiring of `worldFields` to its view lane is still to come (engine 16adba2e1 has the lane and the write).
 */
import { WORLD_FIELD_COMMANDS } from './world-field-bytes.ts'

const VIEW_WORLD_FIELD: Readonly<
  Record<'op' | 'least' | 'capacity' | 'modes' | 'radius', number>
> = {
  op: WORLD_FIELD_COMMANDS['view.worldField'],
  least: 1,
  capacity: 64,
  modes: 3,
  radius: 256,
}

export { VIEW_WORLD_FIELD }
