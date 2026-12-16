/**
 * HOST-AUDIT HA21 (S45, S52): page kinds that are platform services, not zone content. A zone's own save list
 * (`state.adventure` and its `quests/persistence.json`) is the platform's save (`state/state`, with a fight's record in
 * its encounter's `persist`); a debug handle was the engine's dev tools (`debug.expose` is deleted, lane gaps-2). Their data has no row to move
 * to, so each is deprecated with no migration: the shard drops it when it rebuilds (Z), and the D step deletes the
 * kinds, the file and their readers.
 */
import { pageWord } from './scene-page-deprecations.ts'

/** HA21: the platform-service words a shard no longer declares. */
const PLATFORM_SERVICE_DEPRECATIONS: readonly ReturnType<typeof pageWord>[] = [
  pageWord('saves.zone-lists', {
    kinds: ['state.adventure'],
    files: ['quests/persistence.json'],
    row: 'HA21, S45',
    replacement:
      'state/state rows (the platform save: shared and player fields); a fight’s record is its combat/encounters row’s persist',
  }),
]

export { PLATFORM_SERVICE_DEPRECATIONS }
