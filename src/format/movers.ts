import * as v from 'valibot';
import { PlaceTagListSchema } from './place-tags.ts';
import { MoverAtEndSchema, MoverRestoreFromSchema } from './moverLifecycle.ts';
import { MoverTrackSchema, MoverTriggerSchema, MoverDriverSchema, MoverCarrySchema, lowerMoverMotion } from './moverMotion.ts';

const finite = v.pipe(v.number(), v.finite()), coordinate = v.pipe(finite, v.minValue(-250), v.maxValue(250));
const vector = v.strictObject({ x: coordinate, y: coordinate, z: coordinate });
const angle = v.pipe(finite, v.minValue(-Math.PI), v.maxValue(Math.PI));
const euler = v.strictObject({ x: angle, y: angle, z: angle });
const positive = v.pipe(finite, v.minValue(0.005), v.maxValue(250));
const quaternion = v.pipe(v.strictObject({ x: finite, y: finite, z: finite, w: finite }), v.check((q) => Math.abs(Math.hypot(q.x, q.y, q.z, q.w) - 1) < 1e-5));
const box = v.strictObject({ x: coordinate, y: coordinate, z: coordinate, hx: positive, hy: positive, hz: positive, rot: quaternion });
const chain = v.strictObject({ segments: v.pipe(v.array(v.strictObject({ x: coordinate, y: coordinate, z: coordinate, rot: quaternion, hz: positive })), v.minLength(2), v.maxLength(40)), hx: positive, hy: positive, mass: v.pipe(finite, v.minValue(0.1), v.maxValue(1000)) });
/** Physics owns the primitive; an admitted script owns its pose/activation. All colliders are numeric, local boxes. */
/** HA8 (G12): a placed row's optional tags, declared in `world/tags`. */
const placeTags = v.exactOptional(PlaceTagListSchema);
/** HOST-AUDIT HA13 (G1): the drawn owner a client poses from this mover, where a one-zone `world.movers` plan row bound it
 *  by mover id: a construction-owned scene object (its euler order, whether it shows only while enabled, and a mooring
 *  look's cleats) or a scene chain. */
const OWNER_MAX = 256;
const ownerId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(OWNER_MAX));
const order = v.exactOptional(v.picklist(['XYZ', 'YXZ'])), visibility = v.exactOptional(v.literal('enabled'));
const moor = v.exactOptional(v.strictObject({ look: ownerId, water: finite, cleats: v.tuple([finite, finite]) }));
const objectOwner = v.strictObject({ kind: v.literal('object'), owner: ownerId, order, visibility, moor });
const chainOwner = v.strictObject({ kind: v.literal('chain'), owner: ownerId });
const view = v.exactOptional(v.variant('kind', [objectOwner, chainOwner]));
export const MoversSchema: v.GenericSchema<MoverDataInput, MoverData> = v.pipe(v.array(v.strictObject({ id: v.pipe(v.string(), v.regex(/^[a-z][a-z0-9.-]*$/u), v.maxLength(128)), entity: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(0x7fffffff)), module: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/u)), execution: v.exactOptional(v.literal('native')), kind: v.picklist(['platform', 'chain', 'static', 'channel']), at: vector, euler, enabled: v.boolean(), boxes: v.pipe(v.array(box), v.maxLength(128)), chain: v.exactOptional(chain), track: v.exactOptional(MoverTrackSchema), trigger: v.exactOptional(MoverTriggerSchema), driver: v.exactOptional(MoverDriverSchema), carry: v.exactOptional(MoverCarrySchema), atEnd: v.exactOptional(MoverAtEndSchema), restoreFrom: v.exactOptional(MoverRestoreFromSchema), tags: placeTags, view, input: v.pipe(v.array(v.pipe(finite, v.minValue(-10000), v.maxValue(10000))), v.maxLength(96)) })), v.maxLength(32));
/** Validated mover declarations; no render object, collision callback or authored TypeScript occurs in the format. */

