import { expect, test } from 'vitest'

import { PLATFORM_FILE_FAMILIES } from './platformFileFamilies.ts'

// FORMAT-PRUNE FP28 (G1004): about ten file families are exact documents of one shard (quests/trader, mill-door and
// lanterns, directors/main, the weather files, world/dressing-pages/0, the island plans, people/cards,
// world/building-life). Each stays until its shard moves (OF22e, OF23, OF24), then goes at zero users through FE7.
// No new one-user family: the count only falls. A family a second shard needs raises it in the same commit, naming
// both users.
// HOST-AUDIT HA14 (G7) raised it by the held-document family `items/held/<class>/`, one entry per class (bow, firearm,
// blade, polearm, grapple), generic for every shard's items (two shards' held weapons first); the five one-shard
// weapons/*.json files it replaces go at HA14's D step, and the count falls back.
const FAMILIES_AT_MOST = 99

test('FP28: no new file family without a second user; the count only falls', (): void => {
  expect(PLATFORM_FILE_FAMILIES.length).toBeLessThanOrEqual(FAMILIES_AT_MOST)
})
