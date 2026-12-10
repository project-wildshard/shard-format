/* oxlint-disable max-statements, id-length, import/max-dependencies, typescript/no-unsafe-return, unicorn/consistent-function-scoping, max-lines, max-lines-per-function, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/no-unsafe-member-access, typescript/no-explicit-any, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-argument, unicorn/no-null -- HA28 fixtures: made-up ui rows edited as plain JSON and compared whole, across every HA28 module; a null row is what a broken file holds */
import { readFileSync } from 'node:fs'

import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { deprecationsUsed } from './deprecations.ts'
import { actionNames, hudRowsStep } from './format-migration-hud.ts'
import { InputActionSchema } from './inputDeclarations.ts'
import { CatalogueIconSchema } from './items.ts'
import { namedFormatJsonSchema } from './json-schema.ts'
import {
  ENGINE_PANELS,
  ENGINE_READS,
  HUD_SLOTS,
  WidgetsSchema,
  iconRefRules,
  widgetRules,
} from './ui-widgets.ts'
import { UiSchema, uiRules } from './ui.ts'

import type { MigratingShard } from './format-migrations.ts'

// HOST-AUDIT HA28 (G25): the HUD and UI as ui/ui rows, and the two steps that move today's words to them.
type Json = any
interface Fixture {
  before: { index: Record<string, unknown>; sections: Record<string, unknown> }
  after: { index: Record<string, unknown>; sections: Record<string, unknown> }
}
function fixtureOf(id: string, folder = 'format-steps'): Fixture {
  const url = new URL(`../../corpus/${folder}/${id}.json`, import.meta.url)
  return JSON.parse(readFileSync(url, 'utf8')) as Fixture
}
const HUD = fixtureOf('ha28-hud-rows')
// The rename waits outside the chain until engine binds the new names
const NAMES = fixtureOf('ha28-action-names', 'format-steps')

function migrating(fixture: Readonly<Fixture['before']>): MigratingShard {
  const copy = structuredClone(fixture)
  return {
    index: copy.index,
    sections: new Map(Object.entries(copy.sections)),
    mounts: new Map(),
  }
}

const STATE = {
  shared: [
    { name: 'race.on', type: 'bool' as const },
    { name: 'race.lap', type: 'i32' as const },
  ],
  player: [
    { name: 'heat', type: 'f64' as const },
    { name: 'heat.max', type: 'f64' as const },
    { name: 'race.label', type: 'string' as const },
    { name: 'difficulty', type: 'string' as const },
    { name: 'map.flag', type: 'bool' as const },
  ],
}
const ATLAS = {
  kind: 'icons',
  id: 'kit',
  image: 'a'.repeat(64),
  size: 32,
  cells: { flame: [0, 0], lap: [1, 0] },
}

