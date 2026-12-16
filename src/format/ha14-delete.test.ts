// HOST-AUDIT HA14 (G7), the delete: Nalati's arsenal is `combat/items` `arms` over `items/held/<class>/` documents, so
// the one-zone `held/slots.json` and the four `weapons/*` documents are no longer admitted. Each held class's document
// is checked by its class's schema, not by a one-zone file's name.
import { describe, expect, it } from 'vitest'

import { PLATFORM_DATA_SECTIONS } from './platformDataSections.ts'
import { platformFileFamily } from './platformFileFamilies.ts'
import { registeredJsonContract } from './registeredJson.ts'

const GONE: readonly (readonly [string, string])[] = [
  [
    'weapons/bow-page.json',
    '@wildshard/format/weaponProfiles#HeldBowFileSchema',
  ],
  [
    'weapons/rifle-page.json',
    '@wildshard/format/weaponProfiles#HeldFirearmPageSchema',
  ],
  [
    'weapons/sabre.json',
    '@wildshard/format/heldWeaponDocuments#BladeDocumentSchema',
  ],
  [
    'weapons/spear.json',
    '@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema',
  ],
  [
    'held/slots.json',
    '@wildshard/format/heldWeaponDocuments#HeldSlotsDocumentSchema',
  ],
  // Lane ha14-2: Nine's jian row (the grapple class owns its schema)
  [
    'weapons/jian-row.json',
    '@wildshard/format/heldJianDocument#HeldJianDocumentSchema',
  ],
  // Lane ha14-3: Nine's held card book (the catalogue's held row carries it)
  ['models/held-cards.json', '@wildshard/format/heldArms#HeldGraphCardsSchema'],
]

describe('HA14 delete: Nalati’s one-zone weapon files', (): void => {
  it('admits none of the five names', (): void => {
    for (const [name, source] of GONE) {
      expect(platformFileFamily(name, source), name).toBeUndefined()
      expect(registeredJsonContract(name), name).toBeUndefined()
    }
  })

  it('checks each held class document by its class schema', (): void => {
    for (const [name, source] of [
      ['items/held/bow/bow.json', GONE[0]?.[1]],
      [
        'items/held/firearm/rifle.json',
        '@wildshard/format/heldClassDocuments#HeldFirearmDocumentSchema',
      ],
      ['items/held/blade/sabre.json', GONE[2]?.[1]],
      ['items/held/polearm/spear.json', GONE[3]?.[1]],
    ] as const) {
      expect(platformFileFamily(name, source)?.source, name).toBe(source)
      expect(registeredJsonContract(name)?.source, name).toBe(source)
    }
  })
})

describe('HA14-2 delete: Pine’s held sections', (): void => {
  it('admits no held/equipment, held/gear or held/loadout section', (): void => {
    for (const name of ['held/equipment', 'held/gear', 'held/loadout']) {
      expect(Object.hasOwn(PLATFORM_DATA_SECTIONS, name), name).toBe(false)
    }
  })
})
