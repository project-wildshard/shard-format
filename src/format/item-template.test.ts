/* oxlint-disable unicorn/consistent-function-scoping, max-statements, max-lines, max-lines-per-function, import/max-dependencies, unicorn/no-useless-undefined, unicorn/no-null, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/no-unsafe-member-access, typescript/no-explicit-any, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-argument -- HA14 fixtures: made-up item rows edited as plain JSON and compared whole; the legacy readers take undefined, and a null row is what a broken file holds */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { outputFixture } from '../test/helpers/output-fixture.ts'
import {
  CatalogueEconomyRegistrationSchema,
  catalogueEconomyRules,
} from './catalogueEconomy.ts'
import { deprecationsUsed } from './deprecations.ts'
import { fitsSourceBytes } from './format-migration-fit.ts'
import { itemTemplates } from './format-migration-items.ts'
import {
  heldClassOf,
  heldFileRules,
  itemShardRules,
  legacyAmmoKind,
  misfiledMagazine,
  legacyTouchVerbs,
  strikeEffectRules,
} from './item-template.ts'
import {
  CatalogueIconSchema,
  ItemEquipmentSchema,
  ItemsSchema,
} from './items.ts'
import { registeredJsonContract } from './registeredJson.ts'
import { parseRows } from './rows.ts'
import { IconRefSchema } from './ui-icons.ts'

import type { MigratingShard } from './format-migrations.ts'

// HOST-AUDIT HA14 (G7): item templates, the strike parts every strike takes and the reserved combat rules.
const STEP = new URL(
  '../../corpus/format-steps/ha14-item-templates.json',
  import.meta.url,
)
interface Fixture {
  before: { index: Record<string, unknown>; sections: Record<string, unknown> }
  after: { sections: Record<string, unknown> }
}
const fixture = JSON.parse(readFileSync(STEP, 'utf8')) as Fixture
type Json = any

/** The step's legacy items, before the template. */
function legacyItems(): Json {
  return structuredClone(
    (fixture.before.sections['combat/items'] as Json)['items'],
  )
}
/** The items the step wrote, with the template's parts. */
function templateItems(): Json {
  return structuredClone(
    (fixture.after.sections['combat/items'] as Json)['items'],
  )
}
function admitted(items: unknown): boolean {
  return safeParse(ItemsSchema, items).success
}
function migrating(
  sections: Record<string, unknown>,
  index: Record<string, unknown> = {},
): MigratingShard {
  return {
    index: structuredClone(index),
    sections: new Map(Object.entries(structuredClone(sections))),
    mounts: new Map(),
  }
}

test('the legacy and the template items both admit', (): void => {
  expect(admitted(legacyItems())).toBe(true)
  expect(admitted(templateItems())).toBe(true)
})

test('an item row names a declared slot, a held document and an upgrade track', (): void => {
  const items = templateItems()
  items.rows[2].held = 'items/held/bow/longbow.json'
  items.rows[2].upgrades = [
    {
      tier: 1,
      label: 'upgrade.longbow.1',
      modifiers: [{ attr: 'draw.speed', op: 'mul', value: 1.1 }],
    },
    {
      tier: 2,
      label: 'upgrade.longbow.2',
      needs: 'goods.sinew',
      modifiers: [],
    },
  ]
  expect(admitted(items)).toBe(true)

  const unknownSlot = templateItems()
  unknownSlot.rows[0].equip = 'saddle'
  expect(admitted(unknownSlot)).toBe(false)

  const twice = templateItems()
  twice.slots.push({ id: 'primary', label: 'again', kind: 'hand', max: 1 })
  expect(admitted(twice)).toBe(false)

  const shared = templateItems()
  shared.rows[0].held = 'items/held/blade/one.json'
  shared.rows[1].held = 'items/held/blade/one.json'
  expect(admitted(shared)).toBe(false)

  for (const held of [
    'weapons/bow-page.json',
    'items/held/crossbow/x.json',
    'items/held/bow/X.json',
  ]) {
    const bad = templateItems()
    bad.rows[0].held = held
    expect(admitted(bad), held).toBe(false)
  }

  const skipped = templateItems()
  skipped.rows[0].upgrades = [{ tier: 2, label: 'two', modifiers: [] }]
  expect(admitted(skipped)).toBe(false)
})