/** One row of every HA28 kind, and the five old kinds beside them. */
function everyRow(): Json[] {
  return structuredClone([
    {
      kind: 'marker',
      id: 'marker.camp',
      label: 'Camp',
      at: [0, 0, 0],
      mark: 'giver',
      when: { state: 'map.flag', scope: 'player' },
    },
    ATLAS,
    {
      kind: 'theme',
      id: 'theme',
      fonts: { display: 'b'.repeat(64) },
      palette: { accent: '#c08040', bad: '#aa2222' },
      frame: 'paper',
    },
    {
      kind: 'meter',
      id: 'hud.heat',
      label: 'Heat',
      slot: 'status',
      value: { state: 'heat', scope: 'player' },
      max: { state: 'heat.max', scope: 'player' },
      tone: 'warn',
      icon: 'kit:flame',
      show: 'change',
      below: 0.9,
    },
    {
      kind: 'meter',
      id: 'hud.health',
      label: 'Health',
      slot: 'status',
      value: { read: 'player.health' },
      max: { read: 'player.health.max' },
    },
    {
      kind: 'readout',
      id: 'hud.day',
      slot: 'mini',
      value: { read: 'clock.phase' },
      format: 'clock',
    },
    {
      kind: 'chip',
      id: 'hud.race',
      title: 'Race',
      figure: { state: 'race.lap', scope: 'shared' },
      sub: { state: 'race.label', scope: 'player' },
      when: { state: 'race.on', scope: 'shared' },
      icon: 'kit:lap',
    },
    { kind: 'badge', id: 'hud.level', slot: 'xp' },
    { kind: 'purse', id: 'hud.purse', currencies: ['coins', 'shells'] },
    { kind: 'slotbar', id: 'hud.quick', slots: ['quick.1', 'quick.2'] },
    {
      kind: 'plate',
      id: 'plate.boss',
      rank: 'boss',
      level: true,
      con: true,
      range: 60,
      status: true,
    },
    {
      kind: 'banner',
      id: 'banner.level',
      moment: 'level-up',
      text: 'banner.level-up',
    },
    {
      kind: 'panel',
      id: 'panel.board',
      panel: { frame: { tag: 'div', text: 'Board' }, lifetime: 'open' },
    },
    { kind: 'tab', id: 'tab.map', panel: 'map', order: 0 },
    {
      kind: 'tab',
      id: 'tab.board',
      panel: 'panel.board',
      title: 'Board',
      icon: 'star',
      order: 1,
    },
    {
      kind: 'mapLayer',
      id: 'layer.cave',
      label: 'Cave',
      from: -40,
      to: -5,
      fog: true,
      order: 0,
    },
    {
      kind: 'setting',
      id: 'setting.difficulty',
      label: 'Difficulty',
      group: 'game',
      options: [
        { id: 'easy', label: 'Easy' },
        { id: 'hard', label: 'Hard' },
      ],
      default: 'easy',
      writes: { state: 'difficulty', scope: 'player' },
    },
  ])
}
const OLD_KINDS = new Set([
  'marker',
  'counter',
  'bagPanel',
  'bossPanel',
  'relabel',
])
/** The rows split as a shard holds them: the old kinds in `ui`, the rest in `widgets`. */
function split(rows: readonly Json[]): { ui: Json[]; widgets: Json[] } {
  return {
    ui: rows.filter((row: Json): boolean => OLD_KINDS.has(String(row['kind']))),
    widgets: rows.filter(
      (row: Json): boolean => !OLD_KINDS.has(String(row['kind'])),
    ),
  }
}
function admits(rows: readonly Json[]): boolean {
  const { ui, widgets } = split(rows)
  return (
    safeParse(UiSchema, ui).success && safeParse(WidgetsSchema, widgets).success
  )
}
function errorsOf(rows: Json[]): string[] {
  const { ui, widgets } = split(rows)
  const old = safeParse(UiSchema, ui)
  const fresh = safeParse(WidgetsSchema, widgets)
  if (!old.success || !fresh.success) {
    throw new Error(
      `refused: ${JSON.stringify((old.issues ?? fresh.issues)?.[0]?.message)}`,
    )
  }
  return [
    ...uiRules(old.output, STATE),
    ...widgetRules(fresh.output, { ui: old.output, state: STATE }),
  ]
}

test('every widget, screen and look kind admits beside the old five', (): void => {
  expect(errorsOf(everyRow())).toStrictEqual([])
  expect(ENGINE_READS).toContain('ammo.count')
  expect(HUD_SLOTS).toContain('chip')
  expect(ENGINE_PANELS).toContain('map')
})

