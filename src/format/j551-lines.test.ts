import { expect, test } from 'vitest'

import { coarseLibraryModel } from './coarse-library.ts'
import { CONTENT_CAPS, CONTENT_MB } from './contentBounds.ts'

// Meta ZONE-SIZE-LIMITS D3 (Jake, 2026-11-30, the Mossgate Check Lines board): the far target
// Two MB and the library 28 MB; a texture shared by several tiles loads once with the library, so a coarse tile may name a
// Library image, never a library model.

test('the meta ZONE-SIZE-LIMITS D3 lines', (): void => {
  // Meta ZONE-SIZE-LIMITS D5: the fine-tile download line is 720 kB and the coarse 240 kB
  expect(CONTENT_CAPS.l0.compressed).toBe(0.72 * CONTENT_MB)
  expect(CONTENT_CAPS.l1.compressed).toBe(0.24 * CONTENT_MB)
  expect(CONTENT_CAPS.far.resident).toBe(2 * CONTENT_MB)
  expect(CONTENT_CAPS.library.resident).toBe(28 * CONTENT_MB)
})

test('a coarse tile may share a library image, not a library model', (): void => {
  const kinds = new Map([
    ['img', 'image'],
    ['tex', 'ktx2'],
    ['glb', 'glb'],
    ['own', 'image'],
  ])
  const library = new Set(['img', 'tex', 'glb'])
  const kindOf = (ref: string): string | undefined => kinds.get(ref)
  expect(coarseLibraryModel(['own', 'img', 'tex'], library, kindOf)).toBe(false)
  expect(coarseLibraryModel(['own', 'glb'], library, kindOf)).toBe(true)
  expect(coarseLibraryModel(['missing'], new Set(['missing']), kindOf)).toBe(
    true,
  )
})
