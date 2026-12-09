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
} as const

export { SENSE_EVENTS, WEATHER_EVENTS, WORLD_READS }