test('a binding names a declared field of the type it shows', (): void => {
  const rows = everyRow()
  rows[3].value = { state: 'missing', scope: 'player' }
  expect(errorsOf(rows)).toContain('ui hud.heat binds a declared state field')
  const text = everyRow()
  text[3].value = { state: 'race.label', scope: 'player' }
  expect(errorsOf(text)).toContain('ui hud.heat binds a declared state field')
  const scope = everyRow()
  scope[6].when = { state: 'race.on', scope: 'player' }
  expect(errorsOf(scope)).toContain('ui hud.race binds a declared state field')
  const setting = everyRow()
  setting[16].writes = { state: 'heat', scope: 'player' }
  expect(errorsOf(setting)).toContain(
    'ui setting.difficulty binds a declared state field',
  )
  const marker = everyRow()
  marker[0].when = { state: 'heat', scope: 'player' }
  expect(errorsOf(marker)).toContain(
    'marker marker.camp shows while a declared bool holds',
  )
  const read = everyRow()
  read[4].value = { read: 'player.mana' }
  expect(admits(read)).toBe(false)
})

test('an icon names an engine glyph or a declared atlas cell', (): void => {
  const rows = everyRow()
  rows[3].icon = 'kit:missing'
  expect(errorsOf(rows)).toContain(
    'ui hud.heat icon names a declared atlas cell',
  )
  rows[3].icon = 'other:flame'
  expect(errorsOf(rows)).toContain(
    'ui hud.heat icon names a declared atlas cell',
  )
  rows[3].icon = '<svg/>'
  expect(admits(rows)).toBe(false)
  const atlas = everyRow()
  atlas[1].cells = {}
  expect(admits(atlas)).toBe(false)
  atlas[1].cells = { flame: [0, 65] }
  expect(admits(atlas)).toBe(false)
  atlas[1].image = 'https://example.invalid/a.png'
  atlas[1].cells = { flame: [0, 0] }
  expect(admits(atlas)).toBe(false)
})

test('a tab opens an engine panel or a declared panel, once', (): void => {
  const rows = everyRow()
  rows[14].panel = 'panel.missing'
  expect(errorsOf(rows)).toContain(
    'ui tab tab.board opens an engine panel or a declared panel',
  )
  const twice = everyRow()
  twice[14].panel = 'map'
  expect(errorsOf(twice)).toContain('one tab per panel')
})

test('one theme, one badge, one plate per rank, one banner per moment', (): void => {
  for (const extra of [
    { kind: 'theme', id: 'theme.2' },
    { kind: 'badge', id: 'hud.level.2', slot: 'status' },
    {
      kind: 'plate',
      id: 'plate.boss.2',
      rank: 'boss',
      level: false,
      con: false,
      range: 10,
      status: false,
    },
    { kind: 'banner', id: 'banner.level.2', moment: 'level-up', text: 'x' },
  ]) {
    expect(errorsOf([...everyRow(), extra])).toContain(
      'one theme, one badge, one plate per rank, one banner per moment and one verbs row per mode',
    )
  }
  expect(
    errorsOf([
      ...everyRow(),
      {
        kind: 'plate',
        id: 'plate.elite',
        rank: 'elite',
        level: true,
        con: false,
        range: 30,
        status: false,
      },
    ]),
  ).toStrictEqual([])
})

test('settings, map layers, boss phases and bounds', (): void => {
  const setting = everyRow()
  setting[16].default = 'medium'
  expect(admits(setting)).toBe(false)
  setting[16].default = 'easy'
  setting[16].options.push({ id: 'easy', label: 'Again' })
  expect(admits(setting)).toBe(false)
  const layer = everyRow()
  layer[15].from = 0
  expect(admits(layer)).toBe(false)
  const boss = {
    kind: 'bossPanel',
    id: 'boss.wyrm',
    encounter: 'encounter.wyrm',
    name: 'Wyrm',
    title: 'The Wyrm',
    retry: 'Again',
  }
  expect(admits([boss])).toBe(true)
  expect(
    admits([{ ...boss, phases: [0.66, 0.33], sub: { read: 'boss.phase' } }]),
  ).toBe(true)
  expect(admits([{ ...boss, phases: [0.33, 0.66] }])).toBe(false)
  expect(
    errorsOf([{ ...boss, sub: { state: 'missing', scope: 'shared' } }]),
  ).toContain('boss panel boss.wyrm sub-line binds a declared state field')
  const meter = everyRow()
  meter[3].below = 1.5
  expect(admits(meter)).toBe(false)
  expect(
    admits(
      Array.from({ length: 257 }, (_: unknown, n: number): Json => ({
        kind: 'badge',
        id: `b.${n}`,
        slot: 'xp',
      })),
    ),
  ).toBe(false)
})

