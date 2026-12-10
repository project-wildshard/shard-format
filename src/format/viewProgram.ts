import * as v from 'valibot';
import { VIEW_SOUND } from './view-sound.ts';
import { VIEW_WORLD_FIELD } from './view-world-field.ts';

const id = v.pipe(v.string(), v.minLength(1), v.maxLength(128)), finite = v.pipe(v.number(), v.finite());
const count = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
/** The parameters of each ground-tell shape, in the order its owner draws it (engine/fx/groundTell `ring` / `lane` / `wedge`). */
export const VIEW_TELL_SHAPES = {
  ring: ['x', 'z', 'radius', 'alpha'], lane: ['x', 'z', 'x1', 'z1', 'width', 'alpha'], wedge: ['x', 'z', 'yaw', 'reach', 'fill', 'alpha'],
} as const;
export type ViewTellShape = keyof typeof VIEW_TELL_SHAPES;
const tellParams = ['x', 'z', 'radius', 'x1', 'z1', 'width', 'yaw', 'reach', 'fill', 'alpha'] as const;
/** The one shape whose parameters are exactly `params` (each once), or null. */
export function viewTellShape(params: readonly string[]): ViewTellShape | null {
  for (const shape of ['ring', 'lane', 'wedge'] as const) {
    const want: readonly string[] = VIEW_TELL_SHAPES[shape];
    if (params.length === want.length && want.every(param => params.filter(row => row === param).length === 1)) return shape;
  }
  return null;
}
/** A target: an object its owner lends by id, or the actor bound to one slot of a pool. */
const ref: v.GenericSchema<ViewTargetRefInput, ViewTargetRef> = v.union([id, v.strictObject({ pool: id, slot: count(0, 63), part: v.exactOptional(id) })]);
const uniqueCues = (rows: readonly string[]): boolean => new Set(rows).size === rows.length;
const cues = v.pipe(v.array(id), v.nonEmpty(), v.maxLength(VIEW_SOUND.cues), v.check<string[], string>(uniqueCues, 'Each view sound cue once'));
const sounds = v.strictObject({ cues, capacity: count(VIEW_SOUND.least, VIEW_SOUND.capacity) });
/** Codex HA7 r1: one view command record's bytes (the sim lanes' kind-10 record). */
const COMMAND_BYTES = 64;
/** A row that lends no records. */
const NO_COMMANDS = 0;
/** Codex HA7 r1/r2: the lane's command records (`sounds` and `worldFields` share one capacity) leave room in `ioBytes`
 *  for the header and the other regions: the records alone must be smaller than the IO. A lower bound only: the engine
 *  lays out the whole IO (header, directory, bindings, samples and every region) and sizes it itself. */
function commandsFitIo(rows: Readonly<{ budget: Readonly<{ ioBytes: number }>; sounds?: Readonly<{ capacity: number }>; worldFields?: Readonly<{ capacity: number }> }>): boolean {
  return ((rows.sounds?.capacity ?? NO_COMMANDS) + (rows.worldFields?.capacity ?? NO_COMMANDS)) * COMMAND_BYTES < rows.budget.ioBytes;
}
/** HOST-AUDIT HA7 (Wave 2): the `view.worldField` (106) records a frame may write. */
const worldFields = v.strictObject({ capacity: count(VIEW_WORLD_FIELD.least, VIEW_WORLD_FIELD.capacity) });
/** A per-instance attribute a batch writes: its name and how many components of each copy's (1 to 4). */
const attribute = v.strictObject({ name: id, itemSize: count(1, 4) });
const BATCH_ATTRIBUTES = 2;
const VIEW_DRAWS = 8;
const VIEW_CHANNELS = 512;
const DRAW_CAPACITY = 4096;
const LEAST = 1;
const attributeList = v.pipe(v.array(attribute), v.minLength(LEAST), v.maxLength(BATCH_ATTRIBUTES));
interface BatchAttributes { readonly attribute?: unknown; readonly attributes?: readonly Readonly<{ name: string }>[] }
/** HA16: a batch writes one attribute or a list of them, never both. */
function oneAttributeForm(row: Readonly<BatchAttributes>): boolean { return row.attribute === undefined || row.attributes === undefined; }
/** HA16: a batch's attributes are named once each. */
function attributesNamedOnce(row: Readonly<BatchAttributes>): boolean {
  const names = (row.attributes ?? []).map((entry: Readonly<{ name: string }>): string => entry.name);
  return new Set(names).size === names.length;
}
const batchRow = v.strictObject({ draw: id, capacity: count(LEAST, DRAW_CAPACITY), attribute: v.exactOptional(attribute), attributes: v.exactOptional(attributeList) });
const batch = v.pipe(batchRow, v.check<v.InferOutput<typeof batchRow>, string>(oneAttributeForm, 'A view batch names its attribute or its attributes, not both'),
  v.check<v.InferOutput<typeof batchRow>, string>(attributesNamedOnce, 'A view batch names each attribute once'));
