/**
 * HOST-AUDIT HA7 (G5, J486; 0.110): a toon look's light may leave `look/toon` for the `look/look` style. A toon look
 * that names no `lighting` takes `style.lighting`'s `toon` preset (its `lift`, `rim`, `cloudShadow` and `night`; the
 * engine keeps the sea level and cloud clock), admitted under an engine id. The held arms' look and a `streamed-cover`
 * stage that name none follow the look's: its own when it names one, else the preset. These rules hold that the light
 * they read is there, that the preset's params have their shapes, and that no authored id takes the engine's.
 */
import { HEADLESS_CONTEXT_SECTIONS } from './headless-sections.ts'

const PLANS = ['client/plan', 'server/plan'] as const
const FOLLOW =
  'so look/toon names one or look/look style.lighting is the toon preset'
/** The ids the engine admits a style's presets under (`look.style.toon:<slug>`): no authored row may take one. */
const RESERVED = 'look.style.'
const RGB = 3
/** The toon preset's params: a colour (three numbers) or one number. */
const TOON_PARAMS: Readonly<Record<string, 'colour' | 'number'>> = {
  lift: 'colour',
  rim: 'colour',
  cloudShadow: 'number',
  night: 'number',
}

/** A plain object's field, when the value is one and has it. */
function fieldOf(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  return new Map(Object.entries(value)).get(key)
}

/** A JSON list's items, or none. */
function itemsOf(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : []
}

/** The `streamed-cover` stages of a plan's `world.assembly` features. */
function coverStages(plan: unknown): readonly unknown[] {
  return itemsOf(fieldOf(plan, 'features'))
    .filter(
      (feature: unknown): boolean =>
        fieldOf(feature, 'kind') === 'world.assembly',
    )
    .flatMap((feature: unknown): readonly unknown[] =>
      itemsOf(fieldOf(fieldOf(feature, 'rows'), 'stages')),
    )
    .filter(
      (stage: unknown): boolean => fieldOf(stage, 'kind') === 'streamed-cover',
    )
}

/** The covers of a plan that name no lighting, by stage id. */
function unlitCovers(plan: unknown): string[] {
  return coverStages(plan)
    .filter(
      (stage: unknown): boolean =>
        fieldOf(fieldOf(stage, 'rows'), 'lighting') === undefined,
    )
    .map((stage: unknown): string => String(fieldOf(stage, 'id')))
}

/** Whether the sections are the headless worker's projection: its plans without the look they follow, which the
 *  full shard was judged with (Codex HA7 r1). */
function headless(sections: ReadonlyMap<string, unknown>): boolean {
  const context = new Set<string>(HEADLESS_CONTEXT_SECTIONS)
  return [...sections.keys()].every((name: string): boolean =>
    context.has(name),
  )
}

/** The held arms and covers that name no lighting, when there is no look light for them to follow. */
function followerErrors(
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  if (sections === undefined || headless(sections)) {
    return []
  }
  const arms = fieldOf(sections.get('held/arms'), 'look')
  const unlitArms =
    arms !== undefined && fieldOf(arms, 'lighting') === undefined
  return [
    ...(unlitArms ? [`held/arms look names no lighting, ${FOLLOW}`] : []),
    ...PLANS.flatMap((plan: string): string[] =>
      unlitCovers(sections.get(plan)).map(
        (id: string): string =>
          `${plan} world.assembly stage ${id} names no lighting, ${FOLLOW}`,
      ),
    ),
  ]
}

/** Every authored toon lighting id: look/toon's, the held arms', each cover's (Codex HA7 r2). */
function authoredIds(
  sections: ReadonlyMap<string, unknown> | undefined,
): [string, unknown][] {
  const arms = fieldOf(sections?.get('held/arms'), 'look')
  const ids: [string, unknown][] = [
    [
      'look/toon lighting',
      fieldOf(fieldOf(sections?.get('look/toon'), 'lighting'), 'id'),
    ],
    ['held/arms look lighting', fieldOf(fieldOf(arms, 'lighting'), 'id')],
  ]
  for (const plan of PLANS) {
    for (const stage of coverStages(sections?.get(plan))) {
      ids.push([
        `${plan} world.assembly stage ${String(fieldOf(stage, 'id'))} lighting`,
        fieldOf(fieldOf(stage, 'rows'), 'lighting'),
      ])
    }
  }
  return ids
}

/** An authored toon lighting id that takes one the engine admits a preset under. */
function reservedErrors(
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  return authoredIds(sections)
    .filter(
      ([, id]: readonly [string, unknown]): boolean =>
        typeof id === 'string' && id.startsWith(RESERVED),
    )
    .map(
      ([where]: readonly [string, unknown]): string =>
        `${where} takes an id under ${RESERVED}, which the engine keeps for style presets`,
    )
}

/** Whether a value is one finite number. */
function finite(part: unknown): boolean {
  return typeof part === 'number' && Number.isFinite(part)
}

/** Whether a toon param has its shape: three finite numbers for a colour, one for a number. */
function shaped(value: unknown, kind: 'colour' | 'number'): boolean {
  return kind === 'number'
    ? finite(value)
    : Array.isArray(value) &&
        value.length === RGB &&
        value.every((part: unknown): boolean => finite(part))
}

/** The toon preset's params that lack their shape (Codex HA7 r2: a wrong one drew as nothing). */
function paramErrors(lighting: unknown): string[] {
  if (fieldOf(lighting, 'preset') !== 'toon') {
    return []
  }
  const params = fieldOf(lighting, 'params')
  return Object.entries(TOON_PARAMS)
    .filter(([name, kind]: readonly [string, 'colour' | 'number']): boolean => {
      const value = fieldOf(params, name)
      return value !== undefined && !shaped(value, kind)
    })
    .map(
      ([name, kind]: readonly [string, 'colour' | 'number']): string =>
        `look/look style.lighting toon param ${name} is ${kind === 'colour' ? 'three numbers' : 'a number'}`,
    )
}

/** Whether the toon look leaves its light with nothing to follow. */
function lightErrors(
  sections: ReadonlyMap<string, unknown> | undefined,
  lighting: unknown,
): string[] {
  const toon = sections?.get('look/toon')
  const preset = fieldOf(lighting, 'preset') === 'toon'
  const named = fieldOf(toon, 'lighting') !== undefined
  if (named || preset) {
    return []
  }
  return [
    ...(toon === undefined
      ? []
      : [
          'look/toon names no lighting, so look/look style.lighting is the toon preset',
        ]),
    ...followerErrors(sections),
  ]
}

/** HA7: a toon look naming no lighting has the style's toon preset; held arms and covers naming none have a look's. */
export function toonLightingRules(
  sections: ReadonlyMap<string, unknown> | undefined,
  lighting: unknown,
): string[] {
  return [
    ...lightErrors(sections, lighting),
    ...reservedErrors(sections),
    ...paramErrors(lighting),
  ]
}
