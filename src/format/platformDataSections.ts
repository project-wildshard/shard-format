import { CollectionDisplaysSchema, type CollectionDisplaysRows } from './collectionDisplay.ts';
import { ResolvedIslandLibrarySchema, type ResolvedIslandLibraryRows } from './islandLibrary.ts';
import { DeclaredBodyOpsSchema, type DeclaredBodyOpsRows } from './bodySlots.ts';
import {StealthRowsSchema,type StealthRows} from './stealth.ts';
import { PaintedLookSchema, type PaintedLookRow } from './paintedLook.ts';
import { ColourFunctionBookSchema, type ColourFunctionBook } from './colourFunction.ts';
import { ExplorerCatalogueSchema, type ExplorerCatalogue } from './explorerCatalogue.ts';
import { ToonLookSchema, type ToonLookRow } from './toonLook.ts';
import { KEYED_SKY, type KeyedSkyStyle } from './keyedSky.ts';
import { ClientPlanSchema, type ClientPlan } from './clientPlan.ts';
import { ServerPlanSchema } from './server-plan.ts';
import { QuestServerSchema } from './quest-server.ts';
import type { QuestServer } from './quest-server.ts';
import { ServerHostsSchema } from './server-hosts.ts';
import type { ServerHosts } from './server-hosts.ts';
import { ServerWorldSchema } from './server-world.ts';
import type { ServerWorld } from './server-world.ts';
import type { ServerPlan } from './server-plan.ts';
import { SpawnScriptsSchema, type SpawnScriptRows } from './spawnScripts.ts';
import { WorldScenesSchema, type WorldScenesSection } from './worldScenes.ts';
import { HeldArmsSchema, type HeldArmsRows } from './heldArms.ts';
import { LoadoutSchema, type LoadoutRows } from './loadout.ts';
import { HeldFinishesSchema, type HeldFinishesRows } from './heldFinishes.ts';
import { HeldGearSchema, type HeldGearRows } from './heldGear.ts';
import * as v from 'valibot';
import { HeldEquipmentSchema, type HeldEquipmentRows } from './heldEquipment.ts';
import { HeldMeleeSchema } from './items.ts';
import type { NativeSweptPolicyRows } from './items.ts';
import { CompletionSchema, type CompletionRows } from './completion.ts';
import { CreatureStrikesSchema, type CreatureStrikes } from './creatures.ts';
import { ActorMovesSchema, type ActorMoves } from './actorMoves.ts';
import { DecisionScriptsSchema, type DecisionScripts } from './decisionScripts.ts';
import { UiStringsSchema, type UiStrings } from './uiStrings.ts';
import { WorldPhysicsSchema, type WorldPhysics } from './worldPhysics.ts';
import { NativeCollisionSchema } from './native-collision.ts';
import type { NativeCollision } from './native-collision.ts';
import { WorldTargetsSchema, type WorldTargets } from './worldTargets.ts';
import { WorldMoversSchema } from './movers.ts';
import { SimModulesSchema } from './numeric-frame-v2.ts';
import { SimReadsV2Schema } from './sim-reads-v2.ts';
import type { SimReadV2Row } from './sim-reads-v2.ts';
import { ReturnModulesSchema, type ReturnModuleRow, ViewModulesSchema, type ViewModuleRow } from './scriptContract.ts';
import { NativeRuntimePlanSchema, type NativeRuntimePlanData } from './nativeRuntimePlan.ts';
import { TreeSetSchema, type TreeSetRows } from './treeSetRows.ts';
import { VehiclesSchema } from './vehicles.ts';
import type { Vehicles } from './vehicles.ts';
import { PlaceTagsSchema } from './place-tags.ts';
import type { PlaceTags } from './place-tags.ts';
import { WaypointsSchema } from './waypoints.ts';
import { ModelLibrarySchema } from './model-library.ts';
import type { ModelLibrary } from './model-library.ts';
import { ScenePagesSchema } from './scene-pages.ts';
import type { ScenePages } from './scene-pages.ts';
import { PlayerLevelsSchema } from './player-levels.ts';
import type { PlayerLevels } from './player-levels.ts';
import { SensesSchema } from './senses.ts';
import type { Senses } from './senses.ts';
import type { Waypoints } from './waypoints.ts';