/** HA16: each program draw's id once. */
function drawsNamedOnce(rows: readonly Readonly<{ id: string }>[]): boolean { return new Set(rows.map((row: Readonly<{ id: string }>): string => row.id)).size === rows.length; }
/** Codex HA16 r1: a batch on one of the program's own draws writes no more copies a frame than the draw holds. */
function batchesFitDraws(rows: Readonly<{ draws?: readonly Readonly<{ id: string; capacity: number }>[]; batches?: readonly Readonly<{ draw: string; capacity: number }>[] }>): boolean {
  const owned = new Map((rows.draws ?? []).map((row: Readonly<{ id: string; capacity: number }>): [string, number] => [row.id, row.capacity]));
  return (rows.batches ?? []).every((row: Readonly<{ draw: string; capacity: number }>): boolean => row.capacity <= (owned.get(row.draw) ?? row.capacity));
}
const drawRow = v.strictObject({ id, library: id, capacity: count(LEAST, DRAW_CAPACITY) });
/** HOST-AUDIT HA19 (Wave 2): at most this many puff pools a program, each of at most this many spheres (the engine's
 *  dome puff pool's own bound). */
const VIEW_PUFF_POOLS = 8;
const PUFF_COUNT = 16;
const COLOUR_MIN = 0;
const COLOUR_MAX = 16;
const colour = v.pipe(v.number(), v.finite(), v.minValue(COLOUR_MIN), v.maxValue(COLOUR_MAX));
/** Codex HA19 r1/r2: a pool's sphere names (`<id>.<n>`, n to 15) stay inside a target reference's 128 characters. */
const PUFF_ID_LENGTH = 125;
const puffId = v.pipe(v.string(), v.minLength(LEAST), v.maxLength(PUFF_ID_LENGTH));
const puffRow = v.strictObject({ id: puffId, color: v.strictTuple([colour, colour, colour]), count: count(LEAST, PUFF_COUNT) });
/** Codex HA19 r1: a channel or transform naming a pool's sphere names one the pool has (`<id>.<n>`, n under its count). */
const SPHERE_SLOT = /^(?<slot>0|[1-9]\d*)$/u;
/** Codex HA19 r2/r3: What a program may do to a puff sphere: show it, set its uniforms (its alpha is `uAlpha`), place it. */
const SPHERE_USES: ReadonlySet<string> = new Set(['channel:visible', 'channel:uniform', 'transform:object']);
/** Codex HA19 r3: a pool's name with a numeric tail names a sphere; any other tail is another owner's object. */
const NUMERIC_TAIL = /^\d+$/u;
type PuffPool = Readonly<{ id: string; count: number }>;
type SphereUse = Readonly<{ use: string; object: string }>;
/** A channel's or transform's use of its object, as `<side>:<kind>`, when it names one. */
function sphereUse(side: string, row: unknown): SphereUse[] {
  if (typeof row !== 'object' || row === null || !('object' in row) || typeof row.object !== 'string' || !('kind' in row) || typeof row.kind !== 'string') {
    return [];
  }
  return [{ use: `${side}:${row.kind}`, object: row.object }];
}
/** The pool that owns a sphere name: the longest pool id it starts with (a pool `lead.inner` beside a pool `lead`). */
function sphereOwner(pools: readonly PuffPool[], object: string): PuffPool | undefined {
  const owners = pools.filter((pool: PuffPool): boolean => object.startsWith(`${pool.id}.`));
  const longest = Math.max(...owners.map((pool: PuffPool): number => pool.id.length));
  return owners.find((pool: PuffPool): boolean => pool.id.length === longest);
}
function puffSpheresHeld(rows: Readonly<{ puffs?: readonly PuffPool[]; channels: readonly unknown[]; transforms: readonly unknown[] }>): boolean {
  const pools = rows.puffs ?? [];
  const named = [...rows.channels.flatMap((row: unknown): SphereUse[] => sphereUse('channel', row)), ...rows.transforms.flatMap((row: unknown): SphereUse[] => sphereUse('transform', row))];
  return named.every(({ use, object }: SphereUse): boolean => {
    const owner = sphereOwner(pools, object);
    if (owner === undefined) {
      return true;
    }
    const tail = object.slice(owner.id.length + LEAST);
    if (!NUMERIC_TAIL.test(tail)) {
      return true;
    }
    const slot = SPHERE_SLOT.exec(tail)?.groups?.['slot'];
    return slot !== undefined && Number(slot) < owner.count && SPHERE_USES.has(use);
  });
}
/** HA19: each puff pool's id once. */
function puffsNamedOnce(rows: readonly Readonly<{ id: string }>[]): boolean { return new Set(rows.map((row: Readonly<{ id: string }>): string => row.id)).size === rows.length; }
const puffs = v.pipe(v.array(puffRow), v.maxLength(VIEW_PUFF_POOLS), v.check<v.InferOutput<typeof puffRow>[], string>(puffsNamedOnce, 'Each view puff pool id once'));
const draws = v.pipe(v.array(drawRow), v.maxLength(VIEW_DRAWS), v.check<v.InferOutput<typeof drawRow>[], string>(drawsNamedOnce, 'Each view draw id once'));
/**
 * G600 L7: a view module (SCRIPT-ABI v2, lane 3) and where its frame comes from and lands, as rows
 * (engine/script/viewProgram). `pools` name a native group's ordered actor slots (group, count, the named finite fields
 * each slot reports); a slot keeps its actor through death and is freed only on despawn, and a new identity in a slot
 * starts without interpolation. `samples` are the one binding's public columns in order: the player's position, yaw or
 * horizontal speed, the page clock (its system's frame time, seconds), a named finite value of a numeric snapshot its owner lends (read each frame, never written back), a registry piece's floor under the player (present 0 / 1, its height, 0 when absent), a constant, or
 * a pool's block (per slot: present, x, y, z, yaw, alive, the ground under it, then its fields). `channels` are the channel bank in order:
 * added to the camera every displayed frame (the last landed bank between scheduled frames), or written on landing to a
 * lent look's parameter, a target's visibility (value > 0.5), its materials' opacity, colour (a base colour times the
 * value) or a named uniform, a named visual field of a slot's actor, or one component of one copy's instanced attribute.
 * A slot target may name a `part`, a child of the actor's object. A `cell` channel writes a numeric cell its owner lends
 * by id (the owner reads it after the program's frame, as it reads its own). A `tell` channel is one parameter of a ground
 * tell its owner lends by id: a tell's channels name exactly one shape's parameters (VIEW_TELL_SHAPES), and on landing the
 * tell draws that shape from them (draped on the terrain, as its owner draws it) or hides at an alpha of 0.01 or less;
 * a negative alpha leaves the tell as it is for that landing (no draw and no hide).
 * `transforms` are the transform positions in order: a target's local
 * matrix, a named bone under it, or one copy of a lent instanced draw. `arrays` are numeric arrays its owner lends by id
 * (read whole once a frame, never written back: a field's cells, a grid's heights), `length` values each. `batches` are
 * instanced draws its owner lends by id that a frame writes in bulk: how many copies draw, then up to `capacity` changed
 * copies from a first index, each its matrix (inside `bounds`) and, with `attribute`, that many components of a named
 * per-instance attribute, or with `attributes` (one or two, HOST-AUDIT HA16) each one's components in order (a posed
 * draw's two pose attributes); a frame that writes none keeps the draw as it was. `draws` are posed draws the program
 * owns (HA16): each a posed library's instanced draw of up to `capacity` copies, added to the scene and lent to its own
 * batches under its id, so a module poses a shard's wildlife without an owner lending the draw. `puffs` are dome puff pools the program owns (HA19), lent to its own
 * channels and transforms as objects `<id>.<n>`. `sounds` are the cues a frame may play (each
 * a cue id its shard declares), as view sound records (view-sound.ts): a one-shot voice at a world point or
 * unplaced, with a gain. `worldFields` lets a frame write the shard's `script` world fields as
 * `view.worldField` records (view-world-field.ts, which says how command records sit on the view lane). The two
 * `capacity` values sum to one pool of records a frame that either may spend. A
 * program sampling a piece or a group its owner lacks installs nothing. Client-only; nothing
 * reaches the sim or a save.
 */