test('the generic actions are core input actions', (): void => {
  expect(safeParse(InputActionSchema, 'ammo.next').success).toBe(true)
  expect(safeParse(InputActionSchema, 'mode.toggle').success).toBe(true)
  expect(safeParse(InputActionSchema, 'bolt.cycle').success).toBe(true)
})

test('ha28-hud-rows writes the day readout and the tabs, admitted, once', (): void => {
  const shard = migrating(HUD.before)
  expect(hudRowsStep.repairs?.(shard)).toBe(true)
  hudRowsStep.apply(shard)
  expect(Object.fromEntries(shard.sections)).toStrictEqual(HUD.after.sections)
  expect(hudRowsStep.repairs?.(shard)).toBe(false)
  const again = structuredClone(Object.fromEntries(shard.sections))
  hudRowsStep.apply(shard)
  expect(Object.fromEntries(shard.sections)).toStrictEqual(again)
  // The manifest keeps both words until the delete step.
  expect((shard.sections.get('ui/level') as Json).manifest.hud).toStrictEqual({
    dayBadge: true,
  })
})

test('ha28-hud-rows adds ui/ui to a file without one, and skips what it cannot say', (): void => {
  const before = structuredClone(HUD.before) as Json
  delete before.sections['ui/ui']
  before.index.sections = before.index.sections.filter(
    (row: Json): boolean => row.name !== 'ui/ui',
  )
  const shard = migrating(before)
  hudRowsStep.apply(shard)
  expect(
    (shard.sections.get('ui/ui') as Json).widgets.map(
      (row: Json): string => row.id,
    ),
  ).toStrictEqual([
    'hud.day',
    'tab.map',
    'tab.gear',
    'tab.finds',
    'tab.pack',
    'tab.feats',
  ])
  expect(
    (shard.index as Json).sections.some(
      (row: Json): boolean => row.name === 'ui/ui',
    ),
  ).toBe(true)

  const odd = structuredClone(HUD.before) as Json
  odd.sections['ui/level'].manifest.bag.tabs = [
    'map',
    'map',
    'trophies',
    'inventory',
    'achievements',
  ]
  odd.sections['ui/level'].manifest.hud = { dayBadge: false }
  odd.sections['ui/ui'].ui[0].id = 'tab.map'
  const skipped = migrating(odd)
  hudRowsStep.apply(skipped)
  expect(
    (skipped.sections.get('ui/ui') as Json).widgets.map(
      (row: Json): string => row.id,
    ),
  ).toStrictEqual(['tab.gear', 'tab.pack', 'tab.feats'])
  expect(hudRowsStep.repairs?.(skipped)).toBe(false)
  const broken = migrating({
    index: {},
    sections: {
      'ui/level': { manifest: { hud: 7, bag: { tabs: [null] } } },
      'ui/ui': null,
    },
  })
  expect((): void => {
    hudRowsStep.apply(broken)
  }).not.toThrow()
})

test('ha28-action-names renames where an action goes, admitted, once', (): void => {
  const shard = migrating(NAMES.before)
  expect(actionNames.repairs?.(shard)).toBe(true)
  actionNames.apply(shard)
  expect(Object.fromEntries(shard.sections)).toStrictEqual(NAMES.after.sections)
  expect(JSON.stringify(Object.fromEntries(shard.sections))).not.toMatch(
    /"(?:bolt\.cycle|hover)"/u,
  )
  expect(actionNames.repairs?.(shard)).toBe(false)
  const odd = migrating({
    index: {},
    sections: {
      'sim/plumbing': { plumbing: { input: [null, { actions: 'x' }] } },
      'combat/items': { items: 7 },
    },
  })
  expect((): void => {
    actionNames.apply(odd)
  }).not.toThrow()
  expect(actionNames.repairs?.(odd)).toBe(false)
})

