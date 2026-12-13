import * as v from 'valibot';
import { BuildingLifeLookSchema, BuildingLifeRowsSchema, type BuildingLifeRows } from './buildings.ts';
import { WorldSceneWeldSchema, SceneFileReferenceSchema, type WorldSceneWeld } from './worldSceneWeld.ts';
import { PageWaterBindingSchema } from './pagePreparation.ts';
import { isJsonData } from './json.ts';

const n = v.pipe(v.number(), v.finite()), id = v.pipe(v.string(), v.minLength(1), v.maxLength(512));
const point = { x: n, y: n, z: n }, count = v.pipe(n, v.integer(), v.minValue(0));
const floor = v.strictObject({ ...point, hw: n, hd: n, rot: n }), tier = v.picklist(['phone', 'desktop']);
/** Client-only forest cover and living settlements, with native resources by id. */
export const ForestPageSchema: v.GenericSchema<ForestPageRowsInput, ForestPageRows> = v.pipe(v.unknown(), v.check(isJsonData, 'Forest page requires JSON rows'), v.strictObject({
  water: PageWaterBindingSchema, treeLooks: v.pipe(v.array(v.strictObject({ look: id, band: v.picklist(['trunk', 'cards', 'twigs', 'far']), fade: id, viewer: id })), v.maxLength(4)),
  id, graphs: v.array(id), wildlife: id,
  streams: v.strictObject({ group: id, water: id, spray: id }),
  sliceMs: v.pipe(n, v.minValue(1), v.maxValue(100)),
  /** G748: beyond the render ring the entered cell draws its own near view for its occupied tiles (game/shardfile/farStandIn) */
  farStandIn: v.exactOptional(v.literal(true)),
  // HOST-AUDIT HA12 (cabin life): the hearth params the page writes each frame are absent when the hearth's look reads the
  // graph inputs `keyLightColour`, `lampLevel` and `nightLevel` itself; the five come together or not at all
  buildings: v.pipe(v.strictObject({ id, root: id, shells: id, life: BuildingLifeLookSchema,
    shared: id, shadow: id, sites: id,
    late: v.exactOptional(v.strictObject({ at: v.tuple([n, n]), materials: v.pipe(v.array(id), v.maxLength(128), v.check(rows => new Set(rows).size === rows.length)) })),
    variants: v.pipe(v.array(v.strictObject({ tier: v.picklist(['phone', 'desktop']), shadow: v.boolean(), shared: v.boolean(), ...SceneFileReferenceSchema.entries })), v.maxLength(8)),
    light: v.strictObject({ count: v.pipe(count, v.maxValue(4)), color: n, intensity: n, distance: n, decay: n }),
    hearth: v.exactOptional(id), sunParam: v.exactOptional(id), lampsParam: v.exactOptional(id), shadeParam: v.exactOptional(id), nightShade: v.exactOptional(n), sightSlack: n,
    material: id, save: id, floors: v.pipe(v.array(floor), v.maxLength(128)), firePits: v.pipe(v.array(v.strictObject(point)), v.maxLength(16)),
  }), v.check(row => new Set([row.hearth, row.sunParam, row.lampsParam, row.shadeParam, row.nightShade].map(value => value === undefined)).size === 1,
    'Forest page hearth params come all together or not at all')), props: v.pipe(v.array(id), v.maxLength(3)),
  /** `appearance`: the cover appearance book holding `texture`. HOST-AUDIT HA12: the page draws no floor cover of its own
   *  (the shard places it as `world/scenes` placements) */
  lanterns: v.strictObject({ appearance: id, texture: id, color: n, size: n, order: n, range: n, day: n, flicker: v.tuple([n, n, n, n]),
    light: v.strictObject({ color: n, intensity: n, distance: n, decay: n }), rows: v.pipe(v.array(v.strictObject({ id, at: v.tuple([n, n, n]) })), v.maxLength(16)) }),
  landmarks: v.pipe(v.array(v.union([v.strictObject({ place: id, tier: v.exactOptional(tier) }), v.strictObject({ object: id, tier: v.exactOptional(tier) })])), v.maxLength(48)),
}));