export const ViewProgramSchema: v.GenericSchema<ViewProgramRowsInput, ViewProgramRows> = v.pipe(v.strictObject({
  /** it runs in its own update system (`system`, ordered `before` others), or inline where its owner calls the frame slot
   * the owner lends (`slot`: the program builds once the owner has lent the slot, after the values, cells and tells it lends) */
  system: v.exactOptional(id), before: v.optional(v.pipe(v.array(id), v.maxLength(16)), []), slot: v.exactOptional(id),
  /** `ioBytes` up to the admission's own bound (a lane's fixed pages hold its IO: view arrays and batches need room) */
  budget: v.strictObject({ pages: count(1, 4), ioBytes: count(16, 4 * 65536), fuel: count(1, 10_000_000), targetMs: v.pipe(finite, v.minValue(0.01), v.maxValue(16)) }),
  pools: v.optional(v.pipe(v.array(v.strictObject({ id, group: id, count: count(1, 64), fields: v.pipe(v.array(id), v.maxLength(16)) })), v.maxLength(8)), []),
  samples: v.pipe(v.array(v.variant('kind', [
    v.strictObject({ kind: v.literal('player'), field: v.picklist(['x', 'y', 'z', 'yaw', 'speed']) }),
    v.strictObject({ kind: v.literal('floor'), piece: id, field: v.picklist(['present', 'height']) }),
    v.strictObject({ kind: v.literal('constant'), value: finite }),
    v.strictObject({ kind: v.literal('clock') }),
    v.strictObject({ kind: v.literal('pool'), pool: id }),
    v.strictObject({ kind: v.literal('value'), source: id, field: id }),
  ])), v.minLength(1), v.maxLength(64)),
  channels: v.pipe(v.array(v.variant('kind', [
    v.strictObject({ kind: v.literal('camera'), field: v.picklist(['x', 'y', 'z', 'pitch', 'yaw', 'roll']) }),
    v.strictObject({ kind: v.literal('look'), look: id, param: id }),
    v.strictObject({ kind: v.literal('visible'), object: ref }),
    v.strictObject({ kind: v.literal('opacity'), object: ref }),
    v.strictObject({ kind: v.literal('uniform'), object: ref, uniform: id }),
    v.strictObject({ kind: v.literal('color'), object: ref, color: v.tuple([finite, finite, finite]) }),
    v.strictObject({ kind: v.literal('field'), pool: id, slot: count(0, 63), field: id }),
    v.strictObject({ kind: v.literal('attribute'), object: id, attribute: id, index: count(0, 65535), component: count(0, 3) }),
    v.strictObject({ kind: v.literal('cell'), cell: id }),
    v.strictObject({ kind: v.literal('tell'), tell: id, param: v.picklist(tellParams) }),
  // HOST-AUDIT HA16: 512, so a module can write two visual fields to every slot of four 32-slot pools beside its own
  ])), v.maxLength(VIEW_CHANNELS)),
  transforms: v.pipe(v.array(v.variant('kind', [
    v.strictObject({ kind: v.literal('object'), object: ref }),
    v.strictObject({ kind: v.literal('bone'), object: ref, bone: id }),
    v.strictObject({ kind: v.literal('instance'), object: id, index: count(0, 65535) }),
  ])), v.maxLength(256), v.check(rows => new Set(rows.map(row => JSON.stringify(row))).size === rows.length, 'One transform position per target')),
  arrays: v.exactOptional(v.pipe(v.array(v.strictObject({ id, length: count(1, 8192) })), v.maxLength(8))),
  batches: v.exactOptional(v.pipe(v.array(batch), v.maxLength(8))),
  /** HOST-AUDIT HA16: posed draws the program owns, each a posed library (a named product file, as a page draw's) drawn
   *  `capacity` copies at most, added to the scene and lent to its own batches under `id` */
  draws: v.exactOptional(draws),
  /** HOST-AUDIT HA19 (Wave 2): puff pools the program owns, each `count` dome spheres in `color` (linear, above 1 glows),
   *  hidden, added to the scene and lent to its own channels and transforms as objects `<id>.<n>` (n from 0): a module
   *  bursts a puff by placing and scaling it (an `object` transform), showing it (`visible`) and writing its `uAlpha` and
   *  `uTime` uniforms each frame, as a quest view host drew its puffs */
  puffs: v.exactOptional(puffs),
  sounds: v.exactOptional(sounds),
  /** HOST-AUDIT HA7 (Wave 2): the shard's `script` world fields a frame may write, as `view.worldField` (106) command
   *  records (view-world-field.ts); `capacity` joins `sounds.capacity` in one shared pool */
  worldFields: v.exactOptional(worldFields),
  /** a written matrix's translation length, column scale range and normalized column cross-dot stay inside these */
  bounds: v.strictObject({ translation: v.pipe(finite, v.minValue(0)), scale: v.tuple([v.pipe(finite, v.minValue(0)), v.pipe(finite, v.minValue(0))]), shear: v.pipe(finite, v.minValue(0), v.maxValue(1)) }),
}), v.check(rows => (rows.system === undefined) !== (rows.slot === undefined) && (rows.slot === undefined || rows.before.length === 0),
  'A view program runs in one update system or one owner slot'), v.check(rows => {
  const pools = new Map(rows.pools.map(pool => [pool.id, pool.count]));
  const refs = [...rows.channels, ...rows.transforms].flatMap<Exclude<ViewTargetRef, string>>(row => 'object' in row && typeof row.object === 'object' ? [row.object] : 'pool' in row ? [row] : []);
  return pools.size === rows.pools.length && rows.samples.every(row => row.kind !== 'pool' || pools.has(row.pool))
    && refs.every(row => row.slot < (pools.get(row.pool) ?? 0));
}, 'Pools are unique and every pool reference names a declared slot'), v.check(rows => {
  const tells = new Map<string, string[]>();
  for (const row of rows.channels) if (row.kind === 'tell') tells.set(row.tell, [...(tells.get(row.tell) ?? []), row.param]);
  return [...tells.values()].every(params => viewTellShape(params) !== null);
}, 'Each tell names exactly one shape\'s parameters, each once'), v.check<ViewProgramRows, string>(batchesFitDraws, 'A batch writes no more copies than its own draw holds'),
v.check<ViewProgramRows, string>(puffSpheresHeld, 'A view puff sphere is one its pool holds'),
v.check<ViewProgramRows, string>(commandsFitIo, 'A view program\'s command records fit inside its IO'));



