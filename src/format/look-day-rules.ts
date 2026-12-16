/**
 * HOST-AUDIT HA6, HA7 (0.110): a look's day and light may leave its section. A toon look whose sky names no `day` or
 * no `cycleSeconds` draws its day from the first `world/days` row; a painted look with no `look.clock` runs the first
 * row's clock, and one with no `look.light` draws the `look/look` style's `painted` lighting preset. Each rule holds
 * that what the look reads instead is there, in the shape the engine draws, so admission refuses a look the engine
 * would refuse at load.
 */
import {
  finite,
  number,
  object,
  optional,
  pipe,
  safeParse,
  tuple,
} from 'valibot'

type JsonRecord = Record<string, unknown>

const NONE = 0
const FIRST = 0
/** The toon dome draws one object, its cloud puffs. */
const ONE_OBJECT = 1
/** A toon cloud puff's numbers (position, size, tint). */
const PUFF_NUMBERS = 7
const scalar = pipe(number(), finite())
const rgb = tuple([scalar, scalar, scalar])
const pair = tuple([scalar, scalar])
/** The painted light's params, as a `painted` lighting preset carries them (its GLSL names are the engine's own). */
const PaintedLightParams = object({
  bounce: rgb,
  bounceLift: scalar,
  rim: rgb,
  floor: rgb,
  rimBack: optional(pair),
  rimSide: optional(pair),
  lift: optional(rgb),
})

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A section's record under `key`, when there is one. */
function recordAt(value: unknown, key: string): JsonRecord | undefined {
  const inner = isRecord(value) ? value[key] : undefined
  return isRecord(inner) ? inner : undefined
}

/** The toon dome draws one placed, lit mesh of seven-number rows (its cloud puffs) and nothing more. */
function drawsPuffs(objects: unknown): boolean {
  if (!Array.isArray(objects) || objects.length !== ONE_OBJECT) {
    return false
  }
  const puffs: unknown = objects[FIRST]
  const placed = isRecord(puffs) ? puffs['placed'] : undefined
  return (
    isRecord(puffs) &&
    puffs['kind'] === 'mesh' &&
    puffs['lit'] === true &&
    Array.isArray(placed) &&
    placed.every(
      (place: unknown): boolean =>
        Array.isArray(place) && place.length === PUFF_NUMBERS,
    ) &&
    ['drift', 'phases', 'cycle', 'rise'].every(
      (key: string): boolean => puffs[key] === undefined,
    )
  )
}

/** The toon dome runs a phase clock (never frozen) with the row's sun and moon path, and draws its curves. */
function drawsToonDome(row: unknown): boolean {
  const sky = recordAt(row, 'sky')
  return (
    isRecord(row) &&
    row['units'] === 'phase' &&
    row['rate'] !== NONE &&
    recordAt(row, 'path')?.['moon'] !== undefined &&
    recordAt(sky, 'dome')?.['kind'] === 'toon' &&
    sky?.['curves'] !== undefined &&
    drawsPuffs(sky['objects'])
  )
}

/** The `look/look` style's lighting is the painted preset, its params the whole painted light. */
function drawsPaintedLight(lighting: unknown): boolean {
  return (
    isRecord(lighting) &&
    lighting['preset'] === 'painted' &&
    safeParse(PaintedLightParams, lighting['params']).success
  )
}

/** A toon look that names no `sky.day` or `sky.cycleSeconds` reads the first `world/days` row's toon sky. */
function toonDayRules(
  sections: ReadonlyMap<string, unknown> | undefined,
  days: readonly unknown[],
): string[] {
  const sky = recordAt(sections?.get('look/toon'), 'sky')
  if (sky === undefined || ('day' in sky && 'cycleSeconds' in sky)) {
    return []
  }
  return drawsToonDome(days[FIRST])
    ? []
    : [
        'look/toon names no sky.day or sky.cycleSeconds, so the first world/days row carries a toon sky with its curves, a running phase clock with a sun and moon path, and one placed, lit mesh of seven-number rows (its cloud puffs)',
      ]
}

/** A painted look with no `look.clock` runs the first `world/days` row; one with no `look.light` the painted preset. */
function paintedLookRules(
  sections: ReadonlyMap<string, unknown> | undefined,
  days: readonly unknown[],
  lighting?: unknown,
): string[] {
  const look = recordAt(sections?.get('look/painted'), 'look')
  if (look === undefined) {
    return []
  }
  return [
    ...(!('clock' in look) && days.length === NONE
      ? ['look/painted names no look.clock, so world/days has a row']
      : []),
    ...(!('light' in look) && !drawsPaintedLight(lighting)
      ? [
          "look/painted names no look.light, so look/look style.lighting is the painted preset with the light's params (bounce, bounceLift, rim, floor)",
        ]
      : []),
  ]
}

export { drawsToonDome, paintedLookRules, toonDayRules }
