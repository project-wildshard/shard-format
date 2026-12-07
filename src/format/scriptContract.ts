import { isJsonData } from './json.ts';
import { SpawnScriptsSchema } from './spawnScripts.ts';
import * as v from 'valibot';
import { admitScriptV2, SCRIPT_V2_REVISIONS, type ScriptAdmissionV2 } from './scriptAdmissionV2.ts';
import { DecisionScriptsSchema, parseDecisionScripts, type DecisionScripts } from './decisionScripts.ts';
import { decisionContract } from './decision-frame-v2.ts';

/** Fixed ABI2 byte admission metadata, independent of execution or source sniffing. */
export const ScriptV2ContractSchema: v.StrictObjectSchema<{ readonly abi: v.GenericSchema<ScriptV2ContractRowsInput['abi'], ScriptV2ContractRows['abi']>; readonly lane: v.GenericSchema<ScriptV2ContractRowsInput['lane'], ScriptV2ContractRows['lane']>; readonly pages: v.GenericSchema<ScriptV2ContractRowsInput['pages'], ScriptV2ContractRows['pages']>; readonly ioBytes: v.GenericSchema<ScriptV2ContractRowsInput['ioBytes'], ScriptV2ContractRows['ioBytes']>; readonly compilerRevision: v.GenericSchema<ScriptV2ContractRowsInput['compilerRevision'], ScriptV2ContractRows['compilerRevision']>; readonly admissionRevision: v.GenericSchema<ScriptV2ContractRowsInput['admissionRevision'], ScriptV2ContractRows['admissionRevision']>; }, undefined> = v.strictObject({ abi: v.literal(2), lane: v.picklist(['sim', 'project', 'view']), pages: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(4)),
    ioBytes: v.pipe(v.number(), v.integer(), v.minValue(656), v.maxValue(4 * 65536)),
    compilerRevision: v.literal(SCRIPT_V2_REVISIONS.compiler), admissionRevision: v.literal(SCRIPT_V2_REVISIONS.admission) });
/** Explicit byte-admission contract. It is build metadata, never an extra output-index field. WASM-HOST H26: ABI v2
 *  only; ABI 0 and v1 modules are retired, so a Wasm module with no v2 contract is refused. */
export const ScriptContractSchema: v.GenericSchema<ScriptContractInput, ScriptContract> = ScriptV2ContractSchema;

/** An explicit view module survives named-file reconstruction, disk and worker transport. */
export const ViewModuleSchema: v.StrictObjectSchema<{ readonly id: v.GenericSchema<ViewModuleRowInput['id'], ViewModuleRow['id']>; readonly module: v.GenericSchema<ViewModuleRowInput['module'], ViewModuleRow['module']>; readonly side: v.GenericSchema<ViewModuleRowInput['side'], ViewModuleRow['side']>; readonly abi: v.GenericSchema<ViewModuleRowInput['abi'], ViewModuleRow['abi']>; readonly lane: v.GenericSchema<ViewModuleRowInput['lane'], ViewModuleRow['lane']>; readonly pages: v.GenericSchema<ViewModuleRowInput['pages'], ViewModuleRow['pages']>; readonly ioBytes: v.GenericSchema<ViewModuleRowInput['ioBytes'], ViewModuleRow['ioBytes']>; readonly compilerRevision: v.GenericSchema<ViewModuleRowInput['compilerRevision'], ViewModuleRow['compilerRevision']>; readonly admissionRevision: v.GenericSchema<ViewModuleRowInput['admissionRevision'], ViewModuleRow['admissionRevision']>; }, undefined> = v.strictObject({ id: v.pipe(v.string(), v.minLength(1), v.maxLength(128)),
  module: v.pipe(v.string(), v.regex(/^blobs\/wasm\/[a-f0-9]{64}\.wasm$/u)), side: v.literal('view'),
  ...ScriptV2ContractSchema.entries, lane: v.literal('view') });
export const ViewModulesSchema: v.GenericSchema<ViewModuleRowsInput, ViewModuleRows> = v.pipe(v.array(ViewModuleSchema), v.maxLength(64),
  v.check(rows => new Set(rows.map(row => row.id)).size === rows.length && new Set(rows.map(row => row.module)).size === rows.length, 'Unique view module ids and paths'));

const OwnedSimModuleSchema: v.GenericSchema<OwnedSimModuleRowsInput, OwnedSimModuleRows> = v.strictObject({ ...ViewModuleSchema.entries,side: v.literal('sim'),lane: v.literal('sim') });
/** Stateless project modules use the same persistent inventory as legacy return
 * policies, never view or scheduled spawn declarations. WASM-HOST H13: a `view`
 * one is a page-only projection (`page.life`'s ambient rules); the server never
 * installs a `view` return row. */
