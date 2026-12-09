import { expect, test } from 'vitest'

import { spawnCopyErrors } from './spawn-copies.ts'

test('a spawn id that is a counted row’s copy is a duplicate id (Codex HA17 r2)', (): void => {
  const herd = { id: 'herd', count: { max: 3 } }
  expect(spawnCopyErrors([herd, { id: 'herd.4' }])).toEqual([])
  expect(spawnCopyErrors([herd, { id: 'herd.3' }])).toEqual([
    'unique spawn ids',
  ])
  expect(spawnCopyErrors([{ id: 'herd' }, { id: 'herd.2' }])).toEqual([])
})
