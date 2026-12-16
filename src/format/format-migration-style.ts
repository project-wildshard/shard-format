// oxlint-disable typescript/prefer-readonly-parameter-types, eslint/max-lines -- a step edits the shard it is handed, in place; the step, its legacy readers and its deprecations read as one
/**
 * HOST-AUDIT HA7 (G5, J486): one look style. A shard whose light model lives in a look section of its own (`look/toon`'s
 * `lighting`, `look/painted`'s `look.light`) or in a client page feature (`look.painterly`) gets the same model as
 * `look.style.lighting` on `look/look`: the engine preset the old section was, with the old section's numbers as the
 * preset's named params.
 *
 * It fills, never moves: the style is written only while `look/look` has none, and the old section stays until HA7's
 * delete step (D), so an engine that still reads it draws the same light. A same-version repair: it writes what format
 * 0.1.0.6 admits and runs on any file that still lacks the style. What the style has no field for (a toon look's fog
 * and shadow rig, a painted look's sky strips, a post-graph look's passes) stays where it is until the shard rebuilds.
 */
import { safeParse } from 'valibot'

import { fitsSourceBytes } from './format-migration-fit.ts'
import { LookStyleSchema } from './look-style.ts'

import type { FormatMigration, MigratingShard } from './format-migrations.ts'
import type { LookLighting, StyleParam } from './look-style.ts'

type JsonRecord = Record<string, unknown>

const CURRENT = '0.1.0.6'
const LOOK = 'look/look'
const RGB = 3
const PAIR = 2
const NONE = 0

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** One old field a preset param comes from: the param, the old field and, for a pair, its tuple length. */
type LegacyParam = readonly [string, string, number?]

/** A number, a pair or a triple of finite numbers, as a style param; anything else is left behind. */
function paramOf(value: unknown, arity: number): StyleParam | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }
  // Codex HA7 r2, r3: an old tuple decoded its first `arity` items and dropped the rest (numbers or not), so the param
  // keeps those
  const kept =
    Array.isArray(value) && value.length > arity
      ? value.slice(NONE, arity)
      : value
  if (
    Array.isArray(kept) &&
    (kept.length === PAIR || kept.length === RGB) &&
    kept.every(
      (part: unknown): boolean =>
        typeof part === 'number' && Number.isFinite(part),
    )
  ) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- checked just above: two or three finite numbers
    return kept.map(Number) as StyleParam
  }
  return undefined
}

/** The params a preset takes from an old section's fields: `[param, old field, tuple length]` (a colour when no
 * length is given). */
function paramsFrom(
  source: unknown,
  pairs: readonly LegacyParam[],
): Record<string, StyleParam> {
  const out: Record<string, StyleParam> = {}
  if (!isRecord(source)) {
    return out
  }
  for (const [param, field, arity = RGB] of pairs) {
    const value = paramOf(source[field], arity)
    if (value !== undefined) {
      out[param] = value
    }
  }
  return out
}

const TOON_PARAMS: readonly LegacyParam[] = [
  ['lift', 'uToonLift'],
  ['rim', 'uToonRim'],
  ['cloudShadow', 'uCloudShadow'],
  ['night', 'uToonNight'],
]
const PAINTED_PARAMS: readonly LegacyParam[] = [
  ['bounce', 'bounce'],
  ['bounceLift', 'bounceLift'],
  ['rim', 'rim'],
  ['floor', 'floor'],
  ['lift', 'lift'],
  ['rimBack', 'rimBack', PAIR],
  ['rimSide', 'rimSide', PAIR],
]
const PAINTERLY_PARAMS: readonly LegacyParam[] = [
  ['shade', 'shadeTint'],
  ['rim', 'rimColor'],
]

/** The client plan's `look.painterly` feature, when it has one. */
function painterlyFeature(
  shard: Readonly<MigratingShard>,
): JsonRecord | undefined {
  const plan = shard.sections.get('client/plan')
  const features = isRecord(plan) ? plan['features'] : undefined
  if (!Array.isArray(features)) {
    return undefined
  }
  return features.find(
    (row: unknown): row is JsonRecord =>
      isRecord(row) && row['kind'] === 'look.painterly',
  )
}

/** `look/painted`'s `look.light`, when it has one. */
function paintedLight(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const painted = shard.sections.get('look/painted')
  const look = isRecord(painted) ? painted['look'] : undefined
  const light = isRecord(look) ? look['light'] : undefined
  return isRecord(light) ? light : undefined
}

/** The light model an old look section or page feature says, as a preset with its params. */
function oldLighting(
  shard: Readonly<MigratingShard>,
): LookLighting | undefined {
  const toon = shard.sections.get('look/toon')
  if (isRecord(toon) && isRecord(toon['lighting'])) {
    return {
      preset: 'toon',
      params: paramsFrom(toon['lighting']['initial'], TOON_PARAMS),
    }
  }
  const light = paintedLight(shard)
  if (light !== undefined) {
    return { preset: 'painted', params: paramsFrom(light, PAINTED_PARAMS) }
  }
  const painterly = painterlyFeature(shard)
  if (painterly !== undefined) {
    return {
      preset: 'painterly',
      params: paramsFrom(painterly, PAINTERLY_PARAMS),
    }
  }
  return undefined
}

