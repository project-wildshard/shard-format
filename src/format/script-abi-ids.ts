import {
  CAMP_COMMANDS,
  SENSE_EVENTS,
  WEATHER_EVENTS,
  WORLD_READS,
} from './script-abi-world.ts'

/** ONE-FORMAT CC32: `lockable` [target own actor, 0|1]; `heal` [own actor, hp]; `pull` [player, metres, own actor];
 *  `root` [player, seconds]. Additive: a guest that never names them is unchanged. */
const CREATURE_COMMANDS = {
  lockable: 23,
  heal: 24,
  pull: 25,
  root: 26,
  ability: 27,
  actorChannel: 28,
} as const
/** ONE-FORMAT CC28: `actorChannel` [own actor, channel index 0..3 in the body's `channels`, value 0..1]. */
/** ONE-FORMAT CC59: a brain hook hears `part.broken` [actor, volume index]; `ability` [own actor, strike] replaces its
 *  brain's next pick. A hit event's last slot is the mask of the row's `tags` the hit carried (bit i: i-th alias). */
const CREATURE_EVENTS = { 'part.broken': 19 } as const
/** WASM-HOST H25 (Jake's W27): `wake` [0, seconds slept] reaches a subscribed sim binding once when its slept cell next
 *  seats a player. Timers keep counting sim ticks; the script decides its own catch-up. */
const WAKE_EVENTS = { wake: 20 } as const
/** ABI-v1 numeric transport. These ids are shared by admission, generated bindings and the decision host. */
export const SCRIPT_EVENTS: Readonly<
  {
    start: 1
    tick: 2
    timer: 3
    'zone.enter': 4
    'zone.leave': 5
    interact: 6
    hit: 7
    threshold: 8
    death: 9
    'move.done': 10
    'strike.done': 11
    flag: 12
    signal: 13
    'strike.target': 14
    'player.join': 15
    'player.leave': 16
    spawned: 17
    stop: 18
    field: 30
    cue: 31
    channel: 32
  } & typeof CREATURE_EVENTS &
    typeof WAKE_EVENTS &
    typeof SENSE_EVENTS &
    typeof WEATHER_EVENTS
> = Object.freeze({
  start: 1,
  tick: 2,
  timer: 3,
  'zone.enter': 4,
  'zone.leave': 5,
  interact: 6,
  hit: 7,
  threshold: 8,
  death: 9,
  'move.done': 10,
  'strike.done': 11,
  flag: 12,
  signal: 13,
  'strike.target': 14,
  'player.join': 15,
  'player.leave': 16,
  spawned: 17,
  stop: 18,
  ...CREATURE_EVENTS,
  ...WAKE_EVENTS,
  ...SENSE_EVENTS,
  ...WEATHER_EVENTS,
  field: 30,
  cue: 31,
  channel: 32,
})
/** Scalar reads; timer and random are answered by the host's own binding state. HA18's world reads: `script-abi-world`. */
export const SCRIPT_READS: Readonly<
  {
    x: 1
    y: 2
    z: 3
    yaw: 4
    hpShare: 5
    alive: 6
    field: 7
    distance: 8
    nearestPlayer: 9
    flag: 10
    timerLeft: 11
    random: 12
    actorInZone: 13
    playersInZone: 14
    moving: 15
    strikeState: 16
    playerFlag: 17
    spawnGroupAlive: 18
    bearing: 19
    bodyX: 20
    bodyY: 21
    bodyZ: 22
    bodyAlive: 23
    bodyYaw: 24
    bodyVisible: 25
    playerIntent: 26
  } & typeof WORLD_READS