test('an ammo kind is one of three and agrees with a legacy magazine flag', (): void => {
  const items = templateItems()
  items.rows[1].equipment.ui.ammo.kind = 'single'
  expect(admitted(items)).toBe(false)
  delete items.rows[1].equipment.ui.ammo.magazine
  expect(admitted(items)).toBe(true)
  items.rows[1].equipment.ui.ammo.kind = 'bolt'
  expect(admitted(items)).toBe(false)
})

test('the legacy ammo kind is the engine reading of touch and magazine', (): void => {
  expect(legacyAmmoKind('bow', undefined)).toBe('draw')
  expect(legacyAmmoKind('bow', true)).toBe('draw')
  expect(legacyAmmoKind('ranged', undefined)).toBe('single')
  expect(legacyAmmoKind('ranged', false)).toBe('single')
  expect(legacyAmmoKind('ranged', true)).toBe('magazine')
  expect(legacyAmmoKind('throwing', undefined)).toBe('single')
  expect(legacyAmmoKind('throwing', true)).toBe('magazine')
  expect(legacyAmmoKind('melee', undefined)).toBe('single')
  expect(misfiledMagazine('throwing', undefined, 'magazine')).toBe(true)
  expect(misfiledMagazine('throwing', true, 'magazine')).toBe(false)
  expect(misfiledMagazine('ranged', undefined, 'magazine')).toBe(false)
  expect(misfiledMagazine('throwing', undefined, 'single')).toBe(false)
})

test('touch verbs: at most seven, one per action, actions the input owner knows', (): void => {
  const items = templateItems()
  items.rows[0].equipment.ui.verbs = [
    { action: 'attack', press: 'tap', label: 'verb.swing', icon: 'kit:blade' },
    { action: 'heavy', press: 'charge', icon: 'heart' },
  ]
  expect(admitted(items)).toBe(true)
  items.rows[0].equipment.ui.verbs.push({ action: 'attack', press: 'hold' })
  expect(admitted(items)).toBe(false)

  const many = templateItems()
  many.rows[0].equipment.ui.verbs = [
    'attack',
    'heavy',
    'lock',
    'aim',
    'reload',
    'dodge',
    'jump',
    'use',
  ].map((action: string): Json => ({ action, press: 'tap' }))
  expect(admitted(many)).toBe(false)

  const icon = templateItems()
  icon.rows[0].equipment.ui.verbs = [
    { action: 'attack', press: 'tap', icon: 'antlers' },
  ]
  expect(admitted(icon)).toBe(false)
})

test('an attack takes timed effects, a pull, reflect and the reserved rules', (): void => {
  const items = templateItems()
  items.rows[0].heavy = {
    ...items.rows[0].heavy,
    effects: [{ effect: 'effect.burn', seconds: 4, chance: 0.5 }],
    pull: { moves: 'lighter', speed: 12, stop: 1.5, seconds: 0.6, mass: 400 },
    reflects: true,
    rules: {
      poise: 30,
      dodge: { window: 0.3, perfect: 0.1 },
      opening: { seconds: 1, multiplier: 2 },
      finisher: { below: 0.2 },
    },
  }
  items.credit = { seconds: 5, environment: true }
  expect(admitted(items)).toBe(true)

  const late = structuredClone(items)
  late.rows[0].heavy.rules.dodge = { window: 0.1, perfect: 0.3 }
  expect(admitted(late)).toBe(false)
  const never = structuredClone(items)
  never.rows[0].heavy.rules.finisher = { broken: false }
  expect(admitted(never)).toBe(false)
  const twice = structuredClone(items)
  twice.rows[0].heavy.effects.push({ effect: 'effect.burn' })
  expect(admitted(twice)).toBe(false)
  const moves = structuredClone(items)
  moves.rows[0].heavy.pull.moves = 'away'
  expect(admitted(moves)).toBe(false)
})