/** A preset with no params says none. */
function withoutEmptyParams(lighting: LookLighting): LookLighting {
  return 'preset' in lighting &&
    Object.keys(lighting.params ?? {}).length === NONE
    ? { preset: lighting.preset }
    : lighting
}

/** `look/look`'s look, when it has no style yet. */
function styleless(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  const section = shard.sections.get(LOOK)
  const look = isRecord(section) ? section['look'] : undefined
  return isRecord(look) && look['style'] === undefined ? look : undefined
}

/** Whether `look/look` with the style still fits the source byte cap. */
function styleFits(
  shard: Readonly<MigratingShard>,
  style: Readonly<JsonRecord>,
): boolean {
  const section = shard.sections.get(LOOK)
  const look = isRecord(section) ? section['look'] : undefined
  return (
    isRecord(section) &&
    isRecord(look) &&
    fitsSourceBytes(shard, LOOK, { ...section, look: { ...look, style } })
  )
}

/** The style to write: the old light model, when the format admits it. */
function styleFor(shard: Readonly<MigratingShard>): JsonRecord | undefined {
  if (styleless(shard) === undefined) {
    return undefined
  }
  const lighting = oldLighting(shard)
  if (lighting === undefined) {
    return undefined
  }
  const style = { lighting: withoutEmptyParams(lighting) }
  return safeParse(LookStyleSchema, style).success && styleFits(shard, style)
    ? style
    : undefined
}

/** HA7: a light model kept in an old look section or page feature becomes `look.style.lighting`. */
const lookStyle: FormatMigration = {
  id: 'ha7-look-style',
  to: CURRENT,
  touches: 'data',
  // Lane ha7-3: the engine reads the style now (the painterly preset, engine plan/ha7-2), so a fill can change look/look's
  // drawn light where the old row goes: the cook prepares again (was `[]` while no engine read it, Codex HA11 r2)
  affects: ['render'],
  apply: (shard: MigratingShard): void => {
    const look = styleless(shard)
    const style = styleFor(shard)
    if (look !== undefined && style !== undefined) {
      look['style'] = style
    }
  },
  repairs: (shard: MigratingShard): boolean => styleFor(shard) !== undefined,
}

/** A deprecated look word: where it is and whether a file carries it. */
interface StyleDeprecation {
  readonly id: string
  readonly path: string
  readonly since: string
  readonly replacement: string
  readonly migration: string | undefined
  readonly uses: (
    shard: Readonly<{ index: unknown; sections: ReadonlyMap<string, unknown> }>,
  ) => boolean
}

/** Whether the index names the named file `name`. */
function namesFile(index: unknown, name: string): boolean {
  const files = isRecord(index) ? index['files'] : undefined
  return (
    Array.isArray(files) &&
    files.some(
      (file: unknown): boolean => isRecord(file) && file['name'] === name,
    )
  )
}

/** HA7: the light models and look families the one style replaces (deleted at HA7's D step). */
const STYLE_DEPRECATIONS: readonly StyleDeprecation[] = [
  {
    id: 'look.toon-lighting',
    path: 'look/toon lighting (HOST-AUDIT HA7, G5)',
    since: CURRENT,
    replacement:
      'look/look look.style.lighting: the toon preset and its params',
    migration: 'ha7-look-style',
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
    migration: 'ha7-look-style',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const painted = shard.sections.get('look/painted')
      const look = isRecord(painted) ? painted['look'] : undefined
      return isRecord(look) && look['light'] !== undefined
    },
  },
  {
    id: 'look.painterly-page',
    path: 'client/plan feature look.painterly (HOST-AUDIT HA7, G5)',
    since: CURRENT,
    replacement:
      'look/look look.style.lighting: the painterly preset and its params',
    migration: 'ha7-look-style',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => {
      const plan = shard.sections.get('client/plan')
      const features = isRecord(plan) ? plan['features'] : undefined
      return (
        Array.isArray(features) &&
        features.some(
          (row: unknown): boolean =>
            isRecord(row) && row['kind'] === 'look.painterly',
        )
      )
    },
  },
  {
    id: 'look.post-graph-file',
    path: 'the look/post.json named post-graph look (HOST-AUDIT HA7, G5 and G27)',
    since: CURRENT,
    replacement:
      'look.style.chain with a lowered look.post graph pass, and look.painted for its painted world',
    migration: 'ha7-post',
    uses: (shard: Readonly<{ index: unknown }>): boolean =>
      namesFile(shard.index, 'look/post.json'),
  },
  {
    id: 'look.colour-functions',
    path: 'section look/colour-functions (HOST-AUDIT HA7, G5)',
    since: CURRENT,
    replacement:
      'a look.materials graph of the same id with its lowering (locals, layout)',
    migration: 'ha7-colour-functions',
    uses: (
      shard: Readonly<{ sections: ReadonlyMap<string, unknown> }>,
    ): boolean => shard.sections.has('look/colour-functions'),
  },
]

export { STYLE_DEPRECATIONS, lookStyle }