> = Object.freeze({
  x: 1,
  y: 2,
  z: 3,
  yaw: 4,
  hpShare: 5,
  alive: 6,
  field: 7,
  distance: 8,
  nearestPlayer: 9,
  flag: 10,
  timerLeft: 11,
  random: 12,
  actorInZone: 13,
  playersInZone: 14,
  moving: 15,
  strikeState: 16,
  playerFlag: 17,
  spawnGroupAlive: 18,
  bearing: 19,
  bodyX: 20,
  bodyY: 21,
  bodyZ: 22,
  bodyAlive: 23,
  bodyYaw: 24,
  bodyVisible: 25,
  playerIntent: 26,
  ...WORLD_READS,
})
/** Bounded list queries. Ground/navigation keep the existing physics query semantics. */
export const SCRIPT_LISTS: Readonly<{
  actorsInZone: 1
  playersWithin: 2
  groundHeight: 3
  nearestWalkable: 4
  path: 5
  radial: 6
  declaredFloor: 7
}> = Object.freeze({
  actorsInZone: 1,
  playersWithin: 2,
  groundHeight: 3,
  nearestWalkable: 4,
  path: 5,
  radial: 6,
  declaredFloor: 7,
})
/** Command ids; view commands occupy a disjoint range and may not run in a simulation binding. */
export const SCRIPT_COMMANDS: Readonly<
  {
    move: 1
    strike: 2
    stop: 3
    field: 4
    spawn: 5
    despawn: 6
    flag: 7
    timer: 8
    signal: 9
    grant: 10
    reward: 11
    cue: 12
    channel: 13
    impulse: 14
    encounter: 15
    weather: 16
    'body.spawn': 17
    'body.teleport': 18
    'collider.enabled': 19
    'body.place': 20
    'body.visible': 21
    'body.retire': 22
    'view.channel': 100
    'view.clip': 101
    'view.vfx': 102
    'view.sound': 103
    'view.visible': 104
    'view.field': 105
  } & typeof CREATURE_COMMANDS &
    typeof CAMP_COMMANDS
> = Object.freeze({
  move: 1,
  strike: 2,
  stop: 3,
  field: 4,
  spawn: 5,
  despawn: 6,
  flag: 7,
  timer: 8,
  signal: 9,
  grant: 10,
  reward: 11,
  cue: 12,
  channel: 13,
  impulse: 14,
  encounter: 15,
  weather: 16,
  'body.spawn': 17,
  'body.teleport': 18,
  'collider.enabled': 19,
  'body.place': 20,
  'body.visible': 21,
  'body.retire': 22,
  ...CREATURE_COMMANDS,
  ...CAMP_COMMANDS,
  'view.channel': 100,
  'view.clip': 101,
  'view.vfx': 102,
  'view.sound': 103,
  'view.visible': 104,
  'view.field': 105,
})
export type ScriptEventName = keyof typeof SCRIPT_EVENTS
export type ScriptReadName = keyof typeof SCRIPT_READS
export type ScriptListName = keyof typeof SCRIPT_LISTS
export type ScriptCommandName = keyof typeof SCRIPT_COMMANDS
/** f64 slot counts and fixed-step scheduling, not byte addresses. */
export const SCRIPT_LAYOUT: Readonly<{
  major: 1
  slotBytes: 8
  header: 8
  state: 16
  params: 32
  events: 16
  eventWidth: 6
  commands: 32
  commandWidth: 5
  fixedHz: 60
  decisionDivisor: 6
  maximumPages: 4
}> = Object.freeze({
  major: 1,
  slotBytes: 8,
  header: 8,
  state: 16,
  params: 32,
  events: 16,
  eventWidth: 6,
  commands: 32,
  commandWidth: 5,
  fixedHz: 60,
  decisionDivisor: 6,
  maximumPages: 4,
})
/** Numeric inbox/outbox records, little-endian f64 throughout. */
export type ScriptEvent = readonly [
  kind: number,
  subject: number,
  a: number,
  b: number,
  c: number,
  d: number,
]
export type ScriptCommand = readonly [
  op: number,
  target: number,
  a: number,
  b: number,
  c: number,
]
/** Compute the row-sized IO layout without guessing a generated module's memory address. */
export function scriptLayout(
  states: number,
  params: number,
): {
  state: number
  params: number
  inbox: number
  outbox: number
  bytes: number
} {
  if (
    !Number.isInteger(states) ||
    states < 0 ||
    states > SCRIPT_LAYOUT.state ||
    !Number.isInteger(params) ||
    params < 0 ||
    params > SCRIPT_LAYOUT.params
  )
    throw new Error('Invalid decision IO dimensions')
  const state = SCRIPT_LAYOUT.header
  const parameters = state + states
  const inbox = parameters + params
  const outbox = inbox + SCRIPT_LAYOUT.events * SCRIPT_LAYOUT.eventWidth
  return {
    state,
    params: parameters,
    inbox,
    outbox,
    bytes:
      (outbox + SCRIPT_LAYOUT.commands * SCRIPT_LAYOUT.commandWidth) *
      SCRIPT_LAYOUT.slotBytes,
  }
}