test('the replaced words are counted as deprecated', (): void => {
  const used = (
    sections: Record<string, unknown>,
    index: Record<string, unknown> = {},
  ): string[] =>
    deprecationsUsed({
      index,
      sections: new Map(Object.entries(sections)),
    }).map((row: { id: string }): string => row.id)
  const hud = used(HUD.before.sections, {
    files: [{ name: 'quests/panels.json' }],
  })
  for (const id of ['hud.day-badge', 'bag.tabs', 'ui.quest-panels']) {
    expect(hud).toContain(id)
  }
  const names = used(NAMES.before.sections)
  for (const id of ['input.bolt-cycle', 'input.hover']) {
    expect(names).toContain(id)
  }
  expect(used(NAMES.after.sections)).not.toContain('input.bolt-cycle')
})

test('a mode brings its own touch verbs, one row per mode', (): void => {
  const ride = {
    kind: 'verbs',
    id: 'verbs.ride',
    mode: 'ride',
    verbs: [{ action: 'mode.toggle', press: 'tap', icon: 'kit:lap' }],
  }
  expect(errorsOf([...everyRow(), ride])).toStrictEqual([])
  expect(
    errorsOf([...everyRow(), ride, { ...ride, id: 'verbs.ride.2' }]),
  ).toContain(
    'one theme, one badge, one plate per rank, one banner per moment and one verbs row per mode',
  )
  expect(
    errorsOf([
      ...everyRow(),
      { ...ride, verbs: [{ action: 'jump', press: 'tap', icon: 'kit:none' }] },
    ]),
  ).toContain('ui verbs.ride icon names a declared atlas cell')
  expect(admits([{ ...ride, mode: 'fly' }])).toBe(false)
})

test('an item icon is a fixed name or an atlas cell (S81); atlas refs name declared cells', (): void => {
  expect(safeParse(CatalogueIconSchema, 'kit:flame').success).toBe(true)
  expect(safeParse(CatalogueIconSchema, 'coconut').success).toBe(true)
  expect(safeParse(CatalogueIconSchema, 'flame').success).toBe(false)
  const holders = [
    { rows: [{ ui: { icon: 'kit:flame' } }, { ui: { icon: 'heart' } }] },
  ]
  expect(iconRefRules(everyRow(), holders)).toStrictEqual([])
  expect(iconRefRules([], holders)).toStrictEqual([
    'icon kit:flame names a declared atlas cell',
  ])
  const used = deprecationsUsed({
    index: {},
    sections: new Map<string, unknown>([
      [
        'combat/items',
        {
          items: {
            rows: [
              {
                ui: { icon: 'coconut' },
                equipment: { ui: { huntersEye: true } },
              },
            ],
          },
        },
      ],
    ]),
  }).map((row: { id: string }): string => row.id)
  expect(used).toContain('items.icon-names')
  expect(used).toContain('items.hunters-eye')
})

test('widgets sit beside the old ui rows, ids apart, and project to JSON schema', (): void => {
  expect(
    errorsOf([...everyRow(), { kind: 'badge', id: 'marker.camp', slot: 'xp' }]),
  ).toContain('unique ui and widget ids')
  expect(
    admits([
      { kind: 'marker', id: 'm', label: 'M', at: [0, 0, 0], mark: 'giver' },
    ]),
  ).toBe(true)
  expect(
    safeParse(UiSchema, [{ kind: 'badge', id: 'b', slot: 'xp' }]).success,
  ).toBe(false)
  expect(
    JSON.stringify(namedFormatJsonSchema('uiWidgets.Widgets')).length,
  ).toBeGreaterThan(1000)
})

