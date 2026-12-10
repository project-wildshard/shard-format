/**
 * HOST-AUDIT HA7 (G5, J486; 0.110): a toon look's light may leave `look/toon` for the `look/look` style. A toon look
 * that names no `lighting` takes `style.lighting`'s `toon` preset (its `lift`, `rim`, `cloudShadow` and `night`; the
 * engine keeps the sea level and cloud clock), admitted under an engine id. The held arms' look and a `streamed-cover`
 * stage that name none follow the look's: its own when it names one, else the preset. These rules hold that the light
 * they read is there.
 */
import { HEADLESS_CONTEXT_SECTIONS } from './headless-sections.ts'

const PLANS = ['client/plan', 'server/plan'] as const
const FOLLOW =
  'so look/toon names one or look/look style.lighting is the toon preset'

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

/** The `streamed-cover` stages of a plan's `world.assembly` features that name no lighting, by stage id. */
function unlitCovers(plan: unknown): string[] {
  return itemsOf(fieldOf(plan, 'features'))
    .filter(
      (feature: unknown): boolean =>
        fieldOf(feature, 'kind') === 'world.assembly',
    )
    .flatMap((feature: unknown): readonly unknown[] =>
      itemsOf(fieldOf(fieldOf(feature, 'rows'), 'stages')),
    )
    .filter(
      (stage: unknown): boolean =>
        fieldOf(stage, 'kind') === 'streamed-cover' &&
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

/** HA7: a toon look naming no lighting has the style's toon preset; held arms and covers naming none have a look's. */
export function toonLightingRules(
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
