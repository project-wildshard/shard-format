/** HOST-AUDIT HA24: the row that removes each one-user name, read by `ha24-report.ts`. */
type Field = 'families' | 'hosts' | 'kinds' | 'sections'
const KEEP = 'KEEP?'
const UNKNOWN = 'no row'
const FIRST = 0
/**
 * The rows that remove each one-user name (shard-format docs/ONE-WAY.md "What removes them", from meta HOST-AUDIT and
 * its SILLY-LIST). A family is named by a file it admits, without `.json`.
 */
const ROWS: Readonly<Record<string, readonly string[]>> = {
  HA6: ['section:look/keyed-sky'],
  HA7: [
    'kind:look.painterly',
    'section:look/toon',
    'section:look/colour-functions',
    'family:look/post',
  ],
  HA9: [
    'family:world/weather-fx',
    'family:world/rain',
    'family:world/weather-observations',
  ],
  HA10: ['family:world/water'],
  HA11: [
    'section:models/island-library',
    'section:collections/displays',
    'family:models/fixed-geometry',
    'family:people/cards',
    'family:models/cover-phone',
    'family:models/cover-desktop',
    'family:models/gear-book',
    'family:models/shape-book',
    'family:models/cloud-specimen',
    'family:look/cover-appearance',
    'family:geometry/fixed-kits',
  ],
  HA12: [
    'kind:world.forest-page',
    'section:world/physics',
    'family:world/forest-page',
    'family:world/floor',
    'family:world/building-sites',
    'family:world/crag-cave',
    'family:world/cave-interior',
    'family:data/physics.generated',
  ],
  HA13: [
    'kind:world.dressing',
    'kind:world.baked',
    'kind:world.meadow',
    'kind:world.bind-sets',
    'kind:world.movers',
    'family:world/dressing-pages/0',
    'family:world/dressing-pages/1',
    'family:world/dressing-phone',
    'family:world/dressing-desktop',
    'family:world/island/plan-phone',
    'family:world/building-life',
    'family:world/cover-composition',
    'family:world/meadow',
  ],
  HA14: [
    'kind:held.ranged-page',
    'section:held/equipment',
    'section:held/gear',
    'section:held/loadout',
    'section:held/melee',
    'family:weapons/bow-page',
    'family:weapons/rifle-page',
    'family:weapons/sabre',
    'family:weapons/spear',
    'family:held/slots',
    'family:weapons/jian-row',
    'family:models/held-cards',
    'family:client/ranged-page',
  ],
  HA15: [
    'kind:population.wildlife',
    'family:actors/roster',
    'family:actors/elites',
    'family:actors/shelter',
    'family:actors/sheep',
    'family:actors/wildlife',
    'family:sim/population-metadata',
    'family:look/creature-looks',
    'family:poses/monkey',
    'family:sim/enemy-placement',
    'family:sim/returns',
  ],
  HA16: ['kind:page.life', 'kind:quest.views', 'kind:world.ambient-life'],
  HA17: [
    'host:riding.roster',
    'host:riding.trample',
    'host:riding.environment',
    'host:riding.groups',
    'host:riding.elites',
    'host:riding.hunt',
    'host:riding.mounted',
    'host:riding.elites-ready',
    'kind:riding.session',
    'kind:taming.entry',
    'section:server/riding',
    'family:riding/session',
    'family:riding/mounted-figure',
    'family:sim/taming-poses',
  ],
  HA18: [
    'host:boss.arena',
    'host:boss.open-arena',
    'host:boss.ground',
    'host:encounter.patrol',
    'section:server/patrol',
    'kind:arena-room.entry',
    'kind:timed.encounters',
    'kind:elite.construct',
    'kind:elite.entry',
    'family:combat/room-entry',
    'family:combat/titan-fight',
    'family:combat/titan-geometry',
    'family:combat/timed-encounters',
    'family:combat/roaming',
    'family:quests/wake-boss',
  ],
  HA19: [
    'host:quest.chapter',
    'host:quest.kill-steps',
    'host:quest.body-scripts',
    'kind:quest.spawns',
    'kind:quest.chapter-view',
    'kind:quest.continuation',
    'kind:quest.reference',
    'kind:quest.world',
    'kind:bag.finds',
    'family:quests/runtime',
    'family:quests/forest-story',
    'family:quests/native-spots',
    'family:quests/contracts',
    'family:quests/discovery',
    'family:quests/hints',
    'family:quests/interaction-source',
    'family:quests/carried',
    'family:quests/chapters',
    'family:quests/content',
    'family:quests/finds',
  ],
  HA20: ['kind:stealth.entry', 'section:player/stealth'],
  'HA21/HA29': ['kind:state.adventure'],
  HA30: ['kind:held.cosmetics'],
  'HA4 (no SILLY-LIST row)': ['family:audio/scene', 'family:world/casts'],
  // Generic in shape with one user today (SILLY-LIST "Checked and found generic"; `world/tags` is G12, HA8, additive).
  [KEEP]: [
    'section:world/tags',
    'kind:portal.ride',
    'kind:fx.trail',
    'section:sim/bodies',
    'section:sim/reads',
    'section:world/vehicles',
  ],
}

/** A table name as it is matched: a family pattern is tested on its rows' file names, every other name is equal. */
function named(field: Field, name: string, entry: string): boolean {
  const [kind, value = ''] = entry.split(':')
  if (kind !== field.replace(/s$/u, '').replace(/^familie$/u, 'family')) {
    return false
  }
  return field === 'families'
    ? new RegExp(name, 'u').test(`${value}.json`)
    : name === value
}
/** The HOST-AUDIT row that removes a one-user name, `KEEP?` for a KEEP candidate, or `no row`. */
function rowOf(field: Field, name: string): string {
  const found = Object.entries(ROWS).find(
    ([, entries]: readonly [string, readonly string[]]): boolean =>
      entries.some((entry: string): boolean => named(field, name, entry)),
  )
  return found?.[FIRST] ?? UNKNOWN
}

export { KEEP, ROWS, rowOf }
export type { Field }