const TOOL = {
  id: 'tool.lamp',
  kind: 'tool',
  family: 'kit.lamp',
  ui: {
    name: 'Lamp',
    icon: 'grapple',
    swapIcon: '<path d="M1 1"/>',
    blurb: 'A lamp',
  },
  view: {
    recipe: 'kit.lamp',
    colour: '#ffffff',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
  },
  hook: null,
  action: 'bolt.cycle',
  fuelSeconds: 1,
  intensity: 0,
}

test('ha28-action-names renames a tool and its declaration together, and a collision holds back only its own name', (): void => {
  const before = structuredClone(NAMES.before) as Json
  before.sections['combat/items'].items.rows.push(structuredClone(TOOL))
  const shard = migrating(before)
  expect(deprecationsUsed(shard).map((row: Json): string => row.id)).toContain(
    'input.bolt-cycle',
  )
  actionNames.apply(shard)
  const tool = (shard.sections.get('combat/items') as Json).items.rows.find(
    (row: Json): boolean => row.kind === 'tool',
  )
  expect(tool.action).toBe('ammo.next')
  expect(
    deprecationsUsed(shard).map((row: Json): string => row.id),
  ).not.toContain('input.bolt-cycle')

  const clash = structuredClone(NAMES.before) as Json
  clash.sections['sim/plumbing'].plumbing.input[0].actions.push({
    id: 'ammo.next',
  })
  const held = migrating(clash)
  actionNames.apply(held)
  const [input] = (held.sections.get('sim/plumbing') as Json).plumbing.input
  expect(input.actions.map((row: Json): string => row.id)).toStrictEqual([
    'bolt.cycle',
    'mode.toggle',
    'ammo.next',
  ])
  expect(deprecationsUsed(held).map((row: Json): string => row.id)).toContain(
    'input.bolt-cycle',
  )
  expect(actionNames.repairs?.(held)).toBe(false)

  const ride = migrating({
    index: {},
    sections: {
      'ui/ui': {
        widgets: [
          {
            kind: 'verbs',
            id: 'verbs.ride',
            mode: 'ride',
            verbs: [{ action: 'hover', press: 'tap' }],
          },
        ],
      },
    },
  })
  expect(deprecationsUsed(ride).map((row: Json): string => row.id)).toContain(
    'input.hover',
  )
  actionNames.apply(ride)
  expect((ride.sections.get('ui/ui') as Json).widgets[0].verbs[0].action).toBe(
    'mode.toggle',
  )
})

