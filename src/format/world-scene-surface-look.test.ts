import { safeParse } from 'valibot'
import { describe, expect, it } from 'vitest'

import { WorldSceneSurfaceSchema } from './worldSceneSurface.ts'

// HOST-AUDIT HA12: a surface mapped through a look sets plain properties on the look's own material (an alpha cut, its
// roughness, a depth offset), as a cover appearance's kinds do.
const surface = {
  id: 'cover.fern',
  kind: 'surface',
  properties: {},
  map: { appearance: 'look/cover-appearance.json', texture: 'fern' },
  look: 'cover',
}

describe('world scene surface look properties (HA12)', (): void => {
  it('admits the cover appearance properties', (): void => {
    const parsed = safeParse(WorldSceneSurfaceSchema, {
      ...surface,
      lookProperties: {
        alphaTest: 0.35,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      },
    })
    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.output.lookProperties?.alphaTest).toBe(0.35)
  })
  it('admits a surface with none', (): void => {
    expect(safeParse(WorldSceneSurfaceSchema, surface).success).toBe(true)
  })
  it('refuses a property it does not name, and an alpha cut past 1', (): void => {
    expect(
      safeParse(WorldSceneSurfaceSchema, {
        ...surface,
        lookProperties: { blending: 2 },
      }).success,
    ).toBe(false)
    expect(
      safeParse(WorldSceneSurfaceSchema, {
        ...surface,
        lookProperties: { alphaTest: 2 },
      }).success,
    ).toBe(false)
  })
})
