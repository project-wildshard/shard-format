/**
 * HOST-AUDIT ids in the script ABI's tables (`script-abi-ids.ts`), additive: a guest that never names them is unchanged.
 *
 * - HA20 (G14), events [actor, player seat]: a foe `senses.noticed` the player (alert, the wind-up before it hunts),
 *   `senses.seen` them (it hunts) and `senses.lost` them (it gave up after its `lose` time). A quest-bound row hears
 *   them as any decision row does; what being seen costs is the zone's rows or WASM.
 * - HA18 (G10), reads: a fight or a quest reads the world it stands in: `worldLight` [actor] the light at that actor (0
 *   to 1), `waterLevel` [] the world water's level in metres (a tide), `weatherShare` [weather] how much of that
 *   declared weather holds now (0 to 1) and `night` [] 1 while the day clock calls it night.
 * - HA9 (G3), events: a climate's `weather:state` [weather row, state, cell or 0] when a row's state (or a cell's
 *   state) changes, and `weather:strike` [weather row, strike, x, z] where a climate strike falls. Every handle is in
 *   the `weather` catalogue (`decisionBindings.ts`: the rows, then their states, cells and strikes), so a row's
 *   `weather` aliases name them and `weatherShare` reads a state.
 * - HA15 (G8), a camp's group from a shard row (one zone's rules over its herds, in its WASM): the read
 *   `weatherChannel` [channel] a weather channel's value now (0 to 1; the index into `WEATHER_CHANNELS`: overcast,
 *   rain, wet, wind, fog), the command `camp.goal` [camp, x, z, r] gives every body of the camp a wander goal (its brain
 *   walks within r of x, z the next times it wanders; r 0 lets go) and `camp.centre` [camp, x, z] stands its group's
 *   centre there (where a straggler walks back to and a fallen body returns). A camp is named in the row's `spawns`
 *   aliases (its id is its bodies' spawn group); neither command moves a body or holds its brain.
 */
const SENSE_EVENTS = {
  'senses.noticed': 21,
  'senses.seen': 22,
  'senses.lost': 23,
} as const
const WEATHER_EVENTS = {
  'weather:state': 24,
  'weather:strike': 25,
} as const
const WORLD_READS = {
  worldLight: 27,
  waterLevel: 28,
  weatherShare: 29,
  night: 30,
  weatherChannel: 31,
} as const
const CAMP_COMMANDS = {
  'camp.goal': 29,
  'camp.centre': 30,
} as const
/** ONE-FORMAT CC32: `lockable` [target own actor, 0|1]; `heal` [own actor, hp]; `pull` [player, metres, own actor];
 *  `root` [player, seconds]. CC28: `actorChannel` [own actor, channel index 0..3 in the body's `channels`, value
 *  0..1]. Then HA15's camp commands (`CAMP_COMMANDS`, the same ids). Additive: a guest that never names them is unchanged. */
const CREATURE_COMMANDS = {
  lockable: 23,
  heal: 24,
  pull: 25,
  root: 26,
  ability: 27,
  actorChannel: 28,
  'camp.goal': 29,
  'camp.centre': 30,
} as const

export {
  CAMP_COMMANDS,
  CREATURE_COMMANDS,
  SENSE_EVENTS,
  WEATHER_EVENTS,
  WORLD_READS,
}
