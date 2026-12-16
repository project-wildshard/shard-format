/**
 * HOST-AUDIT HA14 (G7): the held class documents a ranged item's held presentation is written in, so no zone needs a
 * `held/equipment` section of its own. A `combat/items` row names its document by `held`
 * (`items/held/<class>/<id>.json`); the class picks the schema:
 *
 * - **launcher**: a string-and-stock launcher (a crossbow): its model pool, hierarchy, view, hands, string, tracer and
 *   glance rows (`launcher`) and their tuning (`tuning`). One launcher document may also carry the shard's held
 *   **rig** (`rig`): the hands, coat and the playback, input, sight and action programs every held item is posed by,
 *   and the hand tool's look.
 * - **firearm**: either a mounted firearm page (`HeldFirearmPageSchema`) or a cartridge firearm's rows (`firearm`, its
 *   pool, model, hands, view and asset) and their tuning (`tuning`).
 *
 * The engine assembles the held presentation from the rows' documents; the parts are the `held/equipment` section's,
 * one owner each. Plain data, no engine.
 */
import * as v from 'valibot'

import {
  HeldEquipmentSchema,
  type HeldEquipmentInput,
  type HeldEquipmentRows,
} from './heldEquipment.ts'
import { HeldFirearmPageSchema } from './weaponProfiles.ts'

const parts = HeldEquipmentSchema.entries

/** The held rig parts: what poses and dresses every held item, owned by one launcher document. */
export type HeldRigPart =
  | 'playback'
  | 'inputs'
  | 'sights'
  | 'action'
  | 'tool'
  | 'hands'
  | 'coatTextures'
  | 'handNames'
/** The held rig, as admitted. */
export type HeldRig = Pick<HeldEquipmentRows, HeldRigPart>
/** The held rig, as written. */
export type HeldRigInput = Pick<HeldEquipmentInput, HeldRigPart>
/** The held rig: hands, coat, the posing programs and the hand tool. */
export const HeldRigSchema: v.GenericSchema<HeldRigInput, HeldRig> =
  v.strictObject({
    playback: parts.playback,
    inputs: parts.inputs,
    sights: parts.sights,
    action: parts.action,
    tool: parts.tool,
    hands: parts.hands,
    coatTextures: parts.coatTextures,
    handNames: parts.handNames,
  })

/** A launcher class document, as admitted. */
export interface HeldLauncherDocument {
  launcher: HeldEquipmentRows['launcher']
  tuning: HeldEquipmentRows['launcherTuning']
  rig?: HeldRig
}
/** A launcher class document, as written. */
export interface HeldLauncherDocumentInput {
  launcher: HeldEquipmentInput['launcher']
  tuning: HeldEquipmentInput['launcherTuning']
  rig?: HeldRigInput
}
/** The launcher held class (`items/held/launcher/<id>.json`). */
export const HeldLauncherDocumentSchema: v.GenericSchema<
  HeldLauncherDocumentInput,
  HeldLauncherDocument
> = v.strictObject({
  launcher: parts.launcher,
  tuning: parts.launcherTuning,
  rig: v.exactOptional(HeldRigSchema),
})

/** A cartridge firearm's rows, as admitted. */
export interface HeldFirearmRowsDocument {
  firearm: HeldEquipmentRows['firearm']
  tuning: HeldEquipmentRows['firearmTuning']
}
/** A cartridge firearm's rows, as written. */
export interface HeldFirearmRowsDocumentInput {
  firearm: HeldEquipmentInput['firearm']
  tuning: HeldEquipmentInput['firearmTuning']
}
/** A cartridge firearm's rows: the firearm class's second form. */
export const HeldFirearmRowsDocumentSchema: v.GenericSchema<
  HeldFirearmRowsDocumentInput,
  HeldFirearmRowsDocument
> = v.strictObject({ firearm: parts.firearm, tuning: parts.firearmTuning })

/** A firearm class document, as admitted: a mounted firearm page or a cartridge firearm's rows. */
export type HeldFirearmDocument =
  | v.InferOutput<typeof HeldFirearmPageSchema>
  | HeldFirearmRowsDocument
/** A firearm class document, as written. */
export type HeldFirearmDocumentInput =
  | v.InferInput<typeof HeldFirearmPageSchema>
  | HeldFirearmRowsDocumentInput
/** The firearm held class (`items/held/firearm/<id>.json`): either form, told apart by `firearm`. */
export const HeldFirearmDocumentSchema: v.GenericSchema<
  HeldFirearmDocumentInput,
  HeldFirearmDocument
> = v.union([HeldFirearmRowsDocumentSchema, HeldFirearmPageSchema])
/** Whether a firearm class document is the cartridge rows form. */
export function isFirearmRowsDocument(
  document: HeldFirearmDocument,
): document is HeldFirearmRowsDocument {
  return Object.hasOwn(document, 'firearm') && Object.hasOwn(document, 'tuning')
}
