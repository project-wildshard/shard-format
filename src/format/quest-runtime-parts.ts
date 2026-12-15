import * as v from 'valibot';
import { ReturnProgramWireDocumentSchema, type ReturnProgramDocumentInput } from './returnProgramDocument.ts';
import { QuestStepRowsSchema, QuestLeadPageSchema } from './questSteps.ts';
import { NpcDialogueRowSchema } from './npcs.ts';

/** HOST-AUDIT HA19 (0.117): the runtime document's executable parts, in a module of their own so the quest table can
 *  name them without the runtime document (which reads `quests.ts`, which reads the table). */
const finite=v.pipe(v.number(),v.finite());
export interface QuestLeadRows {path:[number,number][];near:number;first:number;trot:number;gone:number;past:number;nightAbove:number}
/** Authored lead path and phase gates, measured by the original AS guest. */
export const QuestLeadRowsSchema:v.GenericSchema<QuestLeadRows,QuestLeadRows>=v.strictObject({
  path:v.pipe(v.array(v.tuple([finite,finite])),v.minLength(1),v.maxLength(128)),
  near:v.pipe(finite,v.minValue(0)),first:v.pipe(finite,v.minValue(0)),trot:v.pipe(finite,v.minValue(0)),
  gone:v.pipe(finite,v.minValue(0)),past:v.pipe(finite,v.minValue(0)),nightAbove:v.pipe(finite,v.minValue(0),v.maxValue(1)),
});
export interface QuestDeathRow {
  when?:{kind?:string;variant?:string;label?:string}[];
  effects:({kind:'flag';flag:string}|{kind:'kill'}|{kind:'event';event:string}|{kind:'call';name:string}|{kind:'toast';text:string})[];
}
const deathName=v.pipe(v.string(),v.regex(/^[a-z][a-z0-9.:-]{0,127}$/u)),deathValue=v.pipe(v.string(),v.minLength(1),v.maxLength(256));
const deathMatch=v.pipe(v.strictObject({kind:v.exactOptional(deathValue),variant:v.exactOptional(deathValue),label:v.exactOptional(deathValue)}),
  v.check(row=>row.kind!==undefined||row.variant!==undefined||row.label!==undefined));
/** Exact ordered consequences; native owner callbacks and listener phases stay
 * with bindQuestDeathEffects rather than entering this data contract. */
export const QuestDeathEffectsSchema:v.GenericSchema<unknown,QuestDeathRow[]>=v.pipe(v.array(v.strictObject({
  when:v.exactOptional(v.pipe(v.array(deathMatch),v.minLength(1),v.maxLength(16))),
  effects:v.pipe(v.array(v.variant('kind',[
    v.strictObject({kind:v.literal('flag'),flag:deathName}),v.strictObject({kind:v.literal('kill')}),
    v.strictObject({kind:v.literal('event'),event:deathName}),v.strictObject({kind:v.literal('call'),name:deathName}),
    v.strictObject({kind:v.literal('toast'),text:v.pipe(v.string(),v.minLength(1),v.maxLength(2048))}),
  ])),v.minLength(1),v.maxLength(32)),
})),v.maxLength(128));

const id=v.pipe(v.string(),v.minLength(1),v.maxLength(128)),text=v.pipe(v.string(),v.maxLength(2048)),names=v.pipe(v.array(text),v.maxLength(64));
const nonnegative=v.pipe(finite,v.minValue(0)),condition=v.strictObject({all:v.exactOptional(names),any:v.exactOptional(names),none:v.exactOptional(names)});
interface Condition {all?:string[];any?:string[];none?:string[]}

/** HA19 (0.117): a quest's step rules, what a talk, a follow or a kill does (`questSteps.ts`'s rows, under an id). */
export interface QuestTableStepRules {id:string;rules:v.InferOutput<typeof QuestStepRowsSchema>}
export const QuestTableStepRulesSchema:v.GenericSchema<unknown,QuestTableStepRules>=v.strictObject({id,rules:QuestStepRowsSchema});
/** HA19 (0.117): what a body's death does, in order (kill goals, events, calls), under an id. */
export interface QuestTableDeaths {id:string;rows:QuestDeathRow[]}
export const QuestTableDeathsSchema:v.GenericSchema<unknown,QuestTableDeaths>=v.strictObject({id,rows:QuestDeathEffectsSchema});
/** HA19 (0.117): who speaks which reading (npc dialogue rows by speaker), and how a reading continues. */
export interface QuestTableReadings {id:string;speakers:Record<string,v.InferOutput<typeof NpcDialogueRowSchema>>;continuation:{bare:string;wrapped:string[]}}
export const QuestTableReadingsSchema:v.GenericSchema<unknown,QuestTableReadings>=v.strictObject({id,
  speakers:v.record(text,NpcDialogueRowSchema),continuation:v.strictObject({bare:text,wrapped:names})});
/** HA19 (0.117): a chapter's lead, its server walk (path, phase gates, the program that walks it) and its page look. */
export interface QuestTableLead {id:string;walk:QuestLeadRows & {program:ReturnProgramDocumentInput};page:v.InferOutput<typeof QuestLeadPageSchema>}
export const QuestTableLeadSchema:v.GenericSchema<unknown,QuestTableLead>=v.strictObject({id,
  walk:v.strictObject({path:v.pipe(v.array(v.tuple([finite,finite])),v.minLength(1),v.maxLength(128)),
    near:nonnegative,first:nonnegative,trot:nonnegative,gone:nonnegative,past:nonnegative,nightAbove:v.pipe(finite,v.minValue(0),v.maxValue(1)),program:ReturnProgramWireDocumentSchema}),
  page:QuestLeadPageSchema});
/** HA19 (0.117): one placed interactable. Its `kind` and `look` are words of the interactables kit the engine reads them
 *  with (`interact-table.ts`), so the table names no kind of its own; the kit refuses one it does not know. */
export interface QuestTableInteraction {
  id:string;kind:string;at:{poi:'world';x:number;y:number;z:number;yaw:number};requires?:Condition;lockedLabel?:string;showWhen?:Condition;
  sets?:string[];toast?:string;label?:string;look?:string;color?:string;item?:string;touch?:boolean;latch?:boolean;w?:number;h?:number;opensWhen?:Condition;
}
const word=v.pipe(v.string(),v.regex(/^[a-z][a-z0-9-]{0,63}$/u));
const interaction=v.strictObject({id:text,kind:word,at:v.strictObject({poi:v.literal('world'),x:finite,y:finite,z:finite,yaw:finite}),
  requires:v.exactOptional(condition),lockedLabel:v.exactOptional(text),showWhen:v.exactOptional(condition),sets:v.exactOptional(names),toast:v.exactOptional(text),
  label:v.exactOptional(text),look:v.exactOptional(word),color:v.exactOptional(text),item:v.exactOptional(text),touch:v.exactOptional(v.boolean()),
  latch:v.exactOptional(v.boolean()),w:v.exactOptional(nonnegative),h:v.exactOptional(nonnegative),opensWhen:v.exactOptional(condition)});
/** HA19 (0.117): the interactables a quest composition places, and the flags they read that nothing in them raises. */
export interface QuestTableInteractions {id:string;external:string[];rows:QuestTableInteraction[]}
export const QuestTableInteractionsSchema:v.GenericSchema<unknown,QuestTableInteractions>=v.strictObject({id,external:names,
  rows:v.pipe(v.array(interaction),v.maxLength(256),v.check(rows=>new Set(rows.map(row=>row.id)).size===rows.length,'each interactable id once'))});
