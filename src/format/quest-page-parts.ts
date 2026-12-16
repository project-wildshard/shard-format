// oxlint-disable typescript/prefer-readonly-parameter-types, unicorn/max-nested-calls -- valibot's output rows have mutable types and nothing here writes them; a valibot schema nests its pipes
import {
  array,
  check,
  exactOptional,
  literal,
  maxLength,
  minLength,
  pipe,
  strictObject,
  string,
} from 'valibot'

import { ChapterDirectorSchema } from './chapterDirector.ts'
import { QuestTraderSchema } from './namedJsonContracts.ts'
import { QuestPageInteractionsSchema } from './questInteractions.ts'
import { QuestInteractionSourceSchema } from './questInteractionSource.ts'
import {
  ChapterViewSchema,
  QuestPageCompositionSchema,
} from './questPageComposition.ts'
import {
  CarriedQuestSchema,
  QuestHintRowsSchema,
  QuestServiceActionsSchema,
} from './questSteps.ts'
import {
  AdventureContentSchema,
  ChapterStoryPresentationSchema,
  QuestStorySchema,
} from './questStory.ts'

import type { GenericSchema } from 'valibot'

const ONE = 1
const MAX_SMALL = 16
const MAX_ID = 128
const MAX_TEXT = 256

/** HOST-AUDIT HA19 (lane ha19-3, 0.117): a quest page's named files as quest table rows, one per file, each under an id
 *  and holding exactly what the file held, admitted by the file's own schema. The rows' words (owners, actions, flags,
 *  a stall's goods) are the zone's data; the table names none of them. In a module of their own, as the runtime parts are
 *  (`quest-runtime-parts.ts`), so the quest table names them without a cycle. */
const id = pipe(string(), minLength(ONE), maxLength(MAX_ID))

/** A stall's catalogue, the trader and the shop read it (the stall file's rows). */
interface QuestTableStall {
  id: string
  stall: unknown
}
const QuestTableStallSchema: GenericSchema<unknown, QuestTableStall> =
  strictObject({ id, stall: QuestTraderSchema })
/** A page's service actions, what each named service does (the services file's rows). */
interface QuestTableServices {
  id: string
  actions: unknown
}
const QuestTableServicesSchema: GenericSchema<unknown, QuestTableServices> =
  strictObject({ id, actions: QuestServiceActionsSchema })
/** A chapter's director, its caption, reward and timeline (the chapter director file's rows). */
interface QuestTableDirector {
  id: string
  director: unknown
}
const QuestTableDirectorSchema: GenericSchema<unknown, QuestTableDirector> =
  strictObject({ id, director: ChapterDirectorSchema })
/** A page's story, its quest and its chapters (the story file's rows). */
interface QuestTableStory {
  id: string
  story: unknown
}
const QuestTableStorySchema: GenericSchema<unknown, QuestTableStory> =
  strictObject({ id, story: QuestStorySchema })
/** A page interaction program, its actions, bindings and prompts over the page's lent owners (a page file's rows). */
interface QuestTablePageInteractions {
  id: string
  page: unknown
}
const QuestTablePageInteractionsSchema: GenericSchema<
  unknown,
  QuestTablePageInteractions
> = strictObject({ id, page: QuestPageInteractionsSchema })
/** HOST-AUDIT HA19 (lane quest-page, 0.118): what a page row's entry borrows and lends, so no plan row names the page or
 *  its spawns: the equipment owners it lends (ranged, animals, sounds), its placed figures, the places reference it
 *  publishes to, and the table spawns it draws on its animals and sounds, each under the owner id its moments carry. */
interface QuestTablePageEntry {
  equipment?: { ranged: string; animals: string; sounds: string }
  figures?: {
    file?: string
    draws: string
    catalogue?: string
    models?: string
  }
  reference?: string
  spawns?: { id: string; spawn: string }[]
  continuation?: true
  world?: { ambient?: string }
  referenceOwner?: true
}
const label = pipe(string(), minLength(ONE), maxLength(MAX_TEXT))
const QuestTablePageEntrySchema: GenericSchema<unknown, QuestTablePageEntry> =
  pipe(
    strictObject({
      equipment: exactOptional(
        strictObject({ ranged: id, animals: id, sounds: id }),
      ),
      // HA19 (lane dw-quests-2): figures with no `file` read the page row's own rows, as a composition row's do
      // zone-on (HA22 names with HA19 quests): the figures name their catalogue and model rows, as a composition row's do
      figures: exactOptional(
        strictObject({
          file: exactOptional(label),
          draws: id,
          catalogue: exactOptional(label),
          models: exactOptional(label),
        }),
      ),
      reference: exactOptional(id),
      // HA19 (lane dw-quest-rows, 0.120): the page stands its continuation, its quest world (with its ambient flock) and
      // the places reference it publishes to, as the plan rows of those kinds did
      continuation: exactOptional(literal(true)),
      world: exactOptional(strictObject({ ambient: exactOptional(id) })),
      referenceOwner: exactOptional(literal(true)),
      spawns: exactOptional(
        pipe(
          array(strictObject({ id, spawn: id })),
          minLength(ONE),
          maxLength(MAX_SMALL),
          check(
            (rows): boolean =>
              new Set(rows.map((row): string => row.id)).size === rows.length,
            'unique page spawn owners',
          ),
        ),
      ),
    }),
    check(
      (entry): boolean =>
        entry.spawns === undefined || entry.equipment !== undefined,
      'page spawns draw on its equipment',
    ),
    check(
      (entry): boolean =>
        entry.referenceOwner === undefined || entry.reference !== undefined,
      'a page owns the reference it publishes to',
    ),
  )