test('bindings read what the client may show; panels, slot bars and mode verbs name what is declared', (): void => {
  const meter = (value: Json): Json => ({
    kind: 'meter',
    id: 'm',
    label: 'M',
    slot: 'status',
    value,
    max: 100,
  })
  expect(errorsOf([meter({ read: 'target.name' })])).toContain(
    'ui m binds a declared state field',
  )
  expect(errorsOf([meter({ read: 'target.health' })])).toStrictEqual([])
  const hidden = {
    shared: [{ name: 'secret', type: 'i32', privacy: 'host' }],
    player: [{ name: 'a'.repeat(100), type: 'i32', privacy: 'owner' }],
  }
  const parsed = safeParse(WidgetsSchema, [
    meter({ state: 'secret', scope: 'shared' }),
  ])
  expect(
    parsed.success && widgetRules(parsed.output, { ui: [], state: hidden }),
  ).toContain('ui m binds a declared state field')
  const long = safeParse(WidgetsSchema, [
    meter({ state: 'a'.repeat(100), scope: 'player' }),
  ])
  expect(
    long.success && widgetRules(long.output, { ui: [], state: hidden }),
  ).toStrictEqual([])
  expect(
    admits([
      {
        kind: 'panel',
        id: 'p',
        panel: {
          frame: { tag: 'div' },
          lifetime: 'open',
          transient: { milliseconds: 1, flags: [] },
        },
      },
    ]),
  ).toBe(false)
  expect(
    errorsOf([
      {
        kind: 'badge',
        id: 'b',
        slot: 'xp',
        level: { read: 'progress.level' },
        xp: { read: 'progress.xp' },
      },
    ]),
  ).toStrictEqual([])
  const rows = safeParse(WidgetsSchema, [
    { kind: 'slotbar', id: 'quick', slots: ['belt'] },
    {
      kind: 'verbs',
      id: 'verbs.ride',
      mode: 'ride',
      verbs: [{ action: 'kit.fire', press: 'tap' }],
    },
  ])
  const declared = (slots: string[], actions: string[]): Json => ({
    slots: new Set(slots),
    action: (action: string): boolean => actions.includes(action),
  })
  expect(
    rows.success &&
      widgetRules(rows.output, {
        ui: [],
        state: STATE,
        declared: declared(['belt'], ['kit.fire']),
      }),
  ).toStrictEqual([])
  expect(
    rows.success &&
      widgetRules(rows.output, {
        ui: [],
        state: STATE,
        declared: declared([], []),
      }),
  ).toStrictEqual([
    'ui quick shows declared equip slots',
    'ui verbs.ride verbs are declared input actions',
  ])
})

test('the fixed icon names are deprecated; inline icon markup is not one of them', (): void => {
  const used = (icon: string): string[] =>
    deprecationsUsed({
      index: {},
      sections: new Map<string, unknown>([
        [
          'combat/items',
          { items: { contexts: [{ extra: { touch: { icon } } }] } },
        ],
      ]),
    }).map((row: Json): string => row.id)
  expect(used('coconut')).toContain('items.icon-names')
  expect(used('<svg viewBox="0 0 24 24"/>')).not.toContain('items.icon-names')
})

test('legacy bag tabs filter the engine tabs in its order; a banner names a strings key; panel text keeps its words', (): void => {
  const shard = migrating(HUD.before)
  ;(shard.sections.get('ui/level') as Json).manifest.bag.tabs = [
    'inventory',
    'finds',
    'shop',
  ]
  ;(shard.sections.get('ui/level') as Json).manifest.hud = {}
  hudRowsStep.apply(shard)
  expect(
    (shard.sections.get('ui/ui') as Json).widgets.map(
      (row: Json): [string, number] => [row.panel, row.order],
    ),
  ).toStrictEqual([
    ['map', 0],
    ['gear', 10],
    ['finds', 20],
    ['pack', 30],
  ])
  expect(
    admits([
      { kind: 'banner', id: 'area.banner', moment: 'area', text: 'not a key!' },
    ]),
  ).toBe(false)
  const panel = {
    kind: 'panel',
    id: 'p',
    panel: {
      frame: {
        tag: 'div',
        text: { lookup: { action: 'hover' }, key: 'action', fallback: '' },
      },
      lifetime: 'open',
    },
  }
  const ui = migrating({
    index: {},
    sections: { 'ui/ui': { widgets: [panel] } },
  })
  expect(deprecationsUsed(ui).map((row: Json): string => row.id)).not.toContain(
    'input.hover',
  )
  actionNames.apply(ui)
  expect((ui.sections.get('ui/ui') as Json).widgets[0]).toStrictEqual(panel)
})