test('combat strikes and species take the strike parts, mass and the reserved rules', (): void => {
  const base = outputFixture().rows as Json
  const strike = {
    id: 'hook.yank',
    shape: { kind: 'lane', length: 8, width: 1 },
    windup: 0.4,
    active: 0.2,
    recover: 0.6,
    cooldown: 2,
    range: 8,
    damage: 5,
    tags: ['hit.hook'],
    weight: 0,
    speed: 0,
    pull: { moves: 'both', speed: 9, stop: 1, seconds: 0.5 },
    reflectable: true,
    effects: [{ effect: 'effect.slow' }],
  }
  const rows = parseRows({ ...base, strikes: [strike] })
  expect(rows.strikes[0]?.pull?.moves).toBe('both')
  expect((): unknown =>
    parseRows({ ...base, strikes: [{ ...strike, rules: { poise: -1 } }] }),
  ).toThrow()

  const species = base['species'] as Json[]
  if (species.length > 0) {
    const heavy = {
      ...species[0],
      mass: 900,
      rules: {
        poise: { max: 100, regen: 5, broken: 4, immune: 8, multiplier: 1.4 },
        weakPoints: [{ id: 'eye', part: 'head', multiplier: 2 }],
        damageCap: 0.25,
        armour: { below: 6 },
      },
    }
    expect(
      parseRows({ ...base, species: [heavy, ...species.slice(1)] }).species[0]
        ?.mass,
    ).toBe(900)
    const zeroCap = { ...heavy, rules: { damageCap: 0 } }
    expect((): unknown =>
      parseRows({ ...base, species: [zeroCap, ...species.slice(1)] }),
    ).toThrow()
  }
})

test('a timed effect lasts, may tick and says how it refreshes (HD38)', (): void => {
  const timed = {
    id: 'effect.burn',
    kind: 'timed',
    seconds: 4,
    tick: { every: 1, attr: 'health', value: -3 },
    refresh: 'extend',
    tags: ['status.burn'],
    modifiers: [],
    stacking: { max: 3 },
  }
  const permanent = {
    id: 'effect.tough',
    kind: 'permanent',
    tags: ['gear.tough'],
    modifiers: [],
    stacking: 'none',
  }
  expect(
    safeParse(CatalogueEconomyRegistrationSchema, {
      effects: [timed, permanent],
      goods: [],
    }).success,
  ).toBe(true)
  const { refresh: _refresh, ...noRefresh } = timed
  expect(
    safeParse(CatalogueEconomyRegistrationSchema, {
      effects: [noRefresh],
      goods: [],
    }).success,
  ).toBe(false)
  expect(
    safeParse(CatalogueEconomyRegistrationSchema, {
      effects: [{ ...permanent, seconds: 4 }],
      goods: [],
    }).success,
  ).toBe(false)
  const stacks = {
    effects: [{ ...timed, refresh: 'add', stacking: 'none' }],
    goods: [],
  }
  expect(catalogueEconomyRules(stacks as Json)).toContain(
    'a stacking timed effect has a stack max',
  )
  expect(
    catalogueEconomyRules({
      effects: [{ ...timed, refresh: 'add' }],
      goods: [],
    } as Json),
  ).toStrictEqual([])
})

test('a held document is checked as its folder class names', (): void => {
  expect(heldClassOf('items/held/grapple/hook.json')).toBe('grapple')
  expect(heldClassOf('weapons/jian-row.json')).toBeUndefined()
  expect(registeredJsonContract('items/held/bow/longbow.json')?.source).toBe(
    '@wildshard/format/weaponProfiles#HeldBowFileSchema',
  )
  expect(registeredJsonContract('items/held/polearm/spear.json')?.source).toBe(
    '@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema',
  )
  expect((): unknown =>
    registeredJsonContract('items/held/crossbow/x.json'),
  ).toThrow()
  // A binary in the folder is not a held document (its own family decides)
  expect((): unknown =>
    registeredJsonContract('items/held/preview.wtt'),
  ).not.toThrow()
})

test('legacy touch verbs press as the old layout did', (): void => {
  expect(legacyTouchVerbs('melee', true)).toStrictEqual([
    { action: 'attack', press: 'tap' },
    { action: 'heavy', press: 'charge' },
    { action: 'lock', press: 'toggle' },
  ])
  expect(legacyTouchVerbs('ranged', false)).toStrictEqual([
    { action: 'attack', press: 'tap' },
    { action: 'aim', press: 'toggle' },
  ])
  expect(legacyTouchVerbs('bow', false)).toStrictEqual([
    { action: 'attack', press: 'draw' },
    { action: 'aim', press: 'toggle' },
  ])
  expect(legacyTouchVerbs('throwing', false)).toStrictEqual([
    { action: 'attack', press: 'tap' },
    { action: 'aim', press: 'charge' },
  ])
})

test('equipment keeps its legacy touch mode until the D step (engine main reads it)', (): void => {
  const items = templateItems()
  expect(admitted(items)).toBe(true)
  delete items.rows[0].equipment.ui.touch
  expect(admitted(items)).toBe(false)
})

