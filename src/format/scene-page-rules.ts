// oxlint-disable typescript/prefer-readonly-parameter-types -- valibot's output rows have mutable types and nothing here writes them
/**
 * HOST-AUDIT HA12 and HA13 (G1): the cross-section half of the scene pages. A page's tags, shadow tags, scatter
 * avoidance and lamp tags are declared `world/tags` tags; a shadow proxy and a scatter model are `models/library`
 * models; a terrain material is a `look.materials` entry; a muted channel is a weather channel.
 */
import { safeParse } from 'valibot'

import { ModelLibrarySchema } from './model-library.ts'
import { PlaceTagsSchema } from './place-tags.ts'
import { readScenePages, scenePagesRules } from './scene-pages.ts'
import { weatherLookInputs } from './weather-climate.ts'

import type { Shardfile } from './shardSchema.ts'

const LOOK_PREFIX = 'weather.'
const SECTION = 'world/pages'

/** The declared `world/tags` tags, or undefined when this check holds no sections. */
function tagsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const parsed = safeParse(PlaceTagsSchema, sections.get('world/tags'))
  return new Set(
    parsed.success
      ? parsed.output.tags.map(
          (tag: Readonly<{ id: string }>): string => tag.id,
        )
      : [],
  )
}

/** The `models/library` model ids. */
function modelsOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> {
  const parsed = safeParse(ModelLibrarySchema, sections?.get('models/library'))
  return new Set(
    parsed.success
      ? parsed.output.models.map(
          (row: Readonly<{ id: string }>): string => row.id,
        )
      : [],
  )
}

/** The `world/scenes` step ids, or undefined when this check holds no sections. */
function scenesOf(
  sections: ReadonlyMap<string, unknown> | undefined,
): ReadonlySet<string> | undefined {
  if (sections === undefined) {
    return undefined
  }
  const scenes = sections.get('world/scenes')
  const steps =
    typeof scenes === 'object' && scenes !== null && 'steps' in scenes
      ? scenes.steps
      : undefined
  return new Set(
    Array.isArray(steps)
      ? steps.flatMap((step: unknown): string[] =>
          typeof step === 'object' &&
          step !== null &&
          'id' in step &&
          typeof step.id === 'string'
            ? [step.id]
            : [],
        )
      : [],
  )
}

/** HA12/HA13: the scene pages' errors, inside the section and across the file. */
function shardScenePagesRules(
  shard: Shardfile,
  sections: ReadonlyMap<string, unknown> | undefined,
): string[] {
  const raw = sections?.get(SECTION)
  if (raw === undefined) {
    return []
  }
  const section = readScenePages(raw)
  if (section === undefined) {
    return [`${SECTION} parses`]
  }
  return scenePagesRules(section, {
    tags: tagsOf(sections),
    models: modelsOf(sections),
    materials: new Set(Object.keys(shard.look.materials)),
    scenes: scenesOf(sections),
    channels: new Set(
      weatherLookInputs(shard.rows.weather).map((input: string): string =>
        input.slice(LOOK_PREFIX.length),
      ),
    ),
  })
}

export { shardScenePagesRules }