/** Existing root envelope, also traversed by client feature schema admission. */
export const WorldMoversSchema: v.GenericSchema<WorldMoversRowsInput, WorldMoversRows> = v.strictObject({ movers: MoversSchema });
/** Admission proves identity, primitive shape and aggregate solver/body limits before allocating anything. */
export function parseMovers(input: unknown): MoverData {
  const data = v.parse(MoversSchema, input);
  if (new Set(data.map((m) => m.id)).size !== data.length || new Set(data.map((m) => m.entity)).size !== data.length) throw new Error('Duplicate mover identity');
  if (data.reduce((n, m) => n + (m.chain?.segments.length ?? 0), 0) > 40) throw new Error('Mover chain body cap');
  for (const m of data) {
    if (m.kind === 'chain' ? m.chain === undefined || m.boxes.length > 0 : m.chain !== undefined || (m.kind === 'channel' ? m.boxes.length > 0 : m.boxes.length === 0)) throw new Error('Mover primitive shape');
    if (m.execution === 'native' && (m.driver === undefined || m.trigger === undefined)) throw new Error('Native mover requires admitted motion');
    if (m.kind === 'channel' && m.driver?.kind !== 'track' && m.carry === undefined) throw new Error('Channel mover requires its declared track');
    // HOST-AUDIT HA13: a chain's drawn owner is a scene chain, and only a chain's
    if (m.view !== undefined && (m.view.kind === 'chain') !== (m.kind === 'chain')) { throw new Error('Mover view kind differs from its primitive'); }
    if (m.carry !== undefined && (m.execution !== 'native' || m.kind !== 'channel' || (m.driver?.kind !== 'steer' && (m.driver?.kind !== 'winch' || m.driver.mode !== 'ride' || m.driver.return !== 'command' || m.driver.gate)))) { throw new Error('Carry requires an admitted native command path'); }
    if (m.driver?.kind === 'steer' && (m.carry === undefined || m.execution !== 'native')) { throw new Error('A steer driver is a native carry'); }
    // HOST-AUDIT HA17: a follow driver is a native platform; its body poses it, so nothing else ends or restores it
    if (m.driver?.kind === 'follow' && (m.execution !== 'native' || m.kind !== 'platform' || m.carry !== undefined || m.atEnd !== undefined || m.restoreFrom !== undefined)) { throw new Error('A follow driver is a native platform'); }
    // HOST-AUDIT HA12: a door is a native platform its press swings; its flag is its only end, so nothing else ends or restores it
    const door = m.driver?.kind === 'winch' && m.driver.mode === 'door' ? m.driver : undefined;
    if (door !== undefined && (m.execution !== 'native' || m.kind !== 'platform' || m.carry !== undefined || m.atEnd !== undefined || m.restoreFrom !== undefined)) { throw new Error('A door driver is a native platform'); }
    // Only a door's host reads a press condition yet, and a bar needs the condition it lifts on
    if (m.trigger?.kind === 'interact' && m.trigger.when !== undefined && door === undefined) { throw new Error('A press condition is a door\'s'); }
    if (door?.bar !== undefined && (m.trigger?.kind !== 'interact' || m.trigger.when === undefined)) { throw new Error('A door bar needs its press condition'); }
    if (m.execution !== 'native' && m.driver?.kind === 'winch' && m.driver.mode === 'ride' && (m.driver.return !== undefined || m.driver.ease !== undefined || m.driver.snap !== undefined)) throw new Error('Guest mover cannot accept native path tuning');
    if (m.restoreFrom !== undefined && (m.atEnd?.field !== 5 || m.atEnd.equals !== 1 || m.track?.loop !== 'once'
      || !(m.driver?.kind === 'track' || m.driver?.kind === 'winch' && m.driver.mode === 'hinge'))) throw new Error('Mover restore requires an admitted one-shot endpoint');
  }
  return data.map(row => {
    const { track, trigger, driver, ...compiled } = row;
    if (track !== undefined || trigger !== undefined || driver !== undefined) {
      const lowered = lowerMoverMotion({ ...(track === undefined ? {} : { track }), trigger, driver }, row);
      if (lowered.module !== row.module || JSON.stringify(lowered.input) !== JSON.stringify(row.input)) throw new Error('Mover motion and executable ABI disagree');
    }
    return row.execution === 'native' || driver?.kind === 'track' || driver?.kind === 'pendulum' || row.restoreFrom !== undefined ? row : compiled;
  });
}

const exportName = v.pipe(v.string(), v.regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/u));
/**
 * G348: what the mover bake (`scripts/bake/movers.mjs`) compiles for one shard, declared in the shard's own
 * `generators/moverBake.ts` (`MOVER_BAKE`), so the bake keeps no table of shards: each admitted module's fixed driver (its
 * label names it in the bake's output), the export of the shard's `generators/movers.ts` that captures its rows from those
 * modules' hashes (passed in declared order), and any module whose hash its runtime imports as a generated constant
 * (`emit`: the file under the shard, the constant's name and its one-line note).
 */
export const MoverBakeSchema: v.GenericSchema<MoverBakeInput, MoverBake> = v.strictObject({
  capture: exportName,
  output: v.optional(v.picklist(['typescript', 'json']), 'typescript'),
  execution: v.exactOptional(v.literal('native')),
  modules: v.pipe(v.array(v.strictObject({
    file: v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]*\.as$/u)),
    driver: v.picklist(['ride', 'hinge', 'waves', 'clip']),
    emit: v.exactOptional(v.strictObject({ file: v.pipe(v.string(), v.regex(/^data\/[A-Za-z][A-Za-z0-9]*\.ts$/u)), name: v.pipe(v.string(), v.regex(/^[A-Z][A-Z0-9_]*$/u)), note: v.pipe(v.string(), v.regex(/^[^\n]{1,200}$/u)) })),
  })), v.minLength(1), v.maxLength(8), v.check(rows => new Set(rows.map(row => row.file)).size === rows.length, 'unique module labels')),
});
/** A shard's mover bake declaration (`MoverBakeSchema`). */