test('a held file is a named file of the shard, and a hit effect a declared timed effect', (): void => {
  const items = templateItems()
  items.rows[2].held = 'items/held/bow/longbow.json'
  expect(
    heldFileRules(items, new Set(['items/held/bow/longbow.json'])),
  ).toStrictEqual([])
  expect(heldFileRules(items, new Set())).toHaveLength(1)
  const strike = { effects: [{ effect: 'effect.burn' }] }
  const timed = { economy: { effects: [{ id: 'effect.burn', kind: 'timed' }] } }
  const permanent = {
    economy: { effects: [{ id: 'effect.burn', kind: 'permanent' }] },
  }
  const strikes = [{ strikes: [strike] }]
  expect(strikeEffectRules(strikes, [{ loot: [timed] }])).toStrictEqual([])
  expect(strikeEffectRules(strikes, [])).toHaveLength(1)
  expect(strikeEffectRules(strikes, [{ loot: [permanent] }])).toHaveLength(1)
  // Only an economy declares: a timed-looking row elsewhere is not a declaration.
  expect(
    strikeEffectRules(strikes, [
      { binding: { effects: [{ id: 'effect.burn', kind: 'timed' }] } },
    ]),
  ).toHaveLength(1)
  // A declaration row (it has an id) is never read as a reference.
  expect(
    strikeEffectRules(
      [{ effects: [{ id: 'effect.x', effect: 'effect.y' }] }],
      [],
    ),
  ).toStrictEqual([])
})

test('a folder check reads strikes and economies from their own sections', (): void => {
  const items = templateItems()
  const strikes = {
    rows: { strikes: [{ effects: [{ effect: 'effect.burn' }] }] },
  }
  const loot = {
    rows: {
      loot: [{ economy: { effects: [{ id: 'effect.burn', kind: 'timed' }] } }],
    },
  }
  const opaque = { binding: { effects: [{ effect: 'effect.missing' }] } }
  expect(
    itemShardRules({
      items,
      named: new Set(),
      sections: new Map<string, unknown>([
        ['combat/strikes', strikes],
        ['economy/loot', loot],
        ['server/boss', opaque],
      ]),
    }),
  ).toStrictEqual([])
  expect(
    itemShardRules({
      items,
      named: new Set(),
      sections: new Map<string, unknown>([['combat/strikes', strikes]]),
    }),
  ).toHaveLength(1)
})

test('ha14-item-templates fills the template, admitted, and only once', (): void => {
  const shard = migrating(fixture.before.sections, fixture.before.index)
  expect(itemTemplates.repairs?.(shard)).toBe(true)
  itemTemplates.apply(shard)
  expect(Object.fromEntries(shard.sections)).toStrictEqual(
    fixture.after.sections,
  )
  expect(itemTemplates.repairs?.(shard)).toBe(false)
  const again = structuredClone(Object.fromEntries(shard.sections))
  itemTemplates.apply(shard)
  expect(Object.fromEntries(shard.sections)).toStrictEqual(again)
})

test('ha14-item-templates gives a thrown weapon with no magazine a one-at-a-time kind, and mends 0.92.0s magazine', (): void => {
  const thrown = (kind?: string): Json => {
    const sections = structuredClone(fixture.before.sections) as Json
    const rows = sections['combat/items'].items.rows as Json[]
    const blade = rows.find((row: Json): boolean => row.id === 'weapon.blade')
    blade.equipment.ui.touch = 'throwing'
    blade.equipment.ui.melee = false
    blade.equipment.ui.ammo = {
      label: 'Spears',
      segments: 3,
      ...(kind === undefined ? {} : { kind }),
    }
    return sections
  }
  const kindOf = (shard: ReturnType<typeof migrating>): unknown =>
    ((shard.sections.get('combat/items') as Json).items.rows as Json[]).find(
      (row: Json): boolean => row.id === 'weapon.blade',
    )?.equipment.ui.ammo.kind
  const fresh = migrating(thrown(), fixture.before.index)
  itemTemplates.apply(fresh)
  expect(kindOf(fresh)).toBe('single')
  const misfiled = migrating(thrown('magazine'), fixture.before.index)
  itemTemplates.apply(misfiled)
  expect(kindOf(misfiled)).toBe('single')
  expect(itemTemplates.repairs?.(misfiled)).toBe(false)
  const repeater = (
    (misfiled.sections.get('combat/items') as Json).items.rows as Json[]
  ).find((row: Json): boolean => row.id === 'weapon.repeater')
  expect(repeater?.equipment.ui.ammo.kind).toBe('magazine')
})