/** New plain-value sections supplement the unchanged v1 model assembled from the older section envelopes. */
export interface PlatformDataSections {
  'collections/displays': CollectionDisplaysRows;
  'models/island-library': ResolvedIslandLibraryRows;
  'models/baked-blocks': ResolvedIslandLibraryRows;
  'models/displays': CollectionDisplaysRows;
  'player/stealth':StealthRows;
  'explore/catalogue': ExplorerCatalogue;
  'look/toon': ToonLookRow;
  'look/painted': PaintedLookRow;
  'look/colour-functions': ColourFunctionBook;
  'look/keyed-sky': KeyedSkyStyle;
  'client/plan': ClientPlan;
  /** SHARD-COMPAT HS6b: the server's own copy of the feature rows, so `client/plan` stays the page's. */
  'server/plan': ServerPlan;
  'server/quest': QuestServer;
  'server/riding': ServerHosts;
  'server/boss': ServerHosts;
  'server/patrol': ServerHosts;
  'server/world': ServerWorld;
  'view/modules': ViewModuleRow[];
  'sim/modules': v.InferOutput<typeof SimModulesSchema>;
  /** WASM-HOST H18: what the sim reads of a body or slot, as project modules the server runs (simReadsV2.ts). */
  'sim/reads': SimReadV2Row[];
  'held/arms': HeldArmsRows;
  'held/gear': HeldGearRows;
  'held/finishes': HeldFinishesRows;
  'held/loadout': LoadoutRows;
  'held/equipment': HeldEquipmentRows;
  'held/melee': NativeSweptPolicyRows;
  'ui/completion': CompletionRows;
  'sim/runtime-plan': NativeRuntimePlanData;
  'actors/moves': ActorMoves;
  'actors/spawn-scripts': SpawnScriptRows[];
  'actors/return-scripts': ReturnModuleRow[];
  'actors/strikes': CreatureStrikes;
  'sim/scripts': DecisionScripts;
  'sim/bodies': DeclaredBodyOpsRows;
  'ui/strings': UiStrings;
  'world/physics': WorldPhysics;
  'world/native-collision': NativeCollision;
  'world/targets': WorldTargets;
  'world/scenes': WorldScenesSection;
  'world/trees': TreeSetRows;
  'world/vehicles': Vehicles;
  'world/tags': PlaceTags;
  'world/waypoints': Waypoints;
  /** HOST-AUDIT HA11 (G6): the one model library. */
  'models/library': ModelLibrary;
  'world/pages': ScenePages;
  'player/levels': PlayerLevels;
  'actors/senses': Senses;
  /** ONE-FORMAT OF40b: the field water (a pond raster at a level). */
}

/** Defining parsers for the first independently authored platform sections. */
export const PLATFORM_DATA_SECTIONS: Readonly<{ [Name in keyof PlatformDataSections]: { readonly schema: v.GenericSchema<unknown, PlatformDataSections[Name]> } }> = {
  'collections/displays': { schema: CollectionDisplaysSchema },
  'models/island-library': { schema: ResolvedIslandLibrarySchema },
  'models/baked-blocks': { schema: ResolvedIslandLibrarySchema },
  'models/displays': { schema: CollectionDisplaysSchema },
  'player/stealth':{schema:StealthRowsSchema},
  'explore/catalogue': { schema: ExplorerCatalogueSchema },
  'look/toon': { schema: ToonLookSchema },
  'look/painted': { schema: PaintedLookSchema },
  'look/colour-functions': { schema: ColourFunctionBookSchema },
  'look/keyed-sky': { schema: KEYED_SKY },
  'client/plan': { schema: ClientPlanSchema },
  'server/plan': { schema: ServerPlanSchema },
  'server/quest': { schema: QuestServerSchema },
  'server/riding': { schema: ServerHostsSchema },
  'server/boss': { schema: ServerHostsSchema },
  'server/patrol': { schema: ServerHostsSchema },
  'server/world': { schema: ServerWorldSchema },
  'view/modules': { schema: ViewModulesSchema },
  'sim/modules': { schema: SimModulesSchema },
  'sim/reads': { schema: SimReadsV2Schema },
  'held/arms': { schema: HeldArmsSchema },
  'held/gear': { schema: HeldGearSchema },
  'held/finishes': { schema: HeldFinishesSchema },
  'held/loadout': { schema: LoadoutSchema },
  'held/equipment': { schema: HeldEquipmentSchema },
  'held/melee': { schema: HeldMeleeSchema },
  'ui/completion': { schema: CompletionSchema },
  'sim/runtime-plan': { schema: NativeRuntimePlanSchema },
  'actors/moves': { schema: ActorMovesSchema },
  'actors/spawn-scripts': { schema: SpawnScriptsSchema },
  'actors/return-scripts': { schema: ReturnModulesSchema },
  'actors/strikes': { schema: CreatureStrikesSchema },
  'sim/scripts': { schema: DecisionScriptsSchema },
  'sim/bodies': { schema: DeclaredBodyOpsSchema },
  'ui/strings': { schema: UiStringsSchema },
  'world/physics': { schema: WorldPhysicsSchema },
  'world/native-collision': { schema: NativeCollisionSchema },
  'world/targets': { schema: WorldTargetsSchema },
  'world/scenes': { schema: WorldScenesSchema },
  'world/trees': { schema: TreeSetSchema },
  'world/vehicles': { schema: VehiclesSchema },
  'world/tags': { schema: PlaceTagsSchema },
  'world/waypoints': { schema: WaypointsSchema },
  'models/library': { schema: ModelLibrarySchema },
  'world/pages': { schema: ScenePagesSchema },
  'player/levels': { schema: PlayerLevelsSchema },
  'actors/senses': { schema: SensesSchema },
} as const;