const ProjectModuleSchema = v.strictObject({ ...ViewModuleSchema.entries,side: v.picklist(['sim','view']),lane: v.literal('project') });
const ProjectReturnModulesSchema = v.pipe(v.unknown(),v.check(isJsonData,'plain JSON return modules'),
  v.array(v.union([DecisionScriptsSchema.pipe[2].item,ProjectModuleSchema])),v.maxLength(64),
  v.check(rows=>new Set(rows.map(row=>row.id)).size===rows.length,'unique return module ids'),
  v.check(rows=>new Set(rows.map(row=>row.module)).size<=8,'at most eight return modules'),
  v.check(rows=>rows.reduce((count,row)=>count+(row.abi!==2&&'spawnGroup' in row.binding?Object.keys(row.actors).length:1),0)<=64,'at most 64 logical return bindings'),
  v.check(rows=>rows.some(row=>row.abi===2),'explicit project module required'));
export const ReturnModulesSchema: v.GenericSchema<ReturnModuleRowsInput, ReturnModuleRows> = v.union([DecisionScriptsSchema,ProjectReturnModulesSchema]);
export type ReturnModuleRow = v.InferOutput<typeof ReturnModulesSchema>[number];
const OwnedV2ModulesSchema = v.array(v.union([ViewModuleSchema,OwnedSimModuleSchema,ProjectModuleSchema]));
export type ScriptAdmissionRows = readonly (DecisionScripts[number] | ViewModuleRow | v.InferOutput<typeof OwnedSimModuleSchema> | ReturnModuleRow)[];
/** Admit a v2 module (admitScriptV2, its declared lane, I/O and revisions) on a copy of its bytes, before anything
 *  instantiates it; its fixed memory must match its row exactly. */
export function admitScriptContract(bytes: Uint8Array, input: ScriptContract): ScriptAdmissionV2 {
  const contract = v.parse(ScriptContractSchema, input);
  if (contract.ioBytes > contract.pages * 65536) throw new Error('V2 script I/O exceeds its pages');
  const { lane, ioBytes, compilerRevision, admissionRevision } = contract;
  const admitted = admitScriptV2(Uint8Array.from(bytes), { lane, ioBytes, compilerRevision, admissionRevision });
  if (admitted.initialPages !== contract.pages || admitted.maximumPages !== contract.pages) throw new Error('V2 script fixed pages differ from declaration');
  return admitted;
}
/** WASM-HOST H26: the refusal for an ABI 0 module, a Wasm blob that no v2 contract names. */
export function retiredScriptModule(hash: string): Error {
  return new Error(`Wasm module ${hash} has no ABI v2 contract: ABI 0 and v1 modules are retired (WASM-HOST H26); rebuild it on ABI v2`);
}
/** The v2 contract a row names for this Wasm file; none means an ABI 0 module, which is refused (WASM-HOST H26). */
export function scriptContractOf(contracts: ReadonlyMap<string, ScriptContract>, hash: string): ScriptContract {
  const contract = contracts.get(hash);
  if (contract === undefined) { throw retiredScriptModule(hash); }
  return contract;
}
function retiredDecisionRow(id: string): Error {
  return new Error(`Decision script ${id} is abi '1.0': v1 modules are retired (WASM-HOST H26); build it as abi '2.0'`);
}
/** Read only the declared platform payload. WASM-HOST H26: a sim/scripts row is a module of its own, so it is abi '2.0'. */
export function decisionScriptsFromSections(sections?: ReadonlyMap<string, unknown>): DecisionScripts {
  const rows = sections?.has('sim/scripts') === true ? parseDecisionScripts(sections.get('sim/scripts')) : [];
  const old = rows.find((row): boolean => row.abi === '1.0');
  if (old !== undefined) { throw retiredDecisionRow(old.id); }
  return rows;
}
/** Resolve complete module paths against the inventory, never by sniffing bytes or matching a loose filename. */
export function decisionModuleContracts(input: ScriptAdmissionRows, files: readonly { hash: string; kind: string; path?: string }[]): ReadonlyMap<string, ScriptContract> {
  const decisions = parseDecisionScripts(input.filter(row => row.abi !== 2));
  const views = v.parse(OwnedV2ModulesSchema, input.filter(row => row.abi === 2));
  const rows = [...decisions, ...views], contracts = new Map<string, ScriptContract>(), sides = new Map<string, string>();
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Duplicate script admission id');
  for (const row of rows) {
    // WASM-HOST H26: a row that reaches module admission names a module it runs, so it must be ABI v2. A program's
    // names-only '1.0' script descriptor (a v2 program's, in actors/species or player/stealth) never reaches here.
    if (row.abi === '1.0') { throw retiredDecisionRow(row.id); }
    const file = files.find(value => value.kind === 'wasm' && `blobs/wasm/${value.hash}.wasm` === row.module && (value.path === undefined || value.path === row.module));
    if (file === undefined) throw new Error('Decision script module is not an exact declared Wasm path');
    const contract = row.abi === 2 ? v.parse(ScriptV2ContractSchema, { abi: row.abi, lane: row.lane, pages: row.pages, ioBytes: row.ioBytes,
      compilerRevision: row.compilerRevision, admissionRevision: row.admissionRevision }) : decisionContract(row);
    const old = contracts.get(file.hash);
    if (old !== undefined && (JSON.stringify(old) !== JSON.stringify(contract) || sides.get(file.hash) !== row.side)) throw new Error('Conflicting decision module contracts');
    contracts.set(file.hash, contract); sides.set(file.hash, row.side);
  }
  return contracts;
}

