/** HOST-AUDIT HA7: the look words the look style rows replace. Each is a deprecation: both validators warn on it and the corpus counts
 *  its kept users. The chain step that wrote the new shape went with the chain in 0.122.0. */

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A deprecated look word: where it is and whether a file carries it. */
interface StyleDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** HA7: the light models and look families the one style replaces (deleted at HA7's D step). */
const STYLE_DEPRECATIONS: readonly StyleDeprecation[] = [
  {
    id: 'look.toon-lighting',
    path: 'look/toon lighting (HOST-AUDIT HA7, G5)',
    since: CURRENT,
    replacement:
      'look/look look.style.lighting: the toon preset and its params',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const toon = shard.sections.get('look/toon')
      return isRecord(toon) && toon['lighting'] !== undefined
    },
  },
  {
    id: 'look.painted-light',
    path: 'look/painted look.light (HOST-AUDIT HA7, G5)',
    since: CURRENT,
    replacement:
      'look/look look.style.lighting: the painted preset and its params',
    migration: undefined,
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const painted = shard.sections.get('look/painted')
      const look = isRecord(painted) ? painted['look'] : undefined
      return isRecord(look) && look['light'] !== undefined
    },
  },
]

export { STYLE_DEPRECATIONS }
