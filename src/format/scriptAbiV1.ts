// oxlint-disable typescript/no-deprecated -- this module is the deprecated HA27 aliases, kept one release
/** @deprecated HOST-AUDIT HA27: the script ABI ids are version-neutral now (ABI v2 uses them too); import
 *  `script-abi-ids.ts` (`@wildshard/format/scriptAbiIds`) and the names without `V1`. This module and its `V1` names
 *  stay for one release so sharddev and the shards move over, then go. */
import {
  SCRIPT_COMMANDS,
  SCRIPT_EVENTS,
  SCRIPT_LAYOUT,
  SCRIPT_LISTS,
  SCRIPT_READS,
  scriptLayout,
} from './script-abi-ids.ts'

import type {
  ScriptCommand,
  ScriptCommandName,
  ScriptEvent,
  ScriptEventName,
  ScriptListName,
  ScriptReadName,
} from './script-abi-ids.ts'

/** @deprecated use `SCRIPT_EVENTS` from `script-abi-ids.ts`. */
const SCRIPT_V1_EVENTS: typeof SCRIPT_EVENTS = SCRIPT_EVENTS
/** @deprecated use `SCRIPT_READS` from `script-abi-ids.ts`. */
const SCRIPT_V1_READS: typeof SCRIPT_READS = SCRIPT_READS
/** @deprecated use `SCRIPT_LISTS` from `script-abi-ids.ts`. */
const SCRIPT_V1_LISTS: typeof SCRIPT_LISTS = SCRIPT_LISTS
/** @deprecated use `SCRIPT_COMMANDS` from `script-abi-ids.ts`. */
const SCRIPT_V1_COMMANDS: typeof SCRIPT_COMMANDS = SCRIPT_COMMANDS
/** @deprecated use `SCRIPT_LAYOUT` from `script-abi-ids.ts`. */
const SCRIPT_V1_LAYOUT: typeof SCRIPT_LAYOUT = SCRIPT_LAYOUT
/** @deprecated use `scriptLayout` from `script-abi-ids.ts`. */
const scriptV1Layout: typeof scriptLayout = scriptLayout
/** @deprecated use `ScriptEventName`. */
type ScriptV1EventName = ScriptEventName
/** @deprecated use `ScriptReadName`. */
type ScriptV1ReadName = ScriptReadName
/** @deprecated use `ScriptListName`. */
type ScriptV1ListName = ScriptListName
/** @deprecated use `ScriptCommandName`. */
type ScriptV1CommandName = ScriptCommandName
/** @deprecated use `ScriptEvent`. */
type ScriptV1Event = ScriptEvent
/** @deprecated use `ScriptCommand`. */
type ScriptV1Command = ScriptCommand

export {
  SCRIPT_V1_COMMANDS,
  SCRIPT_V1_EVENTS,
  SCRIPT_V1_LAYOUT,
  SCRIPT_V1_LISTS,
  SCRIPT_V1_READS,
  scriptV1Layout,
}
export type {
  ScriptV1Command,
  ScriptV1CommandName,
  ScriptV1Event,
  ScriptV1EventName,
  ScriptV1ListName,
  ScriptV1ReadName,
}
