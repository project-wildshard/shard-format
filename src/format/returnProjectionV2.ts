/** Stateless numeric projections use the existing ABI-v2 frame, field, command
 * and borrowed-RNG banks. A declaration grants names, never native owners. */
import * as v from 'valibot';
import { isJsonData } from './json.ts';
import { ScriptArtifactV2Schema } from './scriptAdmissionV2.ts';
import { GroupStepV2Schema, parseGroupStepV2, groupStepLayoutV2, type GroupStepRowsV2 } from './scriptGroupStepV2.ts';
import { layoutV2, type V2Layout } from './scriptWireV2.ts';

const bindingName=v.pipe(v.string(),v.minLength(1),v.maxLength(512),v.regex(/^(?!__proto__$|prototype$|constructor$)/));
const additionalNames=v.pipe(v.array(bindingName),v.maxLength(256));
const names=v.pipe(v.array(bindingName),v.minLength(1),v.maxLength(256));
const queryNames=v.strictTuple([v.literal('groundHeight')]);
const queriesSchema=v.exactOptional(queryNames);
const whole=(min:number,max:number)=>v.pipe(v.number(),v.integer(),v.minValue(min),v.maxValue(max));
const batchRows=v.strictObject({requests:whole(2,64),rows:whole(1,8192)});
const batchSchema=v.exactOptional(batchRows);
export const ReturnProjectionV2Schema: v.GenericSchema<ReturnProjectionV2RowsInput, ReturnProjectionV2Rows> = v.strictObject({ artifact: v.strictObject({...ScriptArtifactV2Schema.entries,lane:v.literal('project')}),
  fields: names,signals: names,channels: names,additional:v.exactOptional(v.strictObject({fields:additionalNames,signals:additionalNames,channels:additionalNames})),outputCapacity:v.exactOptional(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(128))),queries:queriesSchema,batch:batchSchema,bytes: v.pipe(v.string(),v.maxLength(2_000_000)),groups: v.exactOptional(GroupStepV2Schema) });

/** Nine detached field frames retain actor zero plus the original eight ordered
 * candidates. Missing fields remain absent and refuse only if actually read. */
/** WASM-HOST H13: a projection that declares `queries` may ask its owner host for the ground height under a point. A
 * height the frame does not answer is a miss (kind 11: the query kind 3 and x, z); the host answers every miss (kind 12
 * replies, each keyed in kind 13 by its kind and seven inputs, then its height) and runs the request again, up to
 * RETURN_PROJECTION_V2_ROUNDS times. Without `queries` the frame is unchanged. */
export const RETURN_PROJECTION_V2_QUERIES: Readonly<{ misses: 16; replies: 32; key: 8; rounds: 8 }> = Object.freeze({ misses: 16,replies: 32,key: 8,rounds: 8 });
/** WASM-HOST H13: a projection that declares `batch` also answers up to `requests` independent requests in one call (one
 * reset, one crossing; R1-17). Each request has three parameters (kind 4: its signal, its first field row, its row count)
 * and its fields as sparse rows (kind 6: actor * fields + field + 1, present, value; `rows` in all), and tags each output
 * (kind 10) with its request index. Misses and replies scale with `requests`. */