/** Native living fields shared by direct documents and bounded graph pages. */
export const LivingPageFieldsSchema: v.ObjectSchema<{ readonly graph: v.GenericSchema<unknown, WorldSceneWeld>; readonly life: v.GenericSchema<unknown, BuildingLifeRows>; readonly geometry: v.ArraySchema<v.ObjectSchema<{ readonly key: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 512, undefined>]>; readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 512, undefined>]>; readonly source: v.ObjectSchema<{ readonly library: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 512, undefined>]>; readonly model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 512, undefined>]>; }, undefined>; }, undefined>, undefined>; }, undefined> = v.object({ graph: WorldSceneWeldSchema, life: BuildingLifeRowsSchema,
  geometry: v.array(v.object({ key: id, id, source: v.object({ library: id, model: id }) })) });
export const LivingPageInputSchema: v.GenericSchema<LivingPageInputRowsInput, LivingPageInputRows> = LivingPageFieldsSchema;
export const LivingPageSitesSchema: v.GenericSchema<LivingPageSitesRowsInput, LivingPageSitesRows> = v.strictObject({ buildings: v.array(v.strictObject({ id, index: count, root: id, standalone: v.boolean() })),
  roofs: v.array(v.strictObject({ x: n, z: n, rot: n, w: n, d: n })) });


/** Admitted data contracts, independent of validator implementation metadata. */
export type ForestPageRowsInput = unknown;
interface ForestPageRowsFields {
    water: v.InferOutput<typeof PageWaterBindingSchema>;
    treeLooks: ({
        look: string;
        band: 'trunk' | 'cards' | 'twigs' | 'far';
        fade: string;
        viewer: string;
    })[];
    id: string;
    graphs: (string)[];
    wildlife: string;
    streams: {
        group: string;
        water: string;
        spray: string;
    };
    sliceMs: number;
    farStandIn?: true;
    buildings: {
        late?: { at: [number, number]; materials: string[] };
        id: string;
        root: string;
        shells: string;
        life: v.InferOutput<typeof BuildingLifeLookSchema>;
        shared: string;
        shadow: string;
        sites: string;
        variants: ({
            tier: 'phone' | 'desktop';
            shadow: boolean;
            shared: boolean;
            file: string;
            member?: number;
        })[];
        light: {
            count: number;
            color: number;
            intensity: number;
            distance: number;
            decay: number;
        };
        hearth?: string;
        sunParam?: string;
        lampsParam?: string;
        shadeParam?: string;
        nightShade?: number;
        sightSlack: number;
        material: string;
        save: string;
        floors: ({
            hw: number;
            hd: number;
            rot: number;
        } & {
            x: number;
            y: number;
            z: number;
        })[];
        firePits: ({
            x: number;
            y: number;
            z: number;
        })[];
    };
    props: (string)[];
    lanterns: {
        appearance: string;
        texture: string;
        color: number;
        size: number;
        order: number;
        range: number;
        day: number;
        flicker: [
            number,
            number,
            number,
            number
        ];
        light: {
            color: number;
            intensity: number;
            distance: number;
            decay: number;
        };
        rows: ({
            id: string;
            at: [
                number,
                number,
                number
            ];
        })[];
    };
    landmarks: (({
        place: string;
        tier?: 'phone' | 'desktop';
    }) | ({
        object: string;
        tier?: 'phone' | 'desktop';
    }))[];
}
export type ForestPageRows = { [Key in keyof ForestPageRowsFields]: ForestPageRowsFields[Key] };
interface LivingPageInputRowsInputFields {
    graph: v.InferInput<typeof WorldSceneWeldSchema>;
    life: v.InferInput<typeof BuildingLifeRowsSchema>;
    geometry: ({
        key: string;
        id: string;
        source: {
            library: string;
            model: string;
        };
    })[];
}
export type LivingPageInputRowsInput = { [Key in keyof LivingPageInputRowsInputFields]: LivingPageInputRowsInputFields[Key] };
interface LivingPageInputRowsFields {
    graph: v.InferOutput<typeof WorldSceneWeldSchema>;
    life: v.InferOutput<typeof BuildingLifeRowsSchema>;
    geometry: ({
        key: string;
        id: string;
        source: {
            library: string;
            model: string;
        };
    })[];
}
export type LivingPageInputRows = { [Key in keyof LivingPageInputRowsFields]: LivingPageInputRowsFields[Key] };
export type LivingPageSitesRowsInput = LivingPageSitesRows;
interface LivingPageSitesRowsFields {
    buildings: ({
        id: string;
        index: number;
        root: string;
        standalone: boolean;
    })[];
    roofs: ({
        x: number;
        z: number;
        rot: number;
        w: number;
        d: number;
    })[];
}
export type LivingPageSitesRows = { [Key in keyof LivingPageSitesRowsFields]: LivingPageSitesRowsFields[Key] };
