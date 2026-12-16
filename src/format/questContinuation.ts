import * as v from 'valibot';
import { isJsonData } from './json.ts';
import { LootBagSchema } from './lootBag.ts';

const id = v.pipe(v.string(), v.minLength(1), v.maxLength(256));
const lootBefore = v.pipe(v.array(id), v.maxLength(64)), optionalId = v.exactOptional(id);
/** HOST-AUDIT HA19 (0.118): the shop's stall by file (`shop`) or by the quest table's `stalls` row (`stall`), once. */
const shopOnce = (row: Readonly<{ shop?: string; stall?: string }>): boolean => (row.shop === undefined) !== (row.stall === undefined);
const lootRow = v.strictObject({ bag: v.exactOptional(LootBagSchema), id, shop: optionalId, stall: optionalId, minimap: v.boolean(), before: lootBefore });
const loot = v.pipe(lootRow, v.check<v.InferOutput<typeof lootRow>, string>(shopOnce, 'a continuation names its shop by file or by table stall row, once'));
/** Client-only continuation over entered quest and collection owners. Every
 * model, economy and scheduling choice is an admitted data identity. */
export const QuestContinuationSchema: v.GenericSchema<QuestContinuationRowsInput, QuestContinuationRows> = v.pipe(v.unknown(), v.check(isJsonData, 'Quest continuation requires JSON rows'), v.strictObject({
  quest: id, collection: id,
  // HOST-AUDIT HA11 (lane dw-books): the displays' section, its one-zone name or the generic `models/displays`
  collections: v.picklist(['collections/displays', 'models/displays']),
  cosmetics: v.strictObject({ file: id, models: v.pipe(v.record(id, id), v.maxEntries(32)) }),
  loot,
}));

/** Read standalone rows or the fixed resource field of an admitted quest page.
 * The field is compiled here; documents cannot provide a selector or callback. */
export function parseQuestContinuationDocument(input: unknown): v.InferOutput<typeof QuestContinuationSchema> {
  const rows = v.parse(v.pipe(v.unknown(), v.check(isJsonData, 'Quest document requires JSON rows'), v.union([
    QuestContinuationSchema, v.object({ entryResources: v.object({ continuation: QuestContinuationSchema }) }),
  ])), input);
  return 'entryResources' in rows ? rows.entryResources.continuation : rows;
}

/** Admitted data contracts, independent of validator implementation metadata. */
export type QuestContinuationRowsInput = unknown;
interface QuestContinuationRowsFields {
    quest: string;
    collection: string;
    collections: 'collections/displays' | 'models/displays';
    cosmetics: {
        file: string;
        models: Record<string, string>;
    };
    loot: {
        bag?: v.InferOutput<typeof LootBagSchema>;
        id: string;
        shop?: string;
        stall?: string;
        minimap: boolean;
        before: (string)[];
    };
}
export type QuestContinuationRows = { [Key in keyof QuestContinuationRowsFields]: QuestContinuationRowsFields[Key] };
