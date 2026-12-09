/**
 * HOST-AUDIT HA7 (G5, G30): the graph IR's words for the one look style. A material graph writes a mask channel
 * (`surface['mask.<channel>']`) a post graph reads (`sceneMask`), and samples a declared world field (`worldField`).
 * The ops are part of the version 1 vocabulary (`materialGraph.ts` spreads them into `GRAPH_OPS`); this table stays
 * exported as the style subset. The look declares the channels it keeps and the fields it has (`look-style.ts`). Plain
 * data, no three.js.
 */
import type { GraphOpSpec } from './materialGraph.ts'

/** The mask channels a material writes and a post graph reads: one RGBA target. */
const GRAPH_MASK_CHANNELS: readonly ['ink', 'glow', 'id', 'wet'] = [
  'ink',
  'glow',
  'id',
  'wet',
]
/** A world field's id as a `worldField` node names it (`look.fields`). */
/** A field id matcher (a named type: isolated declarations need one). */
type FieldIdPattern = RegExp
const GRAPH_FIELD_ID: FieldIdPattern = /^[a-z][a-z0-9.-]{0,63}$/u

const NO_INPUTS = 0
const ONE_INPUT = 1
/** A mask tap: one read of the mask target. */
const MASK_TAP_COST = 4
/** A world field read: the world-to-cell transform and one read. */
const FIELD_COST = 6

/** The style ops: `sceneMask` (post, `name` the channel, at `screenUV` or a vec2) and `worldField` (`name` the field, a world x, z). */
const GRAPH_STYLE_OPS: Readonly<Record<string, GraphOpSpec>> = {
  sceneMask: {
    arity: [NO_INPUTS, ONE_INPUT],
    rule: 'sceneTap',
    cost: MASK_TAP_COST,
    type: 'float',
    places: ['post'],
  },
  worldField: {
    arity: [ONE_INPUT, ONE_INPUT],
    rule: 'field',
    cost: FIELD_COST,
    type: 'vec4',
    places: [
      'vertex',
      'outlineVertex',
      'fragment',
      'outline',
      'sun',
      'ambient',
      'grade',
    ],
  },
}

/** Whether `name` is a mask channel. */
function isMaskChannel(name: unknown): boolean {
  return (
    typeof name === 'string' &&
    GRAPH_MASK_CHANNELS.some((channel: string): boolean => channel === name)
  )
}

/** Whether `name` is a world field id. */
function isFieldId(name: unknown): name is string {
  return typeof name === 'string' && GRAPH_FIELD_ID.test(name)
}

export {
  GRAPH_FIELD_ID,
  GRAPH_MASK_CHANNELS,
  GRAPH_STYLE_OPS,
  isFieldId,
  isMaskChannel,
}
