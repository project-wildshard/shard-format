/**
 * HOST-AUDIT HA14 and HA28 (G7, G25): what an icon field may name. Either one of the engine's own glyphs (the base set
 * every shard has, drawn in the engine's style) or a cell of an icon atlas the shard declares (`<atlas>:<cell>`, an
 * `icons` row in `ui/ui`). A shard's own pictures (a shell, a horse) are atlas cells, never engine names.
 *
 * Plain data, no engine.
 */
import { maxLength, picklist, pipe, regex, string, union } from 'valibot'

import type { GenericSchema } from 'valibot'

const MAX_REF = 129
/** The engine's base glyphs (its `IconId`): the ones every shard may name with no atlas. The last seven are the kit's
 *  generic item glyphs the engine draws for every shard (no zone's noun: the sdk's starter weapon, a hunt's drops, a
 *  lever-action, a rune, a rifle, a tusk), kept so a shard needs no atlas for them (HOST-AUDIT HA28, Waves 2 and 3). */
const ENGINE_GLYPHS = [
  'lock',
  'check',
  'poi',
  'you',
  'map',
  'pack',
  'star',
  'book',
  'heart',
  'pin',
  'laurel',
  'sword',
  'meat',
  'hide',
  'lever',
  'glyph',
  'rifle',
  'tusk',
] as const
type EngineGlyph = (typeof ENGINE_GLYPHS)[number]
/** A cell of a declared atlas, `<atlas id>:<cell id>`, or an engine glyph. */
type IconRef = string
const ATLAS_REF = /^[a-z][a-z0-9-]{0,63}:[a-z][a-z0-9.-]{0,63}$/u

const AtlasIconRefSchema: GenericSchema<string> = pipe(
  string(),
  maxLength(MAX_REF),
  regex(ATLAS_REF),
)
/** An atlas cell ref typed as one (`<atlas>:<cell>`), for icon lists whose other members are fixed names. */
type AtlasCell = `${string}:${string}`
const AtlasCellSchema: GenericSchema<AtlasCell> =
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the regex admits exactly `<atlas>:<cell>`; a pipe, unlike custom, keeps the JSON Schema projection
  AtlasIconRefSchema as GenericSchema<AtlasCell>
/** An icon field: an engine glyph or a declared atlas cell. */
const IconRefSchema: GenericSchema<IconRef> = union([
  picklist(ENGINE_GLYPHS),
  AtlasIconRefSchema,
])

/** The atlas and cell an icon ref names, or `undefined` for an engine glyph. */
function atlasCellOf(ref: string): { atlas: string; cell: string } | undefined {
  if (!ATLAS_REF.test(ref)) {
    return undefined
  }
  const [atlas = '', cell = ''] = ref.split(':')
  return { atlas, cell }
}

export { AtlasCellSchema, ENGINE_GLYPHS, IconRefSchema, atlasCellOf }
export type { AtlasCell, EngineGlyph, IconRef }