export interface ReturnProjectionV2Batch { readonly requests: number; readonly rows: number }
export function returnProjectionV2Layout(fields: number,pages = 1,outputCapacity = 32,groups?:GroupStepRowsV2,queries?:readonly ['groundHeight'],batch?:ReturnProjectionV2Batch): V2Layout {
  if (!Number.isInteger(fields) || fields < 1 || fields > 256) throw new Error('Invalid projection field count');
  if (!Number.isInteger(outputCapacity) || outputCapacity < 1 || outputCapacity > 128) throw new Error('Invalid projection output capacity');
  if(groups!==undefined&&groups.pages!==pages)throw new Error('Shared projection pages differ');
  const capacities=new Map(groups===undefined?[]:groupStepLayoutV2(groups).regions.map(row=>[row.kind,row.capacity]));
  if(batch!==undefined&&(groups!==undefined||!Number.isInteger(batch.requests)||batch.requests<2||batch.requests>64||!Number.isInteger(batch.rows)||batch.rows<1||batch.rows>8192))
    throw new Error('Invalid projection batch');
  const requests=batch?.requests??1,{misses,replies,key}=RETURN_PROJECTION_V2_QUERIES;
  const asked=queries===undefined?[]:[[11,misses*requests],[12,replies*requests],[13,replies*requests*(key+1)]] as const;
  const banks=batch===undefined?[[4,1],[6,fields*9],[10,outputCapacity]] as const:[[4,3*batch.requests],[6,Math.max(fields*9,batch.rows)],[10,outputCapacity*batch.requests]] as const;
  for(const [kind,capacity]of [[1,1],[5,1],[21,1],[22,1],...banks,...asked] as const)
    capacities.set(kind,Math.max(capacities.get(kind)??0,capacity));
  return layoutV2(0,pages,capacities);
}
export function parseReturnProjectionV2(input: unknown): ReturnProjectionV2Rows {
  if (!isJsonData(input)) throw new Error('Return projection requires JSON data');
  const row = v.parse(ReturnProjectionV2Schema,input);
  checkReturnProjectionV2Rows(row);
  return row;
}
/** Check cross-field rules after ReturnProjectionV2Schema has admitted the
 * complete shape. Unknown inputs must use parseReturnProjectionV2 instead.
 * A containing admitted schema can reuse its rows without parsing them again. */
export function checkReturnProjectionV2Rows(row: ReturnProjectionV2Rows): void {
  if(row.groups!==undefined)parseGroupStepV2(row.groups);
  if (row.artifact.ioBytes !== returnProjectionV2Layout(row.fields.length,row.artifact.pages,row.outputCapacity,row.groups,row.queries,row.batch).bytes
    || [row.fields,row.signals,row.channels].some(list => new Set(list).size !== list.length || list.some((name,i) => i > 0 && (list[i-1] ?? '') >= name))) throw new Error('Invalid projection declaration');
  for(const kind of ['fields','signals','channels'] as const){
    const extra=row.additional?.[kind]??[],declared=row[kind],base=declared.slice(0,declared.length-extra.length);
    if(extra.some((name,index)=>!declared.includes(name)||index>0&&(extra[index-1]??'')>=name)
      ||JSON.stringify(declared.slice(base.length))!==JSON.stringify(extra))throw new Error('Invalid additional projection names');
  }
}

/** Admitted data contracts, independent of validator implementation metadata. */
interface ReturnProjectionV2RowsInputFields {
    artifact: Omit<v.InferInput<typeof ScriptArtifactV2Schema>, keyof ({
        lane: 'project';
    })> & {
        lane: 'project';
    };
    fields: (string)[];
    signals: (string)[];
    channels: (string)[];
    additional?: {
        fields: (string)[];
        signals: (string)[];
        channels: (string)[];
    };
    outputCapacity?: number;
    queries?: ['groundHeight'];
    batch?: {
        requests: number;
        rows: number;
    };
    bytes: string;
    groups?: v.InferInput<typeof GroupStepV2Schema>;
}
export type ReturnProjectionV2RowsInput = { [Key in keyof ReturnProjectionV2RowsInputFields]: ReturnProjectionV2RowsInputFields[Key] };
interface ReturnProjectionV2RowsFields {
    artifact: Omit<v.InferOutput<typeof ScriptArtifactV2Schema>, keyof ({
        lane: 'project';
    })> & {
        lane: 'project';
    };
    fields: (string)[];
    signals: (string)[];
    channels: (string)[];
    additional?: {
        fields: (string)[];
        signals: (string)[];
        channels: (string)[];
    };
    outputCapacity?: number;
    queries?: ['groundHeight'];
    batch?: {
        requests: number;
        rows: number;
    };
    bytes: string;
    groups?: v.InferOutput<typeof GroupStepV2Schema>;
}
export type ReturnProjectionV2Rows = { [Key in keyof ReturnProjectionV2RowsFields]: ReturnProjectionV2RowsFields[Key] };