test('ha14-item-templates never writes what the format refuses', (): void => {
  const sections = structuredClone(fixture.before.sections) as Json
  sections['combat/items'].items.rows[0].id = 'BAD ID'
  const shard = migrating(sections, fixture.before.index)
  const before = structuredClone(Object.fromEntries(shard.sections))
  expect(itemTemplates.repairs?.(shard)).toBe(false)
  itemTemplates.apply(shard)
  expect(Object.fromEntries(shard.sections)).toStrictEqual(before)

  // A refused swept copy leaves the other fills in.
  const broken = structuredClone(fixture.before.sections) as Json
  broken['held/melee'] = { kind: 'swept', broken: true }
  const partial = migrating(broken, fixture.before.index)
  itemTemplates.apply(partial)
  const { items: kept } = partial.sections.get('combat/items') as Json
  expect(kept.swept).toBeUndefined()
  expect(kept.slots).toBeDefined()

  const odd = migrating(
    {
      'combat/items': {
        items: { rows: [null, { equipment: { ui: { touch: 7 } } }] },
      },
    },
    fixture.before.index,
  )
  expect((): void => {
    itemTemplates.apply(odd)
  }).not.toThrow()
  expect(itemTemplates.repairs?.(odd)).toBe(false)
})

test('ha14-item-templates fills a part-filled file and makes the swept section a home', (): void => {
  const sections = structuredClone(fixture.before.sections) as Json
  sections['combat/items'].items.slots = templateItems().slots
  const shard = migrating(sections, fixture.before.index)
  itemTemplates.apply(shard)
  expect(Object.fromEntries(shard.sections)).toStrictEqual(
    fixture.after.sections,
  )

  const bow = structuredClone(fixture.before.sections) as Json
  const longbow = bow['combat/items'].items.rows.find(
    (row: Json): boolean => row.id === 'weapon.longbow',
  )
  longbow.equipment.ui.ammo.magazine = true
  const loaded = migrating(bow, fixture.before.index)
  itemTemplates.apply(loaded)
  const filled = (loaded.sections.get('combat/items') as Json).items
  expect(filled.slots).toBeDefined()
  expect(
    filled.rows.find((row: Json): boolean => row.id === 'weapon.longbow')
      .equipment.ui.ammo.kind,
  ).toBe('draw')

  const index = structuredClone(fixture.before.index) as Json
  index.sections = index.sections.filter(
    (row: Json): boolean => row.name !== 'combat/items',
  )
  const lone = migrating(
    { 'held/melee': fixture.before.sections['held/melee'] },
    index,
  )
  expect(itemTemplates.repairs?.(lone)).toBe(true)
  itemTemplates.apply(lone)
  expect((lone.sections.get('combat/items') as Json).items.swept).toStrictEqual(
    fixture.before.sections['held/melee'],
  )
  expect(
    (lone.index as Json).sections.some(
      (row: Json): boolean => row.name === 'combat/items',
    ),
  ).toBe(true)
  expect(itemTemplates.repairs?.(lone)).toBe(false)
})

test('a step never takes a file past the source byte cap', (): void => {
  const shard = {
    index: {},
    sections: new Map<string, unknown>([
      ['a', { text: 'x'.repeat(1_999_000) }],
    ]),
  }
  expect(fitsSourceBytes(shard, 'b', { text: 'y'.repeat(500) })).toBe(true)
  expect(fitsSourceBytes(shard, 'b', { text: 'y'.repeat(2000) })).toBe(false)
  expect(fitsSourceBytes(shard, 'a', { text: 'short' })).toBe(true)
})

test('one refused fill never holds back another, and an empty envelope takes swept', (): void => {
  const full = structuredClone(fixture.before.sections) as Json
  full['combat/items'].items.slots = Array.from(
    { length: 32 },
    (_slot: unknown, index: number): Json => ({
      id: `slot-${index}`,
      label: `Slot ${index}`,
      kind: 'hand',
      max: 1,
    }),
  )
  const shard = migrating(full, fixture.before.index)
  itemTemplates.apply(shard)
  const { items } = shard.sections.get('combat/items') as Json
  expect(items.slots).toHaveLength(32)
  expect(items.swept).toBeDefined()
  expect(items.rows[0].equipment.ui.verbs).toBeDefined()

  const envelope = migrating(
    { 'combat/items': {}, 'held/melee': fixture.before.sections['held/melee'] },
    fixture.before.index,
  )
  itemTemplates.apply(envelope)
  expect(
    (envelope.sections.get('combat/items') as Json).items.swept,
  ).toStrictEqual(fixture.before.sections['held/melee'])
})

