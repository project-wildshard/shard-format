// HOST-AUDIT HA14 (G7), lane nine-items: Nine's fei zhua is a native tool row (no script action) that names its grapple
// document as `held`; the grapple mode runs it, not the items runtime, so it needs no `runtime.binds` items. A native
// tool row with no held document still does.
import { null as nullSchema, parse } from 'valibot'
import { expect, test } from 'vitest'

import { outputFixture } from '../test/helpers/output-fixture.ts'
import { shardfileRules } from './shardSchema.ts'

import type { ToolItemRows } from './items.ts'
import type { Shardfile } from './shardSchema.ts'

const BINDS = 'native tools require runtime.binds items'
// A native tool has no script action and no hook
const NONE = parse(nullSchema(), JSON.parse('null'))
const TOOL: ToolItemRows = {
  id: 'tool.fei-zhua',
  kind: 'tool',
  family: 'nine-dragon-stack.fei-zhua',
  ui: {
    name: 'Fei Zhua',
    icon: 'grapple',
    swapIcon: 'grapple',
    blurb: 'Lock a hook, then jump',
  },
  view: {
    recipe: 'nine-dragon-stack.fei-zhua',
    colour: '#ffffff',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
  },
  hook: NONE,
  action: NONE,
  fuelSeconds: 1,
  intensity: 0,
}

/** The fixture with the fei zhua's row beside its own, naming `held` when given. */
function withTool(held?: string): Shardfile {
  const shard = outputFixture()
  const row: ToolItemRows = held === undefined ? TOOL : { ...TOOL, held }
  return {
    ...shard,
    items: { ...shard.items, rows: [...shard.items.rows, row] },
  }
}

test('a native tool row with no held document needs runtime.binds items', (): void => {
  expect(shardfileRules(withTool())).toContain(BINDS)
})

test('a native tool row that names its held grapple document does not', (): void => {
  expect(
    shardfileRules(withTool('items/held/grapple/fei-zhua.json')),
  ).not.toContain(BINDS)
})
