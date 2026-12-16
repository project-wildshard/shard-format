/**
 * HOST-AUDIT HA7 (G5, lane ha7-3): a colour function's home is a `look.materials` graph entry with its `lowering`, the
 * `locals` and `layout` that fix the program text a `look/colour-functions` entry lowered to. Its name is the material
 * host's (the declaration it replaces) and its input the graph's sole param, so the entry carries neither.
 */
import { array, maxLength, picklist, pipe, strictObject, string } from 'valibot'

import { parseColourFunction } from './colourFunction.ts'

import type { ColourFunctionRow } from './colourFunction.ts'
import type { GraphIr } from './materialGraph.ts'
import type { GenericSchema } from 'valibot'

/** How a lowered colour graph becomes program text: the nodes kept as locals, and the spacing. */
interface ColourLowering {
  readonly locals: readonly string[]
  readonly layout: 'compact' | 'lines' | 'spaced'
}

/** A graph material entry with a lowering. */
interface LoweredGraph {
  readonly graph: Readonly<GraphIr>
  readonly lowering: Readonly<ColourLowering>
}

/** The colour function's local cap (the section's). */
const LOCALS = 32

/** A lowering: at most 32 locals and the three layouts; each local is checked as the section's (`loweredColourFunction`). */
const LocalsSchema = pipe(array(string()), maxLength(LOCALS))
const ColourLoweringSchema: GenericSchema<ColourLowering, ColourLowering> =
  strictObject({
    locals: LocalsSchema,
    layout: picklist(['compact', 'lines', 'spaced']),
  })

/** A lowered look material as the colour function `name`: the row a `look/colour-functions` entry was. Throws where the
 * pair is no pure colour function (the section's own checks). */
function loweredColourFunction(
  entry: Readonly<LoweredGraph>,
  name: string,
): ColourFunctionRow {
  const [input = ''] = Object.keys(entry.graph.params ?? {})
  return parseColourFunction({
    name,
    input,
    locals: [...entry.lowering.locals],
    layout: entry.lowering.layout,
    graph: entry.graph,
  })
}

export type { ColourLowering, LoweredGraph }
export { ColourLoweringSchema, loweredColourFunction }