test('an ammo kind agrees with the legacy touch and magazine it sits beside', (): void => {
  const items = templateItems()
  const ranged = items.rows[1].equipment.ui
  delete ranged.ammo.magazine
  ranged.ammo.kind = 'single'
  expect(admitted(items)).toBe(true)
  expect(safeParse(ItemEquipmentSchema, items.rows[1].equipment).success).toBe(
    true,
  )
  ranged.ammo.kind = 'draw'
  expect(admitted(items)).toBe(false)
})

test('the replaced words are counted as deprecated', (): void => {
  const slotsOnly = deprecationsUsed({
    index: { files: [{ name: 'held/slots.json' }] },
    sections: new Map(),
  }).map((row: { id: string }): string => row.id)
  expect(slotsOnly).toStrictEqual(['items.weapon-files'])
  const others = deprecationsUsed({
    index: {
      files: [
        { name: 'models/held-cards.json' },
        { name: 'client/ranged-page.json' },
      ],
    },
    sections: new Map([
      [
        'client/plan',
        {
          features: [
            { kind: 'held.ranged-page', file: 'client/ranged-page.json' },
          ],
        },
      ],
    ]),
  }).map((row: { id: string }): string => row.id)
  expect(others).toContain('items.weapon-files')
  expect(others).toContain('held.ranged-page')
  const used = deprecationsUsed({
    index: { files: [{ name: 'weapons/sabre.json' }] },
    sections: new Map(
      Object.entries({ ...fixture.before.sections, 'held/gear': {} }),
    ),
  }).map((row: { id: string }): string => row.id)
  for (const id of [
    'items.ammo-magazine',
    'items.touch-mode',
    'items.owner-slot',
    'held.melee',
    'held.one-shard-sections',
    'items.weapon-files',
  ]) {
    expect(used).toContain(id)
  }
})

test('HA14: the field-less ranged feel kind is counted once, in either plan; the cosmetics kind keeps its HA30 word', (): void => {
  const used = (section: string, kinds: readonly string[]): string[] =>
    deprecationsUsed({
      index: {},
      sections: new Map([
        [
          section,
          {
            features: kinds.map((kind: string): { kind: string } => ({ kind })),
          },
        ],
      ]),
    }).map((row: Readonly<{ id: string }>): string => row.id)
  expect(used('client/plan', ['held.ranged-feel'])).toStrictEqual([
    'held.ranged-feel',
  ])
  expect(used('server/plan', ['held.ranged-feel'])).toStrictEqual([
    'held.ranged-feel',
  ])
  expect(used('client/plan', ['held.cosmetics'])).toStrictEqual([
    'progress.cosmetics-kind',
  ])
  expect(used('client/plan', ['held.claims.install'])).toStrictEqual([])
})

test('S81: an item, find or quest icon may be an atlas cell, and an atlas cell is no fixed icon name', (): void => {
  expect(safeParse(CatalogueIconSchema, 'wilds:shell').success).toBe(true)
  expect(safeParse(CatalogueIconSchema, 'shell').success).toBe(true)
  expect(safeParse(CatalogueIconSchema, 'Wilds:shell').success).toBe(false)
  expect(safeParse(CatalogueIconSchema, 'unknown').success).toBe(false)
  const used = (icon: string): string[] =>
    deprecationsUsed({
      index: {},
      sections: new Map([['quests/quests', { rows: [{ icon }] }]]),
    }).map((row: Readonly<{ id: string }>): string => row.id)
  expect(used('wilds:shell')).not.toContain('items.icon-names')
  expect(used('shell')).toContain('items.icon-names')
})

test('HA28: the kit glyphs every shard draws need no atlas', (): void => {
  const used = (icon: string): string[] =>
    deprecationsUsed({
      index: {},
      sections: new Map([['combat/items', { rows: [{ ui: { icon } }] }]]),
    }).map((row: Readonly<{ id: string }>): string => row.id)
  for (const icon of [
    'sword',
    'meat',
    'hide',
    'lever',
    'glyph',
    'rifle',
    'tusk',
  ]) {
    expect(safeParse(CatalogueIconSchema, icon).success).toBe(true)
    expect(safeParse(IconRefSchema, icon).success).toBe(true)
    expect(used(icon)).not.toContain('items.icon-names')
  }
  // A name beyond the kit's glyphs still wants an atlas cell.
  expect(used('rope')).toContain('items.icon-names')
  expect(safeParse(IconRefSchema, 'rope').success).toBe(false)
})
