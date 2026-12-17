// HOST-AUDIT HA19 (lane deletes-22, 0.120): the `quest.chapter` and `quest.kill-steps` hosts are deleted. No zone's
// plan names either: the quest table's `servers` row stands the reward chapter and the kill steps in the engine.
import { safeParse } from 'valibot'
import { expect, test } from 'vitest'

import { NativeAssemblySchema } from './nativeAssembly.ts'

const plan = (feature: object): object => ({
  kind: 'native-assembly',
  level: { speed: 1, ground: { size: 1, height: 0 } },
  terrain: { kind: 'flat' },
  navigation: 'shard',
  entries: {},
  features: [feature],
})

test('a quest.chapter row is refused', (): void => {
  const chapter = {
    host: 'quest.chapter',
    id: 'chapter',
    rows: { file: 'quests/chapter.json' },
    reward: 'reward',
  }
  expect(safeParse(NativeAssemblySchema, plan(chapter)).success).toBe(false)
})

test('a quest.kill-steps row is refused', (): void => {
  const kills = {
    host: 'quest.kill-steps',
    rows: { file: 'server/kill-steps.json' },
    counters: { file: 'quests/achievements.json' },
  }
  expect(safeParse(NativeAssemblySchema, plan(kills)).success).toBe(false)
})