/** Admitted data contracts, independent of validator implementation metadata. */
export type ViewTargetRefInput = ViewTargetRef;
export type ViewTargetRef = (string) | ({
    pool: string;
    slot: number;
    part?: string;
});
interface ViewProgramRowsInputFields {
    system?: string;
    before?: (string)[] | undefined;
    slot?: string;
    budget: {
        pages: number;
        ioBytes: number;
        fuel: number;
        targetMs: number;
    };
    pools?: ({
        id: string;
        group: string;
        count: number;
        fields: (string)[];
    })[] | undefined;
    samples: (({
        kind: 'player';
        field: 'x' | 'y' | 'z' | 'yaw' | 'speed';
    }) | ({
        kind: 'floor';
        piece: string;
        field: 'present' | 'height';
    }) | ({
        kind: 'constant';
        value: number;
    }) | ({
        kind: 'clock';
    }) | ({
        kind: 'pool';
        pool: string;
    }) | ({
        kind: 'value';
        source: string;
        field: string;
    }))[];
    channels: (({
        kind: 'camera';
        field: 'x' | 'y' | 'z' | 'pitch' | 'yaw' | 'roll';
    }) | ({
        kind: 'look';
        look: string;
        param: string;
    }) | ({
        kind: 'visible';
        object: ViewTargetRefInput;
    }) | ({
        kind: 'opacity';
        object: ViewTargetRefInput;
    }) | ({
        kind: 'uniform';
        object: ViewTargetRefInput;
        uniform: string;
    }) | ({
        kind: 'color';
        object: ViewTargetRefInput;
        color: [
            number,
            number,
            number
        ];
    }) | ({
        kind: 'field';
        pool: string;
        slot: number;
        field: string;
    }) | ({
        kind: 'attribute';
        object: string;
        attribute: string;
        index: number;
        component: number;
    }) | ({
        kind: 'cell';
        cell: string;
    }) | ({
        kind: 'tell';
        tell: string;
        param: (typeof tellParams)[number];
    }))[];
    transforms: (({
        kind: 'object';
        object: ViewTargetRefInput;
    }) | ({
        kind: 'bone';
        object: ViewTargetRefInput;
        bone: string;
    }) | ({
        kind: 'instance';
        object: string;
        index: number;
    }))[];
    arrays?: ({
        id: string;
        length: number;
    })[];
    batches?: ({
        draw: string;
        capacity: number;
        attribute?: {
            name: string;
            itemSize: number;
        };
        attributes?: ({
            name: string;
            itemSize: number;
        })[];
    })[];
    draws?: ({
        id: string;
        library: string;
        capacity: number;
    })[];
    puffs?: ({
        id: string;
        color: [
            number,
            number,
            number
        ];
        count: number;
    })[];
    sounds?: {
        cues: (string)[];
        capacity: number;
    };
    worldFields?: {
        capacity: number;
    };
    bounds: {
        translation: number;
        scale: [
            number,
            number
        ];
        shear: number;
    };
}
export type ViewProgramRowsInput = { [Key in keyof ViewProgramRowsInputFields]: ViewProgramRowsInputFields[Key] };
interface ViewProgramRowsFields {
    system?: string;
    before: (string)[];
    slot?: string;
    budget: {
        pages: number;
        ioBytes: number;
        fuel: number;
        targetMs: number;
    };
    pools: ({
        id: string;
        group: string;
        count: number;
        fields: (string)[];
    })[];
    samples: (({
        kind: 'player';
        field: 'x' | 'y' | 'z' | 'yaw' | 'speed';
    }) | ({
        kind: 'floor';
        piece: string;
        field: 'present' | 'height';
    }) | ({
        kind: 'constant';
        value: number;
    }) | ({
        kind: 'clock';
    }) | ({
        kind: 'pool';
        pool: string;
    }) | ({
        kind: 'value';
        source: string;
        field: string;
    }))[];
    channels: (({
        kind: 'camera';
        field: 'x' | 'y' | 'z' | 'pitch' | 'yaw' | 'roll';
    }) | ({
        kind: 'look';
        look: string;
        param: string;
    }) | ({
        kind: 'visible';
        object: ViewTargetRef;
    }) | ({
        kind: 'opacity';
        object: ViewTargetRef;
    }) | ({
        kind: 'uniform';
        object: ViewTargetRef;
        uniform: string;
    }) | ({
        kind: 'color';
        object: ViewTargetRef;
        color: [
            number,
            number,
            number
        ];
    }) | ({
        kind: 'field';
        pool: string;
        slot: number;
        field: string;
    }) | ({
        kind: 'attribute';
        object: string;
        attribute: string;
        index: number;
        component: number;
    }) | ({
        kind: 'cell';
        cell: string;
    }) | ({
        kind: 'tell';
        tell: string;
        param: (typeof tellParams)[number];
    }))[];
    transforms: (({
        kind: 'object';
        object: ViewTargetRef;
    }) | ({
        kind: 'bone';
        object: ViewTargetRef;
        bone: string;
    }) | ({
        kind: 'instance';
        object: string;
        index: number;
    }))[];
    arrays?: ({
        id: string;
        length: number;
    })[];
    batches?: ({
        draw: string;
        capacity: number;
        attribute?: {
            name: string;
            itemSize: number;
        };
        attributes?: ({
            name: string;
            itemSize: number;
        })[];
    })[];
    draws?: ({
        id: string;
        library: string;
        capacity: number;
    })[];
    puffs?: ({
        id: string;
        color: [
            number,
            number,
            number
        ];
        count: number;
    })[];
    sounds?: {
        cues: (string)[];
        capacity: number;
    };
    worldFields?: {
        capacity: number;
    };
    bounds: {
        translation: number;
        scale: [
            number,
            number
        ];
        shear: number;
    };
}
export type ViewProgramRows = { [Key in keyof ViewProgramRowsFields]: ViewProgramRowsFields[Key] };