/** Validate one shard's `MOVER_BAKE`, naming the shard on refusal. */
export function moverBake(slug: string, value: unknown): MoverBake {
  const parsed = v.safeParse(MoverBakeSchema, value);
  if (!parsed.success) throw new Error(`${slug}: generators/moverBake.ts MOVER_BAKE: ${parsed.issues.map(issue => issue.message).join('; ')}`);
  return parsed.output;
}

/** Admitted data contracts, independent of validator implementation metadata. */
/** HOST-AUDIT HA13: a mover's drawn owner (`view`). */
type MoverView =
  | { kind: 'object'; owner: string; order?: 'XYZ' | 'YXZ'; visibility?: 'enabled'; moor?: { look: string; water: number; cleats: [number, number] } }
  | { kind: 'chain'; owner: string };
export type MoverDataInput = ({
    id: string;
    entity: number;
    module: string;
    execution?: 'native';
    kind: 'platform' | 'chain' | 'static' | 'channel';
    at: {
        x: number;
        y: number;
        z: number;
    };
    euler: {
        x: number;
        y: number;
        z: number;
    };
    enabled: boolean;
    boxes: ({
        x: number;
        y: number;
        z: number;
        hx: number;
        hy: number;
        hz: number;
        rot: {
            x: number;
            y: number;
            z: number;
            w: number;
        };
    })[];
    chain?: {
        segments: ({
            x: number;
            y: number;
            z: number;
            rot: {
                x: number;
                y: number;
                z: number;
                w: number;
            };
            hz: number;
        })[];
        hx: number;
        hy: number;
        mass: number;
    };
    track?: v.InferInput<typeof MoverTrackSchema>;
    trigger?: v.InferInput<typeof MoverTriggerSchema>;
    driver?: v.InferInput<typeof MoverDriverSchema>;
    carry?: v.InferInput<typeof MoverCarrySchema>;
    atEnd?: v.InferInput<typeof MoverAtEndSchema>;
    restoreFrom?: v.InferInput<typeof MoverRestoreFromSchema>;
    tags?: (string)[];
    view?: MoverView;
    input: (number)[];
})[];
export type MoverData = ({
    id: string;
    entity: number;
    module: string;
    execution?: 'native';
    kind: 'platform' | 'chain' | 'static' | 'channel';
    at: {
        x: number;
        y: number;
        z: number;
    };
    euler: {
        x: number;
        y: number;
        z: number;
    };
    enabled: boolean;
    boxes: ({
        x: number;
        y: number;
        z: number;
        hx: number;
        hy: number;
        hz: number;
        rot: {
            x: number;
            y: number;
            z: number;
            w: number;
        };
    })[];
    chain?: {
        segments: ({
            x: number;
            y: number;
            z: number;
            rot: {
                x: number;
                y: number;
                z: number;
                w: number;
            };
            hz: number;
        })[];
        hx: number;
        hy: number;
        mass: number;
    };
    track?: v.InferOutput<typeof MoverTrackSchema>;
    trigger?: v.InferOutput<typeof MoverTriggerSchema>;
    driver?: v.InferOutput<typeof MoverDriverSchema>;
    carry?: v.InferOutput<typeof MoverCarrySchema>;
    atEnd?: v.InferOutput<typeof MoverAtEndSchema>;
    restoreFrom?: v.InferOutput<typeof MoverRestoreFromSchema>;
    tags?: (string)[];
    view?: MoverView;
    input: (number)[];
})[];
interface WorldMoversRowsInputFields {
    movers: MoverDataInput;
}
export type WorldMoversRowsInput = { [Key in keyof WorldMoversRowsInputFields]: WorldMoversRowsInputFields[Key] };
interface WorldMoversRowsFields {
    movers: MoverData;
}
export type WorldMoversRows = { [Key in keyof WorldMoversRowsFields]: WorldMoversRowsFields[Key] };
interface MoverBakeInputFields {
    capture: string;
    output?: 'typescript' | 'json' | undefined;
    execution?: 'native';
    modules: ({
        file: string;
        driver: 'ride' | 'hinge' | 'waves' | 'clip';
        emit?: {
            file: string;
            name: string;
            note: string;
        };
    })[];
}
export type MoverBakeInput = { [Key in keyof MoverBakeInputFields]: MoverBakeInputFields[Key] };
interface MoverBakeFields {
    capture: string;
    output: 'typescript' | 'json';
    execution?: 'native';
    modules: ({
        file: string;
        driver: 'ride' | 'hinge' | 'waves' | 'clip';
        emit?: {
            file: string;
            name: string;
            note: string;
        };
    })[];
}
type MoverBake = { [Key in keyof MoverBakeFields]: MoverBakeFields[Key] };
/** One local collider box of a mover (a `MoverData` row's `boxes` entry): centre, half extents and rotation. Shards
 * name it from here, not engine's `physics/mover` (SHARD-COMPAT SI3). */
type MoverBox = MoverData[number]['boxes'][number];
export type { MoverBake, MoverBox };
