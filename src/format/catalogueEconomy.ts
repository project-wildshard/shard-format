import * as v from 'valibot';
import { TIMED_SECONDS } from './item-template.ts';
// HOST-AUDIT HA30 (G19): a good's icon is the old four or a declared atlas cell
import { AtlasCellSchema } from './ui-icons.ts';
import type { AtlasCell } from './ui-icons.ts';

const key = v.pipe(v.string(), v.regex(/^[a-z][a-zA-Z0-9.:-]*$/u), v.maxLength(128));
const text = v.pipe(v.string(), v.maxLength(4096));
const finite = v.pipe(v.number(), v.finite(), v.minValue(-10000000), v.maxValue(10000000));
const count = v.pipe(finite, v.integer(), v.minValue(0));
const positive = v.pipe(count, v.minValue(1));
const effectText = v.pipe(v.string(), v.maxLength(512));
export const EconomyEffectIdSchema = v.pipe(effectText, v.regex(/^effect\./u)) as v.GenericSchema<`effect.${string}`>;
const tag = v.pipe(effectText, v.regex(/\./u)) as v.GenericSchema<`${string}.${string}`>;
const modifier = v.strictObject({ attr: key, op: v.picklist(['add', 'mul', 'override']), value: finite });
const effectFields = { id: EconomyEffectIdSchema, tags: v.pipe(v.array(tag), v.maxLength(32)),
  modifiers: v.pipe(v.array(modifier), v.maxLength(32)), grants: v.exactOptional(v.pipe(v.array(tag), v.maxLength(32))),
  stacking: v.union([v.literal('none'), v.strictObject({ max: v.pipe(positive, v.maxValue(1024)) })]),
  group: v.exactOptional(key), removes: v.exactOptional(v.pipe(v.array(EconomyEffectIdSchema), v.maxLength(32))) };
// HOST-AUDIT HA14 (HD38): a `timed` effect lasts `seconds` (a hit's own seconds win, item-template.ts), may `tick` an
// attribute every so often, and on a second application `refresh`es (renew the clock), `extend`s it or `add`s a stack
const timedEffect = v.strictObject({ ...effectFields, kind: v.literal('timed'), seconds: TIMED_SECONDS,
  tick: v.exactOptional(v.strictObject({ every: TIMED_SECONDS, attr: key, value: finite })), refresh: v.picklist(['renew', 'extend', 'add']) });
const effectSchema = v.variant('kind', [v.strictObject({ ...effectFields, kind: v.literal('permanent') }), timedEffect]);
const goodSchema = v.strictObject({ id: key, name: text, does: text, icon: v.union([AtlasCellSchema, v.picklist(['whetstone', 'heart', 'chart', 'cape'])]), price: count, needs: v.exactOptional(key) });

/** The unchanged effects/goods entries used by both loot and catalogue admission. */
export const CatalogueEconomyRegistrationSchema: v.StrictObjectSchema<{ readonly effects: v.GenericSchema<CatalogueEconomyRegistrationRowsInput['effects'], CatalogueEconomyRegistrationRows['effects']>; readonly goods: v.GenericSchema<CatalogueEconomyRegistrationRowsInput['goods'], CatalogueEconomyRegistrationRows['goods']>; }, undefined> = v.strictObject({
  effects: v.pipe(v.array(effectSchema), v.maxLength(128)), goods: v.pipe(v.array(goodSchema), v.maxLength(64)),
});
/** Shared identity/reference law; projection never changes the authored order. */
/** HOST-AUDIT HA14 (HD38): a timed effect that adds a stack on a second application says how many it holds. */
function stacksWithoutMax(effect: Readonly<{ kind: string; stacking: unknown }>): boolean {
  return effect.kind === 'timed' && 'refresh' in effect && effect.refresh === 'add' && effect.stacking === 'none';
}
export function catalogueEconomyRules(row: v.InferOutput<typeof CatalogueEconomyRegistrationSchema>): string[] {
  const errors: string[] = [], effects = new Set(row.effects.map(effect => effect.id)), goods = new Set(row.goods.map(good => good.id));
  if (effects.size !== row.effects.length || goods.size !== row.goods.length) errors.push('unique economy effects and goods');
  if (row.goods.some(good => good.needs !== undefined && (!goods.has(good.needs) || good.needs === good.id))) errors.push('economy good prerequisite');
  if (row.effects.some(effect => effect.removes?.some(id => !effects.has(id)) === true)) errors.push('economy effect reference');
  if (row.effects.some((effect: Readonly<{ kind: string; stacking: unknown }>): boolean => stacksWithoutMax(effect))) { errors.push('a stacking timed effect has a stack max'); }
  return errors;
}
/** Bounded catalogue-only projection; the defining loot grammar stays shared. */
export const CatalogueEconomySchema: v.GenericSchema<CatalogueEconomyInput, CatalogueEconomy> = v.pipe(CatalogueEconomyRegistrationSchema,
  v.check(row => catalogueEconomyRules(row).length === 0, 'Valid catalogue economy references'));


/** Admitted data contracts, independent of validator implementation metadata. */
export type CatalogueEconomyRegistrationRowsInput = CatalogueEconomyRegistrationRows;
interface CatalogueEconomyRegistrationRowsFields {
    effects: ({
        id: `effect.${string}`;
        kind: 'permanent';
        tags: (`${string}.${string}`)[];
        modifiers: ({
            attr: string;
            op: 'add' | 'mul' | 'override';
            value: number;
        })[];
        grants?: (`${string}.${string}`)[];
        stacking: ('none') | ({
            max: number;
        });
        group?: string;
        removes?: (`effect.${string}`)[];
    } | {
        id: `effect.${string}`;
        kind: 'timed';
        seconds: number;
        tick?: { every: number; attr: string; value: number };
        refresh: 'renew' | 'extend' | 'add';
        tags: (`${string}.${string}`)[];
        modifiers: ({
            attr: string;
            op: 'add' | 'mul' | 'override';
            value: number;
        })[];
        grants?: (`${string}.${string}`)[];
        stacking: ('none') | ({
            max: number;
        });
        group?: string;
        removes?: (`effect.${string}`)[];
    })[];
    goods: ({
        id: string;
        name: string;
        does: string;
        icon: AtlasCell | 'whetstone' | 'heart' | 'chart' | 'cape';
        price: number;
        needs?: string;
    })[];
}
export type CatalogueEconomyRegistrationRows = { [Key in keyof CatalogueEconomyRegistrationRowsFields]: CatalogueEconomyRegistrationRowsFields[Key] };
export type CatalogueEconomyInput = CatalogueEconomyRegistrationRowsInput;
export type CatalogueEconomy = CatalogueEconomyRegistrationRows;
