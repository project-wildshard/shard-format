/**
 * HOST-AUDIT HA16 (S19, S20, S38, G13): three page kinds that are one page's own motion and views in engine code.
 * Ambient life (`page.life`, `world.ambient-life` and their `actors/page-life.json`) and a quest page's per-frame views
 * (`quest.views`) split by what they are. Their per-frame presentation is a view program: a `view.program` client row
 * and the shard's own view module (SCRIPT-ABI v2, lane 3), on the draws, objects, values and cells their owners lend.
 * What is not presentation goes to its generic row: the creatures (foragers and flocks as combat targets, a timed
 * harvest, first sightings) to G8 population rows (HA15), and the quest's actors, achievement and live water level to
 * the quest table (HA19). Nothing the chain can write, so each is deprecated with no migration: the shard writes its
 * rows and module when it rebuilds (the Z step), and the D step deletes the kinds, the file family and their readers
 * once no kept upload names them.
 */
import { pageWord } from './scene-page-deprecations.ts'

/** HA16: the view-host words a shard no longer declares. */
const VIEW_HOST_DEPRECATIONS: readonly ReturnType<typeof pageWord>[] = [
  pageWord('views.ambient-life', {
    kinds: ['page.life', 'world.ambient-life'],
    files: ['actors/page-life.json'],
    row: 'HA16, S19, S38',
    replacement:
      'the motion: a view.program client row and the shard’s view module, moving the copies of a lent draw (batches) or lent objects (transforms); the creatures (targets, harvest, sightings): G8 population rows',
  }),
  pageWord('views.quest-views', {
    kinds: ['quest.views'],
    files: [],
    row: 'HA16, S20',
    replacement:
      'the presentation: a view.program client row and the shard’s view module over the values, objects, looks and cells its owners lend; the quest’s actors, achievement and water level: quest table rows',
  }),
]

export { VIEW_HOST_DEPRECATIONS }
