// HOST-AUDIT HA14 (G7), lane ha14-2: Pine's and Nine's held names get homes in the item classes. The crossbow's launcher
// rows are the `launcher` class, the lever's cartridge rows a `firearm` form, the grapple has a schema of its own, the
// Explorer's held gear cards ride the catalogue's `equipment` row, and the ranged loadout is the items' `loadout.ranged`.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

import { ExplorerCatalogueSchema } from './explorerCatalogue.ts'
import { heldClassOf } from './item-template.ts'
import { parseItems } from './items.ts'
import { platformFileFamily } from './platformFileFamilies.ts'
import {
  registeredJsonContract,
  validateRegisteredJson,
} from './registeredJson.ts'

const CLASSES: readonly (readonly [string, string])[] = [
  [
    'items/held/launcher/crossbow.json',
    '@wildshard/format/heldClassDocuments#HeldLauncherDocumentSchema',
  ],
  [
    'items/held/firearm/lever.json',
    '@wildshard/format/heldClassDocuments#HeldFirearmDocumentSchema',
  ],
  [
    'items/held/grapple/fei-zhua.json',
    '@wildshard/format/heldGrappleDocument#HeldGrappleDocumentSchema',
  ],
]

describe('HA14-2: held class homes', () => {
  it('names the launcher a held class', () => {
    expect(heldClassOf('items/held/launcher/crossbow.json')).toBe('launcher')
    expect(heldClassOf('items/held/crossbow/crossbow.json')).toBeUndefined()
  })

  it('checks launcher, firearm and grapple documents by their own class schemas', () => {
    for (const [name, source] of CLASSES) {
      expect(registeredJsonContract(name)?.source, name).toBe(source)
      expect(platformFileFamily(name, source)?.source, name).toBe(source)
    }
  })

  it('refuses a launcher document without its rows', () => {
    expect(() => {
      validateRegisteredJson('items/held/launcher/crossbow.json', {
        tuning: {},
      })
    }).toThrow(v.ValiError)
  })

  it('keeps the old names while their zones still ship them', () => {
    expect(registeredJsonContract('weapons/jian-row.json')?.source).toBe(
      '@wildshard/format/heldJianDocument#HeldJianDocumentSchema',
    )
  })
})

const GEAR = { slug: 'shard', cards: [], variantOrder: [], models: [] }
const RANGED = {
  pouch: { kinds: ['iron'], fallback: 'iron', capacity: 30 },
  persistence: {
    key: 'loadout',
    version: 1,
    state: 'shard.loadout',
    firearm: 'rounds',
    bow: 'arrows',
    interval: 2,
  },
  launcher: { item: 'weapon.crossbow', slot: 'declared.weapon.crossbow' },
  firearm: { slot: 'declared.weapon.lever', owned: 'lever', ammo: 'cartridge' },
  bow: {
    slot: 'declared.weapon.longbow',
    owned: 'longbow',
    legacyItem: 'longbow',
    ammo: 'arrow',
    grantToast: 'Bow',
  },
  tints: {},
  parked: { name: 'parked', y: -500, materialPrefix: 'bolt-' },
  audio: {
    echoVoice: 'e',
    impactVoice: 'i',
    impact: 'i',
    prewarm: ['i'],
    cycleCue: 'cue.cycle',
    roundCue: 'cue.round',
    owner: 'sfx',
    surfaces: ['rock'],
    probe: 0.4,
  },
  input: {
    id: 'bolts',
    action: 'bolt.cycle',
    key: 'KeyB',
    label: 'Bolts',
    icon: '<svg/>',
  },
  text: { selected: 's', spent: 's', recovered: 'r', broken: 'b' },
  debug: { loadout: 'loadout', firearm: 'lever', bow: 'longbow' },
  development: {
    firearm: ['lever'],
    bow: ['longbow'],
    launcher: ['crossbow'],
    ammunition: ['iron'],
    grant: 10,
  },
}
/** An items section with no rows and the given loadout part. */
const items = (ranged: unknown): unknown => ({
  version: 1,
  rows: [],
  contexts: [],
  loadout: { primary: null, secondary: null, tools: [], ranged },
})

describe('HA14-2: gear and loadout parts', () => {
  it('admits the held gear cards on the catalogue equipment row', () => {
    const catalogue = v.parse(ExplorerCatalogueSchema, {
      version: 1,
      entries: [{ kind: 'equipment', gear: GEAR }],
    })
    expect(catalogue.entries[0]).toMatchObject({
      kind: 'equipment',
      gear: { slug: 'shard' },
    })
  })

  it('admits a ranged loadout on the items loadout', () => {
    expect(parseItems(items(RANGED)).loadout.ranged?.launcher.slot).toBe(
      'declared.weapon.crossbow',
    )
    expect(() => parseItems(items({ ...RANGED, pouch: undefined }))).toThrow(
      v.ValiError,
    )
  })
})
