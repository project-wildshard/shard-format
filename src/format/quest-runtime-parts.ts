import * as v from 'valibot';
import { ReturnProgramWireDocumentSchema, type ReturnProgramDocumentInput } from './returnProgramDocument.ts';
import { QuestStepRowsSchema, QuestLeadPageSchema, QuestEffectSchema, type QuestEffect } from './questSteps.ts';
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
export interface QuestTableStepRules {id:string;rules:v.InferOutput<typeof QuestStepRowsSchema>;decision?:QuestStepDecision}
/** HA19 quest-wasm (0.118): the zone's step decision. The engine asks the zone's compiled program, on the signal its
 *  `signals` row names for a finished talk, follow or kill, with the flags its `observations` read; each of that
 *  signal's `actions` channels the program answers non-zero commits its effects, in the row's order. The program
 *  decides the conditions; the rows hold the rewards. Actions are keyed by signal, so signals may share a channel (a
 *  zone's frame may have no channel to spare). It covers every signal step of `rules` (each with a target) only. */
export interface QuestStepDecision {
  program:ReturnProgramDocumentInput;signals:Record<string,{kind:QuestStepSignalKind;target:string}>;
  observations:Record<string,{source:{flag:string};on?:string}>;actions:Record<string,Record<string,QuestEffect[]>>;
}
export const QUEST_STEP_SIGNAL_KINDS=['talk','kill','collect','lead','follow','interact'] as const;
export type QuestStepSignalKind=(typeof QUEST_STEP_SIGNAL_KINDS)[number];
const declared=(program:ReturnProgramDocumentInput,kind:'signals'|'fields'|'channels'):Set<string>=>new Set(Object.values((program.script as Partial<Record<typeof kind,Record<string,string>>>)[kind]??{}));
export const QuestStepDecisionSchema:v.GenericSchema<unknown,QuestStepDecision>=v.pipe(v.strictObject({program:ReturnProgramWireDocumentSchema,
  signals:v.pipe(v.record(id,v.strictObject({kind:v.picklist(QUEST_STEP_SIGNAL_KINDS),target:id})),v.maxEntries(64)),
  observations:v.pipe(v.record(id,v.strictObject({source:v.strictObject({flag:id}),on:v.exactOptional(id)})),v.maxEntries(64)),
  actions:v.pipe(v.record(id,v.pipe(v.record(id,v.pipe(v.array(QuestEffectSchema),v.minLength(1),v.maxLength(32))),v.maxEntries(8))),v.maxEntries(64))}),
  v.check(row=>Object.values(row.observations).every(entry=>entry.on===undefined||Object.hasOwn(row.signals,entry.on)),'A step observation names a decision signal'),
  v.check(row=>Object.keys(row.actions).every(signal=>Object.hasOwn(row.signals,signal)),'Step actions are keyed by a decision signal'),
  v.check(row=>new Set(Object.values(row.signals).map(entry=>`${entry.kind} ${entry.target}`)).size===Object.keys(row.signals).length,'One decision signal a step signal'),
  v.check(row=>{const signals=declared(row.program,'signals'),fields=declared(row.program,'fields'),channels=declared(row.program,'channels');
    return Object.keys(row.signals).every(name=>signals.has(name))&&Object.keys(row.observations).every(name=>fields.has(name))&&Object.values(row.actions).every(actions=>Object.keys(actions).every(name=>channels.has(name)));},
  'A step decision names only what its program declares'));
const stepSignal=(row:QuestTableStepRules['rules']['steps'][number]):string|null=>(QUEST_STEP_SIGNAL_KINDS as readonly string[]).includes(row.kind)&&'target' in row&&row.target!==undefined?`${row.kind} ${row.target}`:null;
export const QuestTableStepRulesSchema:v.GenericSchema<unknown,QuestTableStepRules>=v.pipe(v.strictObject({id,rules:QuestStepRowsSchema,decision:v.exactOptional(QuestStepDecisionSchema)}),
  v.check(row=>{
    if(row.decision===undefined)return true;
    const asked=new Set(Object.values(row.decision.signals).map(entry=>`${entry.kind} ${entry.target}`)),steps=row.rules.steps.map(stepSignal);
    return row.rules.guards.length===0&&steps.every(step=>step!==null&&asked.has(step))&&[...asked].every(step=>steps.includes(step));
  },'A step decision covers every signal step of its rules, each with a target, and no other step'));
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
/** HA19 (lane quest-wasm-2, 0.118): the server owners' own rows, each optional, so no zone ships a composition rows file
 *  for them: how a reading paces (its primary speaker, the beat between lines), the board's finish (the skin its claims
 *  earn, how many, and the skins it lists), the trader's counter (its pack, the finish it sells, who keeps it) and the
 *  lead's follow (the chapter step it walks in and the follow target it raises). `director` runs the page's chapter
 *  director (the table's `directors` row) on the server, kept to its output events' flag and phase effects. A trader
 *  needs its board. */
export interface QuestTableServer {
  id:string;reading?:{primary:string;delay:number};board?:{finish:string;claims:number;ids:string[]};
  trade?:{pack:string;finish:string;speaker:string};lead?:{step:string;target:string};director?:true;
}
const word128=v.pipe(v.string(),v.regex(/^[a-z][a-z0-9.:_-]{0,127}$/u));
export const QuestTableServerSchema:v.GenericSchema<unknown,QuestTableServer>=v.pipe(v.strictObject({id,
  reading:v.exactOptional(v.strictObject({primary:word128,delay:nonnegative})),
  board:v.exactOptional(v.pipe(v.strictObject({finish:word128,claims:v.pipe(finite,v.integer(),v.minValue(0)),ids:v.pipe(v.array(word128),v.maxLength(64))}),
    v.check(board=>new Set(board.ids).size===board.ids.length&&board.ids.includes(board.finish),'A board lists its finish, each skin once'))),
  trade:v.exactOptional(v.strictObject({pack:word128,finish:word128,speaker:word128})),
  lead:v.exactOptional(v.strictObject({step:word128,target:word128})),director:v.exactOptional(v.literal(true))}),
  v.check(row=>row.trade===undefined||row.board!==undefined,'A server trader needs its board'));
