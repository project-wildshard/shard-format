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
const MIN_BATCH_REQUESTS = 2;
const MAX_BATCH_REQUESTS = 64;
const MIN_BATCH_ROWS = 1;
const MAX_BATCH_ROWS = 8192;
const batchRequests=v.pipe(v.number(),v.integer(),v.minValue(MIN_BATCH_REQUESTS),v.maxValue(MAX_BATCH_REQUESTS));
const batchRowCount=v.pipe(v.number(),v.integer(),v.minValue(MIN_BATCH_ROWS),v.maxValue(MAX_BATCH_ROWS));
const batchRows=v.strictObject({requests:batchRequests,rows:batchRowCount});
const batchSchema=v.exactOptional(batchRows);
export const ReturnProjectionV2Schema: v.GenericSchema<ReturnProjectionV2RowsInput, ReturnProjectionV2Rows> = v.strictObject({ artifact: v.strictObject({...ScriptArtifactV2Schema.entries,lane:v.literal('project')}),
  fields: names,signals: names,channels: names,additional:v.exactOptional(v.strictObject({fields:additionalNames,signals:additionalNames,channels:additionalNames})),outputCapacity:v.exactOptional(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(128))),queries:queriesSchema,batch:batchSchema,bytes: v.pipe(v.string(),v.maxLength(2_000_000)),groups: v.exactOptional(GroupStepV2Schema) });

/** Nine detached field frames retain actor zero plus the original eight ordered
 * candidates. Missing fields remain absent and refuse only if actually read. */
/** WASM-HOST H13: a projection that declares `queries` may ask its owner host for the ground height under a point. A
 * height the frame does not answer is a miss (kind 11: the query kind 3 and x, z); the host answers every miss (kind 12
 * replies, each keyed in kind 13 by its kind and seven inputs, then its height) and runs the request again, up to
 * RETURN_PROJECTION_V2_ROUNDS times. Without `queries` the frame is unchanged. */
const QUERY_MISSES = 16;
const QUERY_REPLIES = 32;
const QUERY_KEY = 8;
const QUERY_ROUNDS = 8;
const RETURN_PROJECTION_V2_QUERIES: Readonly<{ misses: number; replies: number; key: number; rounds: number }> = Object.freeze({ misses: QUERY_MISSES,replies: QUERY_REPLIES,key: QUERY_KEY,rounds: QUERY_ROUNDS });
/** WASM-HOST H13: a projection that declares `batch` also answers up to `requests` independent requests in one call (one
 * reset, one crossing; R1-17). Each request has three parameters (kind 4: its signal, its first field row, its row count)
 * and its fields as sparse rows (kind 6: actor * fields + field + 1, present, value; `rows` in all), and tags each output
 * (kind 10) with its request index. Misses and replies scale with `requests`. */
interface ReturnProjectionV2Batch { readonly requests: number; readonly rows: number }
/** Region kinds of the projection frame. */
const KIND = Object.freeze({ binding: 1,parameters: 4,state: 5,fields: 6,outputs: 10,misses: 11,replies: 12,replyData: 13,rng: 21,rngOut: 22 });
/** Nine field frames per request: the observations and eight candidates; three parameters per batch request. */
const FRAMES = 9;
const REQUEST_PARAMETERS = 3;
const ONE = 1;
const NONE = 0;
function validBatch(batch: ReturnProjectionV2Batch): boolean {
  const { requests,rows } = batch;
  return Number.isInteger(requests) && requests >= MIN_BATCH_REQUESTS && requests <= MAX_BATCH_REQUESTS
    && Number.isInteger(rows) && rows >= MIN_BATCH_ROWS && rows <= MAX_BATCH_ROWS;
}
/** The banks a request (or a batch of them) and its ground-height queries need, as [kind, capacity]. */
function projectionBanks(fields: number,outputCapacity: number,asks: { readonly queries?: readonly ['groundHeight']; readonly batch?: ReturnProjectionV2Batch }): (readonly [number,number])[] {
  const { batch,queries } = asks;
  const requests = batch?.requests ?? ONE;
  const banks: (readonly [number,number])[] = [[KIND.binding,ONE],[KIND.state,ONE],[KIND.rng,ONE],[KIND.rngOut,ONE],
    [KIND.parameters,batch === undefined ? ONE : REQUEST_PARAMETERS*requests],[KIND.fields,Math.max(fields*FRAMES,batch?.rows ?? NONE)],[KIND.outputs,outputCapacity*requests]];
  if (queries !== undefined) {
    banks.push([KIND.misses,QUERY_MISSES*requests],[KIND.replies,QUERY_REPLIES*requests],[KIND.replyData,QUERY_REPLIES*requests*(QUERY_KEY+ONE)]);
  }
  return banks;
}
export function returnProjectionV2Layout(fields: number,pages = 1,outputCapacity = 32,groups?:GroupStepRowsV2,queries?:readonly ['groundHeight'],batch?:ReturnProjectionV2Batch): V2Layout {
  if (!Number.isInteger(fields) || fields < 1 || fields > 256) throw new Error('Invalid projection field count');
  if (!Number.isInteger(outputCapacity) || outputCapacity < 1 || outputCapacity > 128) throw new Error('Invalid projection output capacity');
  if(groups!==undefined&&groups.pages!==pages)throw new Error('Shared projection pages differ');
  if (batch !== undefined && (groups !== undefined || !validBatch(batch))) {
    throw new Error('Invalid projection batch');
  }
  const capacities=new Map(groups===undefined?[]:groupStepLayoutV2(groups).regions.map(row=>[row.kind,row.capacity]));
  for (const [kind,capacity] of projectionBanks(fields,outputCapacity,{ ...(queries === undefined ? {} : { queries }),...(batch === undefined ? {} : { batch }) })) {
    capacities.set(kind,Math.max(capacities.get(kind) ?? NONE,capacity));
  }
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
function checkReturnProjectionV2Rows(row: ReturnProjectionV2Rows): void {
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
export { checkReturnProjectionV2Rows, RETURN_PROJECTION_V2_QUERIES, type ReturnProjectionV2Batch };
