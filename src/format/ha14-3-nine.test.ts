// HOST-AUDIT HA14 (G7), lane ha14-3: Nine's arms on `combat/items` `arms`. Its wood jian has no held document, so its
// slot carries the held slot grammar's starter form; the fei zhua is a tool row whose grapple document is the old
// `weapons/jian-row.json`.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { ExplorerCatalogueSchema } from './explorerCatalogue.ts'
import { ItemArmsSchema, itemArmsRules } from './item-arms.ts'
import { registeredJsonSchema } from './json-schema.ts'
import { registeredJsonContract } from './registeredJson.ts'

import type { ArmsItem, ItemArms } from './item-arms.ts'

const FRAMING = 'items/held/grapple/fei-zhua.json'
const ROWS: ArmsItem[] = [
  { id: 'weapon.jian', kind: 'weapon', profile: { family: 'melee' } },
  { id: 'tool.fei-zhua', kind: 'tool', held: FRAMING },
  {
    id: 'weapon.sabre',
    kind: 'weapon',
    held: 'items/held/blade/sabre.json',
    profile: { family: 'melee' },
  },
]
const NINE: ItemArms = {
  id: 'nine.arms',
  slots: [
    {
      id: 'jian',
      item: 'weapon.jian',
      starter: { blade: 'wood', viewmodel: 'declared', framing: FRAMING },
    },
    { id: 'fei-zhua', item: 'tool.fei-zhua' },
  ],
  primary: 'jian',
  extras: [],
  unlock: [],
  mount: [],
  refills: [],
  upgrades: [],
}

/** Whether the arms admit a jian slot with this starter form. */
const starter = (value: unknown): boolean =>
  safeParse(ItemArmsSchema, {
    ...NINE,
    slots: [{ id: 'jian', item: 'weapon.jian', starter: value }],
  }).success

test('a starter slot holds a weapon row with no held document', (): void => {
  expect(safeParse(ItemArmsSchema, NINE).success).toBe(true)
  expect(itemArmsRules(NINE, ROWS)).toEqual([])
})

test('a starter form is the slot grammar’s: a wood or iron blade, a viewmodel, a json framing', (): void => {
  expect(starter({ blade: 'wood', viewmodel: 'wood' })).toBe(true)
  expect(starter({ blade: 'bronze', viewmodel: 'wood' })).toBe(false)
  expect(starter({ blade: 'iron', viewmodel: 'drawn' })).toBe(false)
  expect(
    starter({ blade: 'iron', viewmodel: 'iron', framing: 'framing.glb' }),
  ).toBe(false)
})

test('a starter slot names a weapon row without a held document, and is never mounted', (): void => {
  const on = (item: string): ItemArms => ({
    ...NINE,
    slots: [
      {
        id: 'jian',
        item,
        starter: { blade: 'wood', viewmodel: 'declared', framing: FRAMING },
      },
      { id: 'fei-zhua', item: 'tool.fei-zhua' },
    ],
  })
  const starterError =
    'an arms starter slot names a weapon row with no held document'
  expect(itemArmsRules(on('weapon.sabre'), ROWS)).toContain(starterError)
  expect(itemArmsRules(on('weapon.none'), ROWS)).toContain(starterError)
  expect(itemArmsRules(on('tool.fei-zhua'), ROWS)).toContain(starterError)
  expect(itemArmsRules({ ...NINE, mount: ['jian'] }, ROWS)).toContain(
    'an arms mount slot holds a bow, polearm or blade',
  )
  // Without its starter form the jian is a slot with no held document
  expect(
    itemArmsRules(
      {
        ...NINE,
        slots: [
          { id: 'jian', item: 'weapon.jian' },
          { id: 'fei-zhua', item: 'tool.fei-zhua' },
        ],
      },
      ROWS,
    ),
  ).toContain('an arms slot names an item row with a held document')
})

const BOOK = {
  kind: 'graph',
  slug: 'nine-dragon-stack',
  file: FRAMING,
  cards: [
    {
      id: 'nine-dragon-stack/fp-arms',
      name: 'Arms',
      file: 'src/data/heldCards.json',
      size: [0.9, 0.6, 0.9],
      pipeline: ['blender', 'code'],
      clips: ['idle'],
      settleFrames: 45,
      copies: 1,
    },
  ],
}
/** Whether the catalogue admits one held row with these fields. */
const heldRow = (fields: Readonly<Record<string, unknown>>): boolean =>
  safeParse(ExplorerCatalogueSchema, {
    version: 1,
    entries: [{ kind: 'held', item: 'weapon.jian', ...fields }],
  }).success

test('a held catalogue row carries its card book in place of a cards file', (): void => {
  expect(heldRow({ book: BOOK })).toBe(true)
  expect(heldRow({ cards: 'models/held-cards.json' })).toBe(true)
  expect(heldRow({ book: { ...BOOK, kind: 'toon' } })).toBe(false)
})

test('every held class contract publishes its own defining schema', (): void => {
  for (const name of [
    'items/held/launcher/crossbow.json',
    'items/held/firearm/lever.json',
    'items/held/grapple/fei-zhua.json',
    'weapons/jian-row.json',
  ]) {
    expect(registeredJsonSchema(name)?.['$comment'], name).toBe(
      registeredJsonContract(name)?.source,
    )
  }
})