/** A quest page's composition rows (the page composition file's rows), which a `quest.composition` plan row names, or
 *  which install by themselves when the row carries its `entry` (0.118). */
interface QuestTablePage {
  id: string
  rows: unknown
  entry?: QuestTablePageEntry
}
const QuestTablePageSchema: GenericSchema<unknown, QuestTablePage> =
  strictObject({
    id,
    rows: QuestPageCompositionSchema,
    entry: exactOptional(QuestTablePageEntrySchema),
  })

// HOST-AUDIT HA19 (lane dw-quests, 0.118): the rest of a quest page's named files, one row each in the file's own schema
/** A page's interaction source, the interactables and their prompt spots (the assembly file's rows); the server
 *  composition reads its interactables by section path. */
interface QuestTableInteractionSource {
  id: string
  source: unknown
}
const QuestTableInteractionSourceSchema: GenericSchema<
  unknown,
  QuestTableInteractionSource
> = strictObject({ id, source: QuestInteractionSourceSchema })
/** A page's discovery list, its places and counted finds (the discovery file's rows). */
interface QuestTableDiscovery {
  id: string
  discovery: unknown
}
const QuestTableDiscoverySchema: GenericSchema<unknown, QuestTableDiscovery> =
  strictObject({ id, discovery: AdventureContentSchema })
/** A page's first hints, what it scans for and says (the hints file's rows). */
interface QuestTableHints {
  id: string
  hints: unknown
}
const QuestTableHintsSchema: GenericSchema<unknown, QuestTableHints> =
  strictObject({ id, hints: QuestHintRowsSchema })

// HOST-AUDIT HA19 (lane nal-quests, 0.118): a chapter view's three files, one row each in the file's own schema
/** The owners a chapter view borrows: its arena and fight rooms and its taming owner, as its plan row named them. */
interface QuestTableChapterEntry {
  arena: string
  fight: string
  taming?: string
}
const QuestTableChapterEntrySchema: GenericSchema<
  unknown,
  QuestTableChapterEntry
> = strictObject({ arena: id, fight: id, taming: exactOptional(id) })
/** A chapter view (the content file's rows): its speakers, places, program and view. The view's `story` names a
 *  `chapterStories` row and its `carried` a `carriedProps` row. It installs by itself with the owners its entry names. */
interface QuestTableChapterView {
  id: string
  view: unknown
  entry: QuestTableChapterEntry
}
const QuestTableChapterViewSchema: GenericSchema<
  unknown,
  QuestTableChapterView
> = strictObject({
  id,
  view: ChapterViewSchema,
  entry: QuestTableChapterEntrySchema,
})
/** A chapter view's presentation, its chapters, talks and rewards (the chapters file's rows). */
interface QuestTableChapterStory {
  id: string
  story: unknown
}
const QuestTableChapterStorySchema: GenericSchema<
  unknown,
  QuestTableChapterStory
> = strictObject({ id, story: ChapterStoryPresentationSchema })
/** A chapter view's carried prop, its model, program, home and goals (the carried file's rows). */
interface QuestTableCarried {
  id: string
  carried: unknown
}
const QuestTableCarriedSchema: GenericSchema<unknown, QuestTableCarried> =
  strictObject({ id, carried: CarriedQuestSchema })

export {
  QuestTableStallSchema,
  QuestTableServicesSchema,
  QuestTableDirectorSchema,
  QuestTableStorySchema,
  QuestTablePageInteractionsSchema,
  QuestTablePageEntrySchema,
  QuestTablePageSchema,
  QuestTableInteractionSourceSchema,
  QuestTableDiscoverySchema,
  QuestTableHintsSchema,
  QuestTableChapterEntrySchema,
  QuestTableChapterViewSchema,
  QuestTableChapterStorySchema,
  QuestTableCarriedSchema,
}
export type {
  QuestTableStall,
  QuestTableServices,
  QuestTableDirector,
  QuestTableStory,
  QuestTablePageInteractions,
  QuestTablePageEntry,
  QuestTablePage,
  QuestTableInteractionSource,
  QuestTableDiscovery,
  QuestTableHints,
  QuestTableChapterEntry,
  QuestTableChapterView,
  QuestTableChapterStory,
  QuestTableCarried,
}
