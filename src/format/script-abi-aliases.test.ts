// oxlint-disable typescript/no-deprecated -- pins the HA27 deprecated aliases to their new names for one release
import { expect, test } from 'vitest'

import {
  SCRIPT_REFERENCE_KINDS,
  SCRIPT_V1_REFERENCE_KINDS,
  scriptIdentifier,
  scriptV1Identifier,
} from './decisionScripts.ts'
import {
  SCRIPT_COMMANDS,
  SCRIPT_EVENTS,
  SCRIPT_LAYOUT,
  SCRIPT_LISTS,
  SCRIPT_READS,
  scriptLayout,
} from './script-abi-ids.ts'
import {
  SCRIPT_FEATURE_SIDES,
  SCRIPT_SIDES,
  SCRIPT_V1_FEATURE_SIDES,
  SCRIPT_V1_SIDES,
  SCRIPT_V1_VIEW_COMMANDS,
  SCRIPT_VIEW_COMMANDS,
} from './script-sides.ts'
import {
  SCRIPT_V1_COMMANDS,
  SCRIPT_V1_EVENTS,
  SCRIPT_V1_LAYOUT,
  SCRIPT_V1_LISTS,
  SCRIPT_V1_READS,
  scriptV1Layout,
} from './scriptAbiV1.ts'

test('HA27: every deprecated V1 name is its version-neutral value, kept one release', (): void => {
  const pairs: readonly (readonly [unknown, unknown])[] = [
    [SCRIPT_V1_EVENTS, SCRIPT_EVENTS],
    [SCRIPT_V1_READS, SCRIPT_READS],
    [SCRIPT_V1_LISTS, SCRIPT_LISTS],
    [SCRIPT_V1_COMMANDS, SCRIPT_COMMANDS],
    [SCRIPT_V1_LAYOUT, SCRIPT_LAYOUT],
    [scriptV1Layout, scriptLayout],
    [SCRIPT_V1_REFERENCE_KINDS, SCRIPT_REFERENCE_KINDS],
    [scriptV1Identifier, scriptIdentifier],
    [SCRIPT_V1_SIDES, SCRIPT_SIDES],
    [SCRIPT_V1_FEATURE_SIDES, SCRIPT_FEATURE_SIDES],
    [SCRIPT_V1_VIEW_COMMANDS, SCRIPT_VIEW_COMMANDS],
  ]
  for (const [old, now] of pairs) {
    expect(old).toBe(now)
  }
})
