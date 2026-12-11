/* oxlint-disable curly, import/group-exports, typescript/explicit-function-return-type -- verbatim port of the engine's law (SDK-SPLIT SP4); golden vectors pin it, so it keeps the engine's form */
/** SDK-SPLIT SP4f1 (Q35): moved from engine `shared/host/headlessSections.ts`; the build and the headless worker read one list. */
import { parsePlatformDataSection } from './platformDataSections.ts'

/** One defining context catalogue for author-build intake and worker transport. */
export const HEADLESS_CONTEXT_SECTIONS = [
  'view/modules',
  'sim/modules',
  'sim/scripts',
  'actors/spawn-scripts',
  'actors/return-scripts',
  'actors/moves',
  'actors/strikes',
  'world/targets',
  // Races and personal vehicle locks need their docks in the worker too.
  'world/vehicles',
  // HOST-AUDIT HA8: tagged rows are revalidated in the worker against their declared tags.
  'world/tags',
  'sim/runtime-plan',
  'sim/bodies',
  // The offline simulation reads the ordinary portal ride from this plan.
  'client/plan',
  // SHARD-COMPAT HS6: the server reads its feature rows (the portal ride among them) from its own plan only.
  'server/plan',
  // WASM-HOST H18: what the sim reads of a body or a slot, which the server runs as project modules.
  'sim/reads',
  // HOST-AUDIT Wave 3: what a data cell's creatures, fights and players read from these sections, so the check's report
  // world and a production data cell stand what a native world stands from its product. An encounter's respawn post.
  'world/waypoints',
  // The scene pages (a spawn's world, a quest's world, the senses' cover, an arena, a mount's indoors).
  'world/pages',
  // HOST-AUDIT HA20: the world's senses (cover, noise, ambush).
  'actors/senses',
  // HOST-AUDIT HA30: the levels the player's XP owner reads.
  'player/levels',
  // HOST-AUDIT HA11, HA15: placed library rows (their colliders, a camp's tagged shelter).
  'models/library',
  'world/scenes',
] as const

/** Explicit admitted decision/move context crossing the worker boundary; no ABI is inferred from bytes. */
export function headlessSections(
  input?: ReadonlyMap<string, unknown>,
): Map<string, unknown> {
  const sections = new Map<string, unknown>()
  for (const name of HEADLESS_CONTEXT_SECTIONS) {
    if (input?.has(name) === true)
      sections.set(name, parsePlatformDataSection(name, input.get(name)))
  }
  return sections
}

/** What a shard product lends this list: its sections by name (the engine's `ShardProduct`, structurally). */
export interface HeadlessSectionSource {
  readonly has: (name: string) => boolean
  readonly section: (name: string) => unknown
}

/** Forward the complete verified native context, including targets and plan selection. */
export function productHeadlessSections(
  product: HeadlessSectionSource,
): Map<string, unknown> {
  return headlessSections(
    new Map(
      HEADLESS_CONTEXT_SECTIONS.filter(name => product.has(name)).map(name => [
        name,
        product.section(name),
      ]),
    ),
  )
}
