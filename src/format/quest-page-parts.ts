import * as v from 'valibot';
import { ChapterDirectorSchema } from './chapterDirector.ts';
import { QuestTraderSchema } from './namedJsonContracts.ts';
import { QuestPageInteractionsSchema } from './questInteractions.ts';
import { QuestPageCompositionSchema } from './questPageComposition.ts';
import { QuestServiceActionsSchema } from './questSteps.ts';
import { QuestStorySchema } from './questStory.ts';

/** HOST-AUDIT HA19 (lane ha19-3, 0.117): a quest page's named files as quest table rows, one per file, each under an id
 *  and holding exactly what the file held, admitted by the file's own schema. The rows' words (owners, actions, flags,
 *  a stall's goods) are the zone's data; the table names none of them. In a module of their own, as the runtime parts are
 *  (`quest-runtime-parts.ts`), so the quest table names them without a cycle. */
const id = v.pipe(v.string(), v.minLength(1), v.maxLength(128));

/** A stall's catalogue, the trader and the shop read it (the stall file's rows). */
export interface QuestTableStall { id: string; stall: unknown }
export const QuestTableStallSchema: v.GenericSchema<unknown, QuestTableStall> = v.strictObject({ id, stall: QuestTraderSchema });
/** A page's service actions, what each named service does (the services file's rows). */
export interface QuestTableServices { id: string; actions: unknown }
export const QuestTableServicesSchema: v.GenericSchema<unknown, QuestTableServices> = v.strictObject({ id, actions: QuestServiceActionsSchema });
/** A chapter's director, its caption, reward and timeline (the chapter director file's rows). */
export interface QuestTableDirector { id: string; director: unknown }
export const QuestTableDirectorSchema: v.GenericSchema<unknown, QuestTableDirector> = v.strictObject({ id, director: ChapterDirectorSchema });
/** A page's story, its quest and its chapters (the story file's rows). */
export interface QuestTableStory { id: string; story: unknown }
export const QuestTableStorySchema: v.GenericSchema<unknown, QuestTableStory> = v.strictObject({ id, story: QuestStorySchema });
/** A page interaction program, its actions, bindings and prompts over the page's lent owners (a page file's rows). */
export interface QuestTablePageInteractions { id: string; page: unknown }
export const QuestTablePageInteractionsSchema: v.GenericSchema<unknown, QuestTablePageInteractions> = v.strictObject({ id, page: QuestPageInteractionsSchema });
/** A quest page's composition rows (the page composition file's rows), which a `quest.composition` plan row names. */
export interface QuestTablePage { id: string; rows: unknown }
export const QuestTablePageSchema: v.GenericSchema<unknown, QuestTablePage> = v.strictObject({ id, rows: QuestPageCompositionSchema });