/** Client feature inputs that remain legacy root envelopes. These defining
 * schemas do not become independent platform sections or leave root assembly. */
export const CLIENT_ENVELOPE_SECTIONS: { readonly 'world/movers': { readonly schema: typeof WorldMoversSchema } } = { 'world/movers': { schema: WorldMoversSchema } } as const;

/** An explicitly declared new platform-section name; no shard-private name is inferred. */
export type PlatformDataSectionName = keyof PlatformDataSections;

/** Parse the named section without treating its plain payload as fields of the v1 Shardfile. */
export function parsePlatformDataSection(name: 'collections/displays', value: unknown): CollectionDisplaysRows;
export function parsePlatformDataSection(name: 'models/island-library', value: unknown): ResolvedIslandLibraryRows;
export function parsePlatformDataSection(name:'player/stealth',value:unknown):StealthRows;
export function parsePlatformDataSection(name: 'explore/catalogue', value: unknown): ExplorerCatalogue;
export function parsePlatformDataSection(name: 'look/toon', value: unknown): ToonLookRow;
export function parsePlatformDataSection(name: 'look/painted', value: unknown): PaintedLookRow;
export function parsePlatformDataSection(name: 'look/colour-functions', value: unknown): ColourFunctionBook;
export function parsePlatformDataSection(name: 'look/keyed-sky', value: unknown): KeyedSkyStyle;
export function parsePlatformDataSection(name: 'client/plan', value: unknown): ClientPlan;
export function parsePlatformDataSection(name: 'view/modules', value: unknown): ViewModuleRow[];
export function parsePlatformDataSection(name: 'held/arms', value: unknown): HeldArmsRows;
export function parsePlatformDataSection(name: 'held/loadout', value: unknown): LoadoutRows;
export function parsePlatformDataSection(name: 'held/finishes', value: unknown): HeldFinishesRows;
export function parsePlatformDataSection(name: 'held/gear', value: unknown): HeldGearRows;
export function parsePlatformDataSection(name: 'held/equipment', value: unknown): HeldEquipmentRows;
export function parsePlatformDataSection(name: 'actors/moves', value: unknown): ActorMoves;
export function parsePlatformDataSection(name: 'actors/strikes', value: unknown): CreatureStrikes;
export function parsePlatformDataSection(name: 'actors/spawn-scripts', value: unknown): SpawnScriptRows[];
export function parsePlatformDataSection(name: 'actors/return-scripts', value: unknown): ReturnModuleRow[];
export function parsePlatformDataSection(name: 'sim/scripts', value: unknown): DecisionScripts;
export function parsePlatformDataSection(name: 'sim/bodies', value: unknown): DeclaredBodyOpsRows;
export function parsePlatformDataSection(name: 'ui/completion', value: unknown): CompletionRows;
export function parsePlatformDataSection(name: 'ui/strings', value: unknown): UiStrings;
export function parsePlatformDataSection(name: 'world/physics', value: unknown): WorldPhysics;
export function parsePlatformDataSection(name: 'world/scenes', value: unknown): WorldScenesSection;
export function parsePlatformDataSection(name: 'world/trees', value: unknown): TreeSetRows;
export function parsePlatformDataSection(name: 'world/targets', value: unknown): WorldTargets;
export function parsePlatformDataSection(name: 'sim/runtime-plan', value: unknown): NativeRuntimePlanData;
export function parsePlatformDataSection(name: PlatformDataSectionName, value: unknown): PlatformDataSections[PlatformDataSectionName];
export function parsePlatformDataSection(name: PlatformDataSectionName, value: unknown): PlatformDataSections[PlatformDataSectionName] {
  return v.parse(PLATFORM_DATA_SECTIONS[name].schema, value);
}