/** Every explicitly owned v1 module participates in byte, memory and inventory admission. */
export function scriptAdmissionRows(sections?: ReadonlyMap<string, unknown>): ScriptAdmissionRows {
  const spawn = v.parse(SpawnScriptsSchema, sections?.get('actors/spawn-scripts') ?? []);
  const returns = v.parse(ReturnModulesSchema,sections?.get('actors/return-scripts') ?? []);
  const decisions = parseDecisionScripts([...decisionScriptsFromSections(sections), ...spawn.map(row => row.script),
    ...returns.filter(row=>row.abi!==2)]);
  const owned = spawn.flatMap(row => row.v2 === undefined ? [] : [{ abi: 2 as const,id: `${row.step}:v2`,side: 'sim' as const,lane: 'sim' as const,module: `blobs/wasm/${row.v2.artifact.hash}.wasm`,pages: row.v2.artifact.pages,ioBytes: row.v2.artifact.ioBytes,compilerRevision: row.v2.artifact.compilerRevision,admissionRevision: row.v2.artifact.admissionRevision }]);
  return [...decisions, ...v.parse(ViewModulesSchema, sections?.get('view/modules') ?? []), ...v.parse(v.array(OwnedSimModuleSchema), sections?.get('sim/modules') ?? []),...owned,...returns.filter(row=>row.abi===2)];
}

/** Fresh v1 memory is consumed only by stateful sim decisions, once per module.
 * Validate the complete inventory first; stateless returns/spawns and v2/view
 * modules retain their existing admission and separate memory ownership. */
export function decisionMemoryPreparationPages(sections?: ReadonlyMap<string, unknown>): readonly number[] {
  const inventory = scriptAdmissionRows(sections);
  const decisions = new Set(decisionScriptsFromSections(sections).map(row => row.id));
  const modules = new Map<string, number>();
  for (const row of inventory) {
    if (row.abi === 2 || row.abi === '2.0' || !decisions.has(row.id)) continue;
    const previous = modules.get(row.module);
    if (previous !== undefined && previous !== row.pages) throw new Error('Conflicting decision memory pages');
    modules.set(row.module, row.pages);
  }
  return [...modules.values()];
}

/** Admitted data contracts, independent of validator implementation metadata. */
export type OwnedSimModuleRowsInput = Omit<ViewModuleRowInput, keyof ({
    side: 'sim';
    lane: 'sim';
})> & {
    side: 'sim';
    lane: 'sim';
};
export type OwnedSimModuleRows = Omit<ViewModuleRow, keyof ({
    side: 'sim';
    lane: 'sim';
})> & {
    side: 'sim';
    lane: 'sim';
};
export type ScriptV2ContractRowsInput = ScriptV2ContractRows;
interface ScriptV2ContractRowsFields {
    abi: 2;
    lane: 'sim' | 'project' | 'view';
    pages: number;
    ioBytes: number;
    compilerRevision: (typeof SCRIPT_V2_REVISIONS)['compiler'];
    admissionRevision: (typeof SCRIPT_V2_REVISIONS)['admission'];
}
export type ScriptV2ContractRows = { [Key in keyof ScriptV2ContractRowsFields]: ScriptV2ContractRowsFields[Key] };
export type ScriptContractInput = ScriptV2ContractRowsInput;
export type ScriptContract = ScriptV2ContractRows;
export type ViewModuleRowInput = Omit<Omit<{
    id: string;
    module: string;
    side: 'view';
}, keyof (ScriptV2ContractRowsInput)> & ScriptV2ContractRowsInput, keyof ({
    lane: 'view';
})> & {
    lane: 'view';
};
export type ViewModuleRow = Omit<Omit<{
    id: string;
    module: string;
    side: 'view';
}, keyof (ScriptV2ContractRows)> & ScriptV2ContractRows, keyof ({
    lane: 'view';
})> & {
    lane: 'view';
};
export type ViewModuleRowsInput = (ViewModuleRowInput)[];
export type ViewModuleRows = (ViewModuleRow)[];
export type ReturnModuleRowsInput = unknown;
export type ReturnModuleRows = (v.InferOutput<typeof DecisionScriptsSchema>) | (((v.InferOutput<(typeof DecisionScriptsSchema)['pipe'][2]['item']>) | (Omit<ViewModuleRow, keyof ({
    side: 'sim' | 'view';
    lane: 'project';
})> & {
    side: 'sim' | 'view';
    lane: 'project';
}))[]);