test('the bag fill keeps an empty pack out, adds beside an authored tab, and lands the day alone when the tabs burst', (): void => {
  const empty = migrating(HUD.before)
  const level = (shard: Json): Json => shard.sections.get('ui/level').manifest
  level(empty).bag = { tabs: ['pack'], pack: { slots: 0 } }
  level(empty).hud = {}
  hudRowsStep.apply(empty)
  expect(
    (empty.sections.get('ui/ui') as Json).widgets.map(
      (row: Json): string => row.panel,
    ),
  ).toStrictEqual(['map', 'gear'])

  const authored = migrating(HUD.before)
  level(authored).bag = { tabs: ['pack'], pack: { slots: 7 } }
  level(authored).hud = {}
  ;(authored.sections.get('ui/ui') as Json).widgets = [
    {
      kind: 'panel',
      id: 'board',
      panel: { frame: { tag: 'div' }, lifetime: 'open' },
    },
    { kind: 'tab', id: 'tab.board', panel: 'board', order: 50 },
  ]
  hudRowsStep.apply(authored)
  expect(
    (authored.sections.get('ui/ui') as Json).widgets.map(
      (row: Json): string => row.id,
    ),
  ).toStrictEqual(['board', 'tab.board', 'tab.map', 'tab.gear', 'tab.pack'])

  const full = migrating(HUD.before)
  level(full).bag = { tabs: [], pack: { slots: 1 } }
  ;(full.sections.get('ui/ui') as Json).widgets = Array.from(
    { length: 255 },
    (_: unknown, n: number): Json => ({
      kind: 'readout',
      id: `r.${n}`,
      slot: 'feed',
      value: { read: 'clock.hour' },
      format: 'number',
    }),
  )
  hudRowsStep.apply(full)
  const { widgets } = full.sections.get('ui/ui') as Json
  expect(widgets).toHaveLength(256)
  expect(widgets.at(-1).id).toBe('hud.day')

  expect(
    admits([{ kind: 'banner', id: 'b', moment: 'area', text: 'constructor' }]),
  ).toBe(false)
  expect(
    admits([{ kind: 'slotbar', id: 'quick', slots: ['a'.repeat(100)] }]),
  ).toBe(true)
})

test('a panel may read the quest book and draw icons', (): void => {
  const book = {
    kind: 'panel',
    id: 'finds',
    source: 'quests',
    panel: {
      frame: {
        tag: 'div',
        children: [
          {
            repeat: { source: 'collections', as: 'c' },
            tag: 'i',
            icon: {
              lookup: { a: 'pin' },
              key: { read: 'c.id' },
              fallback: 'book',
            },
          },
        ],
      },
      lifetime: 'persistent',
    },
  }
  expect(admits([book])).toBe(true)
  expect(admits([{ ...book, source: 'weather' }])).toBe(false)
  // Codex HA28 r1: an icon names an icon (a glyph, a content glyph, an atlas
  // cell, or none), never markup or a scalar
  const drawing = (icon: unknown): Json => ({
    ...book,
    panel: { frame: { tag: 'i', icon }, lifetime: 'persistent' },
  })
  const either = (yes: unknown, no: unknown): Json => ({
    choose: { left: 1, op: 'eq', right: 1 },
    yes,
    no,
  })
  for (const icon of ['pin', 'wolf', 'kit:flame', '', { read: 'c.id' }]) {
    expect(admits([drawing(icon)])).toBe(true)
  }
  const spelt = { concat: ['kit:', 'missing'] }
  for (const icon of [
    true,
    42,
    '<svg/>',
    'Wolf',
    either('pin', '<b>'),
    spelt,
  ]) {
    expect(admits([drawing(icon)])).toBe(false)
  }
  expect(
    admits([drawing({ lookup: { a: '<svg/>' }, key: 'a', fallback: '' })]),
  ).toBe(false)
  // And an atlas cell it names is one the shard declares, in a lookup or a
  // choice as in a literal
  const rows = everyRow()
  for (const icon of [
    'kit:missing',
    { lookup: { a: 'kit:flame' }, key: 'a', fallback: 'kit:missing' },
    either('other:flame', ''),
  ]) {
    expect(errorsOf([...rows, drawing(icon)])).toContain(
      'ui finds icon names a declared atlas cell',
    )
  }
  expect(errorsOf([...rows, drawing('kit:flame')])).not.toContain(
    'ui finds icon names a declared atlas cell',
  )
})
