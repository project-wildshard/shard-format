import { CrowdBodySchema, SpeciesActorsFileSchema } from './speciesActorsFile.ts';
import { QuestRuntimeDocumentSchema } from './questRuntime.ts';
import { PerchBodyFileSchema } from './mixedPopulation.ts';
import { QuestInteractionSourceSchema } from './questInteractionSource.ts';
import { HeldJianDocumentSchema } from './held-jian-document.ts';
import { BladeDocumentSchema, PolearmDocumentSchema, HeldSlotsDocumentSchema } from './heldWeaponDocuments.ts';
import { HeldBowFileSchema, HeldFirearmPageSchema } from './weaponProfiles.ts';
import { WaterWorldSchema } from './waterWorld.ts';
import { WildlifePopulationSchema } from './wildlifePopulation.ts';
import { ClientRidingSessionSchema } from './riding.ts';
import { MountedSpecimenSeatSchema } from './mountedSpecimenRows.ts';
import { ArenaScriptFightFileSchema, ArenaScriptGeometrySchema } from './arenaScriptRows.ts';
import { TimedEncountersSchema, CloudSpecimenSchema } from './encounterRows.ts';
import { ArenaRoomDocumentSchema } from './arenaRoomDocument.ts';
import { RoamingCombatSchema } from './roamingCombat.ts';
import { FixedPracticeFileSchema } from './practiceCourseRows.ts';
import { FixedGeometryGroupsSchema } from './islandLibrary.ts';
import { CoverAppearanceSchema } from './coverAppearance.ts';
import { HeldGraphCardsSchema, parseHeldSlots } from './heldArms.ts';
import { SpecimenBookSchema } from './specimenCatalogue.ts';
import { WeatherDocumentSchema, parseWeatherDocument } from './weatherBundle.ts';
import { WeatherEffectsSchema, parseWeatherEffects } from './weatherEffects.ts';
import { RainPresentationSchema } from './rainPresentation.ts';
import { ForestWeatherObservationSchema, RangedPageSchema } from './rangedPage.ts';
import { PostGraphLookSchema } from './postGraphLook.ts';
import { parsePostGraphDocument } from './postGraphDocument.ts';
import { WorldScenePageSchema } from './worldScenePages.ts';
import {NativeQuestServiceSpotsSchema,parseNativeQuestServiceSpots} from './nativeQuestComposition.ts';
import {ContractCatalogueSchema,parseContractCatalogue} from './contracts.ts';
import { BuildingLifeDocumentSchema } from './buildings.ts';
import { BakedPlacementPlanSchema } from './bakedTiles.ts';
import { SceneModelSourceSchema, SceneBakeSourceSchema } from './sceneSources.ts';
import { WorldSceneWeldSchema, parseWorldSceneWeld } from './worldSceneWeld.ts';

import {QuestPanelCatalogueSchema,parseQuestPanelCatalogue} from './panelTemplate.ts';
import { CoverCompositionSchema } from './streamedCover.ts';
import { PopulationFieldSchema, PopulationHabitatSchema } from './populationEnvironment.ts';
import { SceneDressingSchema, SceneScatterPageSchema } from './sceneDressing.ts';
import { FixedDrawRowsSchema } from './fixedDraws.ts';
import { ForestPageSchema, LivingPageSitesSchema } from './forestPage.ts';
import { CaveFileSchema, CaveInteriorSchema } from './caveInterior.ts';
import * as v from 'valibot';
import { NativePopulationRowsSchema, parseNativePopulationRows, TamingPoseFileSchema } from './populationRoster.ts';
import { EliteFeatureSchema, parseEliteFeature } from './eliteFeature.ts';
import { DirectorDocumentSchema } from './directorDocument.ts';
import { AudioSceneSchema } from './audioScene.ts';
import { KitFigureCardsSchema } from './questFigures.ts';
import {SceneBuffersSchema,parseSceneBuffers} from './sceneBuffers.ts';
import {WorldSceneSchema,parseWorldScene} from './clientChannels.ts';
import {ForestWeatherSchema} from './forestWeather.ts';
import {WorldSceneModelsSchema,parseWorldSceneModels} from './worldSceneModels.ts';
import { AchievementCounterDataSchema,parseAchievementCounterData } from './achievementCounters.ts';
import { QuestPageCompositionSchema, ChapterViewSchema } from './questPageComposition.ts';
import {QuestServiceActionsSchema,parseQuestServiceActions,QuestHintRowsSchema,parseQuestHintRows,CarriedQuestSchema,parseCarriedQuest} from './questSteps.ts';
import { QuestStorySchema,parseQuestStory,ChapterStoryPresentationSchema,parseChapterStoryPresentation, AdventureContentSchema } from './questStory.ts';
import { ChapterDirectorSchema,parseChapterDirector } from './chapterDirector.ts';
import { FigureCatalogueSchema } from './figures.ts';
import { AdventurePersistenceSchema,PageReturnRowsSchema,PosedLibrarySchema,QuestTraderSchema } from './namedJsonContracts.ts';
import { WorldScenePlacementSchema,parseWorldScenePlacement,WorldScenePlacementPageSchema,parseWorldScenePlacementPage } from './worldScenePlacement.ts';
import { QuestPageInteractionsSchema,parseQuestPageInteractions } from './questInteractions.ts';
import { PackedCreatureLooksSchema } from './speciesLooks.ts';
import { heldClassOf } from './item-template.ts';
import type { HeldClass } from './item-template.ts';
import { HeldGrappleDocumentSchema } from './heldGrappleDocument.ts';
import { HeldFirearmDocumentSchema, HeldLauncherDocumentSchema } from './held-class-documents.ts';
import { isDirectorFile } from './director-file.ts';

/** HOST-AUDIT HA22 (lane ha22-2): a generic home for a fixed name is a folder family: `<folder>/<id>.json` under any
 *  bounded id, checked by the one contract the old name had. An old exact name stays above while a served head carries
 *  one (registered-json-fixed-names.test.ts); it wins over its folder (`world/sources/bakes.json` is a bake). */
interface RegisteredFolderContract<Schema,Source extends string> {readonly schema:Schema;readonly source:Source}
type SourceModelContract=RegisteredFolderContract<typeof SceneModelSourceSchema,'@wildshard/format/sceneSources#SceneModelSourceSchema'>;
type SourceBakeContract=RegisteredFolderContract<typeof SceneBakeSourceSchema,'@wildshard/format/sceneSources#SceneBakeSourceSchema'>;
type WeldContract=RegisteredFolderContract<typeof WorldSceneWeldSchema,'@wildshard/format/worldSceneWeld#WorldSceneWeldSchema'>;
type SceneModelsContract=RegisteredFolderContract<typeof WorldSceneModelsSchema,'@wildshard/format/worldSceneModels#WorldSceneModelsSchema'>;
type FigureCatalogueContract=RegisteredFolderContract<typeof FigureCatalogueSchema,'@wildshard/format/figures#FigureCatalogueSchema'>;
type FigureCardsContract=RegisteredFolderContract<typeof KitFigureCardsSchema,'@wildshard/format/questFigures#KitFigureCardsSchema'>;
type FixedKitsContract=RegisteredFolderContract<typeof FixedPracticeFileSchema,'@wildshard/format/practiceCourseRows#FixedPracticeFileSchema'>;
type FixedGeometryContract=RegisteredFolderContract<typeof FixedGeometryGroupsSchema,'@wildshard/format/islandLibrary#FixedGeometryGroupsSchema'>;
type AudioSceneContract=RegisteredFolderContract<typeof AudioSceneSchema,'@wildshard/format/audioScene#AudioSceneSchema'>;
// HOST-AUDIT HA9, HA10, HA13 (lane gaps-2): the weather, water and scatter files under any id; a row names each
type WeatherEffectsContract=RegisteredFolderContract<typeof WeatherEffectsSchema,'@wildshard/format/weatherEffects#WeatherEffectsSchema'>;
type RainsContract=RegisteredFolderContract<typeof RainPresentationSchema,'@wildshard/format/rainPresentation#RainPresentationSchema'>;
type WeatherObservationsContract=RegisteredFolderContract<typeof ForestWeatherObservationSchema,'@wildshard/format/rangedPage#ForestWeatherObservationSchema'>;
type WatersContract=RegisteredFolderContract<typeof WaterWorldSchema,'@wildshard/format/waterWorld#WaterWorldSchema'>;
type ScatterPagesContract=RegisteredFolderContract<typeof SceneScatterPageSchema,'@wildshard/format/sceneDressing#SceneScatterPageSchema'>;
type DressingsContract=RegisteredFolderContract<typeof SceneDressingSchema,'@wildshard/format/sceneDressing#SceneDressingSchema'>;
// HOST-AUDIT HA11 (lane ha11-books): the specimen books, cloud specimens and fixed draws under any id; a row names each
type SpecimenBooksContract=RegisteredFolderContract<typeof SpecimenBookSchema,'@wildshard/format/specimenCatalogue#SpecimenBookSchema'>;
type CloudSpecimensContract=RegisteredFolderContract<typeof CloudSpecimenSchema,'@wildshard/format/encounterRows#CloudSpecimenSchema'>;
type FixedDrawsContract=RegisteredFolderContract<typeof FixedDrawRowsSchema,'@wildshard/format/fixedDraws#FixedDrawRowsSchema'>;
// HOST-AUDIT HA12 (lane ha12-2): the biome page, its building sites and the cave files under any id; a row names each
type BiomePagesContract=RegisteredFolderContract<typeof ForestPageSchema,'@wildshard/format/forestPage#ForestPageSchema'>;
type BuildingSitesContract=RegisteredFolderContract<typeof LivingPageSitesSchema,'@wildshard/format/forestPage#LivingPageSitesSchema'>;
type InteriorShellsContract=RegisteredFolderContract<typeof CaveFileSchema,'@wildshard/format/caveInterior#CaveFileSchema'>;
type InteriorsContract=RegisteredFolderContract<typeof CaveInteriorSchema,'@wildshard/format/caveInterior#CaveInteriorSchema'>;
// HOST-AUDIT HA11 (lane ha11-pine): the cover appearance book (textures, cover kinds) under any id; rows name it
type AppearancesContract=RegisteredFolderContract<typeof CoverAppearanceSchema,'@wildshard/format/coverAppearance#CoverAppearanceSchema'>;
// HOST-AUDIT HA13 (lane ha13): a population field under any id; the `world.grass-field` row names it
type PopulationFieldsContract=RegisteredFolderContract<typeof PopulationFieldSchema,'@wildshard/format/populationEnvironment#PopulationFieldSchema'>;
// HOST-AUDIT HA13 (lane ha13-2): Driftwood's baked placement plans, building life and streamed cover under any id
type BakedPlansContract=RegisteredFolderContract<typeof BakedPlacementPlanSchema,'@wildshard/format/bakedTiles#BakedPlacementPlanSchema'>;
type BuildingLivesContract=RegisteredFolderContract<typeof BuildingLifeDocumentSchema,'@wildshard/format/buildings#BuildingLifeDocumentSchema'>;
type CompositionsContract=RegisteredFolderContract<typeof CoverCompositionSchema,'@wildshard/format/streamedCover#CoverCompositionSchema'>;
// HOST-AUDIT HA15 (lane ha15-4, 0.119): a packed creature look book under any id, named by its species rows' `book`
type CreatureBooksContract=RegisteredFolderContract<typeof PackedCreatureLooksSchema,'@wildshard/format/speciesLooks#PackedCreatureLooksSchema'>;
// HOST-AUDIT HA15 (lane ha15-5, 0.119): a page herd's crowd body under any id, named by the camps' `herd`
type CrowdBodiesContract=RegisteredFolderContract<typeof CrowdBodySchema,'@wildshard/format/speciesActorsFile#CrowdBodySchema'>;
// HOST-AUDIT HA15 (lane ha15-6, 0.119): a population table (page wildlife rows) under any id, named by the camps' `herd.file`, an elite entry's `admission`
type PopulationTablesContract=RegisteredFolderContract<typeof WildlifePopulationSchema,'@wildshard/format/wildlifePopulation#WildlifePopulationSchema'>;
// HOST-AUDIT HA15 (lane ha15-6, 0.119): a population habitat under any id, named by the bake's `owners`
type HabitatsContract=RegisteredFolderContract<typeof PopulationHabitatSchema,'@wildshard/format/populationEnvironment#PopulationHabitatSchema'>;
// HOST-AUDIT HA18 (lane enc-home, 0.120): a fight's room, fight, geometry, schedule and roaming files under any id; its
//  `combat/encounters` row's `stand` names each
type RoomsContract=RegisteredFolderContract<typeof ArenaRoomDocumentSchema,'@wildshard/format/arenaRoomDocument#ArenaRoomDocumentSchema'>;
type FightsContract=RegisteredFolderContract<typeof ArenaScriptFightFileSchema,'@wildshard/format/arenaScriptRows#ArenaScriptFightFileSchema'>;
type FightGeometryContract=RegisteredFolderContract<typeof ArenaScriptGeometrySchema,'@wildshard/format/arenaScriptRows#ArenaScriptGeometrySchema'>;
type SchedulesContract=RegisteredFolderContract<typeof TimedEncountersSchema,'@wildshard/format/encounterRows#TimedEncountersSchema'>;
type RoamingContract=RegisteredFolderContract<typeof RoamingCombatSchema,'@wildshard/format/roamingCombat#RoamingCombatSchema'>;
type RegisteredFolderContracts=RoomsContract|FightsContract|FightGeometryContract|SchedulesContract|RoamingContract|HabitatsContract|PopulationTablesContract|CrowdBodiesContract|CreatureBooksContract|BakedPlansContract|BuildingLivesContract|CompositionsContract|PopulationFieldsContract|AppearancesContract|BiomePagesContract|BuildingSitesContract|InteriorShellsContract|InteriorsContract|SpecimenBooksContract|CloudSpecimensContract|FixedDrawsContract|WeatherEffectsContract|RainsContract|WeatherObservationsContract|WatersContract|ScatterPagesContract|DressingsContract|AudioSceneContract|SourceModelContract|SourceBakeContract|WeldContract|SceneModelsContract|FigureCatalogueContract|FigureCardsContract|FixedKitsContract|FixedGeometryContract;
interface FolderFamily {readonly pattern:RegExp;readonly contract:RegisteredFolderContracts;readonly parse:(value:unknown)=>void}
const folderFamilies:readonly FolderFamily[]=[
  // HOST-AUDIT HA18 (lane enc-home, 0.120): each fight file under any id, named by its encounter row's `stand`
  {pattern:/^combat\/rooms\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(ArenaRoomDocumentSchema,value);},
    contract:{schema:ArenaRoomDocumentSchema,source:'@wildshard/format/arenaRoomDocument#ArenaRoomDocumentSchema'}},
  {pattern:/^combat\/fights\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(ArenaScriptFightFileSchema,value);},
    contract:{schema:ArenaScriptFightFileSchema,source:'@wildshard/format/arenaScriptRows#ArenaScriptFightFileSchema'}},
  {pattern:/^combat\/fight-geometry\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(ArenaScriptGeometrySchema,value);},
    contract:{schema:ArenaScriptGeometrySchema,source:'@wildshard/format/arenaScriptRows#ArenaScriptGeometrySchema'}},
  {pattern:/^combat\/schedules\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(TimedEncountersSchema,value);},
    contract:{schema:TimedEncountersSchema,source:'@wildshard/format/encounterRows#TimedEncountersSchema'}},
  {pattern:/^combat\/roaming\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(RoamingCombatSchema,value);},
    contract:{schema:RoamingCombatSchema,source:'@wildshard/format/roamingCombat#RoamingCombatSchema'}},
  // HOST-AUDIT HA15 (lane ha15-6, 0.119): a population habitat under any id, named by the bake's `owners`
  {pattern:/^world\/habitats\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(PopulationHabitatSchema,value);},
    contract:{schema:PopulationHabitatSchema,source:'@wildshard/format/populationEnvironment#PopulationHabitatSchema'}},
  // HOST-AUDIT HA15 (lane ha15-6, 0.119): a population table (page wildlife rows) under any id, named by the camps' `herd.file`, an elite entry's `admission`
  {pattern:/^actors\/populations\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(WildlifePopulationSchema,value);},
    contract:{schema:WildlifePopulationSchema,source:'@wildshard/format/wildlifePopulation#WildlifePopulationSchema'}},
  // HOST-AUDIT HA15 (lane ha15-5, 0.119): a page herd's crowd body under any id, named by the camps' `herd`
  {pattern:/^look\/crowd-bodies\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(CrowdBodySchema,value);},
    contract:{schema:CrowdBodySchema,source:'@wildshard/format/speciesActorsFile#CrowdBodySchema'}},
  // HOST-AUDIT HA15 (lane ha15-4, 0.119): a creature look book (its rows and `skeletons`), named by its species rows' `book`
  {pattern:/^look\/creature-books\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(PackedCreatureLooksSchema,value);},
    contract:{schema:PackedCreatureLooksSchema,source:'@wildshard/format/speciesLooks#PackedCreatureLooksSchema'}},
  // HOST-AUDIT HA11 (lane ha11-pine): the appearance book under any id, named by each row that samples it (a surface
  // `map.appearance`, the biome page's `ground.appearance` and `lanterns.appearance`)
  {pattern:/^look\/appearances\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(CoverAppearanceSchema,value);},
    contract:{schema:CoverAppearanceSchema,source:'@wildshard/format/coverAppearance#CoverAppearanceSchema'}},
  // HOST-AUDIT HA13 (lane ha13-2): each file under any id, named by its row (the baked row's `plan.<tier>.source.file`, the
  // world assembly's building-life and streamed-cover stages' `file`)
  {pattern:/^world\/baked-plans\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(BakedPlacementPlanSchema,value);},
    contract:{schema:BakedPlacementPlanSchema,source:'@wildshard/format/bakedTiles#BakedPlacementPlanSchema'}},
  {pattern:/^world\/building-lives\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(BuildingLifeDocumentSchema,value);},
    contract:{schema:BuildingLifeDocumentSchema,source:'@wildshard/format/buildings#BuildingLifeDocumentSchema'}},
  {pattern:/^world\/compositions\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(CoverCompositionSchema,value);},
    contract:{schema:CoverCompositionSchema,source:'@wildshard/format/streamedCover#CoverCompositionSchema'}},
  // HOST-AUDIT HA13 (lane ha13): a population field under any id, named by the `world.grass-field` row's `file`
  {pattern:/^world\/population-fields\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(PopulationFieldSchema,value);},
    contract:{schema:PopulationFieldSchema,source:'@wildshard/format/populationEnvironment#PopulationFieldSchema'}},
  // HOST-AUDIT HA11 (lane ha11-books): each file under any id, named by its row (the explorer's specimen `books` and
  // cloud `json`, a forager's `books`, world assembly's `prelude.draws`)
  {pattern:/^models\/specimen-books\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(SpecimenBookSchema,value);},
    contract:{schema:SpecimenBookSchema,source:'@wildshard/format/specimenCatalogue#SpecimenBookSchema'}},
  {pattern:/^models\/cloud-specimens\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(CloudSpecimenSchema,value);},
    contract:{schema:CloudSpecimenSchema,source:'@wildshard/format/encounterRows#CloudSpecimenSchema'}},
  {pattern:/^models\/fixed-draws\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(FixedDrawRowsSchema,value);},
    contract:{schema:FixedDrawRowsSchema,source:'@wildshard/format/fixedDraws#FixedDrawRowsSchema'}},
  // HOST-AUDIT HA12 (lane ha12-2): each file under any id, named by its row (the plan row's `file`, the biome page's
  // `buildings.sites` and `cave.file`, the cave interior's `file`)
  {pattern:/^world\/biome-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(ForestPageSchema,value);},
    contract:{schema:ForestPageSchema,source:'@wildshard/format/forestPage#ForestPageSchema'}},
  {pattern:/^world\/building-sites\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(LivingPageSitesSchema,value);},
    contract:{schema:LivingPageSitesSchema,source:'@wildshard/format/forestPage#LivingPageSitesSchema'}},
  {pattern:/^world\/interior-shells\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(CaveFileSchema,value);},
    contract:{schema:CaveFileSchema,source:'@wildshard/format/caveInterior#CaveFileSchema'}},
  {pattern:/^world\/interiors\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(CaveInteriorSchema,value);},
    contract:{schema:CaveInteriorSchema,source:'@wildshard/format/caveInterior#CaveInteriorSchema'}},
  // HOST-AUDIT HA9, HA10, HA13 (lane gaps-2): each file under any id, named by its row (the weather page's `files`, the
  // painted recipe and practice card's `file`, `world/scenes`' `dressing` tiers and a scatter row's `file`)
  {pattern:/^world\/weather-effects\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{parseWeatherEffects(value);},
    contract:{schema:WeatherEffectsSchema,source:'@wildshard/format/weatherEffects#WeatherEffectsSchema'}},
  {pattern:/^world\/rains\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(RainPresentationSchema,value);},
    contract:{schema:RainPresentationSchema,source:'@wildshard/format/rainPresentation#RainPresentationSchema'}},
  {pattern:/^world\/weather-observations\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(ForestWeatherObservationSchema,value);},
    contract:{schema:ForestWeatherObservationSchema,source:'@wildshard/format/rangedPage#ForestWeatherObservationSchema'}},
  {pattern:/^world\/waters\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(WaterWorldSchema,value);},
    contract:{schema:WaterWorldSchema,source:'@wildshard/format/waterWorld#WaterWorldSchema'}},
  {pattern:/^world\/scatter-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(SceneScatterPageSchema,value);},
    contract:{schema:SceneScatterPageSchema,source:'@wildshard/format/sceneDressing#SceneScatterPageSchema'}},
  {pattern:/^world\/dressings\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(SceneDressingSchema,value);},
    contract:{schema:SceneDressingSchema,source:'@wildshard/format/sceneDressing#SceneDressingSchema'}},
  // HOST-AUDIT HA4 (lane gaps): an audio scene under any id; the audio row's `sceneFile` names it
  {pattern:/^audio\/scenes\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(AudioSceneSchema,value);},
    contract:{schema:AudioSceneSchema,source:'@wildshard/format/audioScene#AudioSceneSchema'}},
  {pattern:/^world\/sources\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(SceneModelSourceSchema,value);},
    contract:{schema:SceneModelSourceSchema,source:'@wildshard/format/sceneSources#SceneModelSourceSchema'}},
  {pattern:/^world\/bake-sources\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(SceneBakeSourceSchema,value);},
    contract:{schema:SceneBakeSourceSchema,source:'@wildshard/format/sceneSources#SceneBakeSourceSchema'}},
  {pattern:/^world\/welds\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{parseWorldSceneWeld(value);},
    contract:{schema:WorldSceneWeldSchema,source:'@wildshard/format/worldSceneWeld#WorldSceneWeldSchema'}},
  // HOST-AUDIT HA11, HA13: the model and figure books, each named by the row that reads it (a world.assembly or
  // world/scenes `catalogue`, a quest composition's `figures`, a card book's `catalogue`, an island library's groups,
  // a practice card's `file`), not by a fixed name the engine knows.
  {pattern:/^models\/world-scenes\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{parseWorldSceneModels(value);},
    contract:{schema:WorldSceneModelsSchema,source:'@wildshard/format/worldSceneModels#WorldSceneModelsSchema'}},
  {pattern:/^people\/catalogue\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(FigureCatalogueSchema,value);},
    contract:{schema:FigureCatalogueSchema,source:'@wildshard/format/figures#FigureCatalogueSchema'}},
  {pattern:/^people\/cards\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(KitFigureCardsSchema,value);},
    contract:{schema:KitFigureCardsSchema,source:'@wildshard/format/questFigures#KitFigureCardsSchema'}},
  {pattern:/^geometry\/fixed-kits\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(FixedPracticeFileSchema,value);},
    contract:{schema:FixedPracticeFileSchema,source:'@wildshard/format/practiceCourseRows#FixedPracticeFileSchema'}},
  {pattern:/^models\/fixed-geometry\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u,parse:(value:unknown):void=>{v.parse(FixedGeometryGroupsSchema,value);},
    contract:{schema:FixedGeometryGroupsSchema,source:'@wildshard/format/islandLibrary#FixedGeometryGroupsSchema'}},
];
function folderFamily(name:string):FolderFamily|undefined{
  for(const family of folderFamilies){if(family.pattern.test(name)){return family;}}
  return undefined;
}
/** HOST-AUDIT HA15 (0.119): a file under one of these folders with no one bounded id is refused, not unknown, as a scene
 *  page is (the folder family above admits only `<folder>/<id>.json`). */
const BOUNDED_FOLDERS:readonly (readonly [string,string])[]=[
  ['look/creature-books/','Creature look book'],['look/crowd-bodies/','Crowd body'],
  ['actors/populations/','Population table'],['world/habitats/','Habitat'],
];
function boundedFolderId(name:string):void{
  for(const [folder,label] of BOUNDED_FOLDERS){
    if(name.endsWith('.json')&&name.startsWith(folder)&&folderFamily(name)===undefined){
      throw new Error(`${label} JSON requires one bounded platform id`);
    }
  }
}
function folderContract(name:string):RegisteredFolderContracts|undefined{
  const family=folderFamily(name);
  return family===undefined?undefined:family.contract;
}
/** Each held class's own contract (HOST-AUDIT HA14): a document under `items/held/<class>/` is checked by its class's
 *  schema, never by a one-zone file's registered name. */
interface HeldClassContracts {
  readonly bow:{readonly schema:typeof HeldBowFileSchema;readonly source:'@wildshard/format/weaponProfiles#HeldBowFileSchema'};
  readonly firearm:{readonly schema:typeof HeldFirearmDocumentSchema;readonly source:'@wildshard/format/heldClassDocuments#HeldFirearmDocumentSchema'};
  readonly launcher:{readonly schema:typeof HeldLauncherDocumentSchema;readonly source:'@wildshard/format/heldClassDocuments#HeldLauncherDocumentSchema'};
  readonly blade:{readonly schema:typeof BladeDocumentSchema;readonly source:'@wildshard/format/heldWeaponDocuments#BladeDocumentSchema'};
  readonly polearm:{readonly schema:typeof PolearmDocumentSchema;readonly source:'@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema'};
  readonly grapple:{readonly schema:typeof HeldGrappleDocumentSchema;readonly source:'@wildshard/format/heldGrappleDocument#HeldGrappleDocumentSchema'};
}
const HELD_CLASS_SCHEMAS:HeldClassContracts={bow:{schema:HeldBowFileSchema,source:'@wildshard/format/weaponProfiles#HeldBowFileSchema'},
  firearm:{schema:HeldFirearmDocumentSchema,source:'@wildshard/format/heldClassDocuments#HeldFirearmDocumentSchema'},
  launcher:{schema:HeldLauncherDocumentSchema,source:'@wildshard/format/heldClassDocuments#HeldLauncherDocumentSchema'},
  blade:{schema:BladeDocumentSchema,source:'@wildshard/format/heldWeaponDocuments#BladeDocumentSchema'},polearm:{schema:PolearmDocumentSchema,source:'@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema'},
  grapple:{schema:HeldGrappleDocumentSchema,source:'@wildshard/format/heldGrappleDocument#HeldGrappleDocumentSchema'}};
/** A held class document's own contract (HOST-AUDIT HA14). */
type RegisteredHeldClassContract=HeldClassContracts[keyof HeldClassContracts];
/** The held class an `items/held/<class>/<id>.json` name is checked as, or `undefined` for any other name. */
function heldDocumentClass(name:string):HeldClass|undefined{
  return name.endsWith('.json')&&name.startsWith('items/held/')?heldClassOf(name):undefined;
}

/** Shared logical documents keep their existing names and defining parsers.
 * The private named-JSON bridge is separate until its remaining exit rows land. */
export interface RegisteredJsonContracts {
  readonly 'actors/sheep.json':{readonly schema:typeof SpeciesActorsFileSchema;readonly source:'@wildshard/format/speciesActorsFile#SpeciesActorsFileSchema'};
  readonly 'poses/monkey.json':{readonly schema:typeof PerchBodyFileSchema;readonly source:'@wildshard/format/mixedPopulation#PerchBodyFileSchema'};
  readonly 'world/water.json':{readonly schema:typeof WaterWorldSchema;readonly source:'@wildshard/format/waterWorld#WaterWorldSchema'};
  readonly 'weapons/bow-page.json':{readonly schema:typeof HeldBowFileSchema;readonly source:'@wildshard/format/weaponProfiles#HeldBowFileSchema'};
  readonly 'weapons/rifle-page.json':{readonly schema:typeof HeldFirearmPageSchema;readonly source:'@wildshard/format/weaponProfiles#HeldFirearmPageSchema'};
  readonly 'weapons/sabre.json':{readonly schema:typeof BladeDocumentSchema;readonly source:'@wildshard/format/heldWeaponDocuments#BladeDocumentSchema'};
  readonly 'weapons/spear.json':{readonly schema:typeof PolearmDocumentSchema;readonly source:'@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema'};
  readonly 'held/slots.json':{readonly schema:typeof HeldSlotsDocumentSchema;readonly source:'@wildshard/format/heldWeaponDocuments#HeldSlotsDocumentSchema'};
  readonly 'weapons/jian-row.json':{readonly schema:typeof HeldJianDocumentSchema;readonly source:'@wildshard/format/heldJianDocument#HeldJianDocumentSchema'};
  readonly 'world/dressing-pages/0.json':{readonly schema:typeof SceneScatterPageSchema;readonly source:'@wildshard/format/sceneDressing#SceneScatterPageSchema'};
  readonly 'world/dressing-pages/1.json':{readonly schema:typeof SceneScatterPageSchema;readonly source:'@wildshard/format/sceneDressing#SceneScatterPageSchema'};
  readonly 'sim/population-metadata.json':{readonly schema:typeof PopulationHabitatSchema;readonly source:'@wildshard/format/populationEnvironment#PopulationHabitatSchema'};
  readonly 'sim/taming-poses.json':{readonly schema:typeof TamingPoseFileSchema;readonly source:'@wildshard/format/populationRoster#TamingPoseFileSchema'};
  readonly 'quests/discovery.json':{readonly schema:typeof AdventureContentSchema;readonly source:'@wildshard/format/questStory#AdventureContentSchema'};
  readonly 'actors/wildlife.json':{readonly schema:typeof WildlifePopulationSchema;readonly source:'@wildshard/format/wildlifePopulation#WildlifePopulationSchema'};
  readonly 'combat/roaming.json':{readonly schema:typeof RoamingCombatSchema;readonly source:'@wildshard/format/roamingCombat#RoamingCombatSchema'};
  readonly 'client/ranged-page.json':{readonly schema:typeof RangedPageSchema;readonly source:'@wildshard/format/rangedPage#RangedPageSchema'};
  readonly 'combat/room-entry.json':{readonly schema:typeof ArenaRoomDocumentSchema;readonly source:'@wildshard/format/arenaRoomDocument#ArenaRoomDocumentSchema'};
  readonly 'combat/timed-encounters.json':{readonly schema:typeof TimedEncountersSchema;readonly source:'@wildshard/format/encounterRows#TimedEncountersSchema'};
  readonly 'combat/titan-fight.json':{readonly schema:typeof ArenaScriptFightFileSchema;readonly source:'@wildshard/format/arenaScriptRows#ArenaScriptFightFileSchema'};
  readonly 'combat/titan-geometry.json':{readonly schema:typeof ArenaScriptGeometrySchema;readonly source:'@wildshard/format/arenaScriptRows#ArenaScriptGeometrySchema'};
  readonly 'models/cloud-specimen.json':{readonly schema:typeof CloudSpecimenSchema;readonly source:'@wildshard/format/encounterRows#CloudSpecimenSchema'};
  readonly 'riding/mounted-figure.json':{readonly schema:typeof MountedSpecimenSeatSchema;readonly source:'@wildshard/format/mountedSpecimenRows#MountedSpecimenSeatSchema'};
  readonly 'riding/session.json':{readonly schema:typeof ClientRidingSessionSchema;readonly source:'@wildshard/format/riding#ClientRidingSessionSchema'};

  readonly 'geometry/fixed-kits.json':{readonly schema:typeof FixedPracticeFileSchema;readonly source:'@wildshard/format/practiceCourseRows#FixedPracticeFileSchema'};
  readonly 'models/fixed-geometry.json':{readonly schema:typeof FixedGeometryGroupsSchema;readonly source:'@wildshard/format/islandLibrary#FixedGeometryGroupsSchema'};
  readonly 'models/cover-phone.json':{readonly schema:typeof SpecimenBookSchema;readonly source:'@wildshard/format/specimenCatalogue#SpecimenBookSchema'};
  readonly 'models/cover-desktop.json':{readonly schema:typeof SpecimenBookSchema;readonly source:'@wildshard/format/specimenCatalogue#SpecimenBookSchema'};
  readonly 'models/gear-book.json':{readonly schema:typeof SpecimenBookSchema;readonly source:'@wildshard/format/specimenCatalogue#SpecimenBookSchema'};
  readonly 'models/held-cards.json':{readonly schema:typeof HeldGraphCardsSchema;readonly source:'@wildshard/format/heldArms#HeldGraphCardsSchema'};
  readonly 'look/cover-appearance.json':{readonly schema:typeof CoverAppearanceSchema;readonly source:'@wildshard/format/coverAppearance#CoverAppearanceSchema'};
  readonly 'quests/interaction-source.json':{readonly schema:typeof QuestInteractionSourceSchema;readonly source:'@wildshard/format/questInteractionSource#QuestInteractionSourceSchema'};
  readonly 'quests/runtime.json':{readonly schema:typeof QuestRuntimeDocumentSchema;readonly source:'@wildshard/format/questRuntime#QuestRuntimeDocumentSchema'};
  readonly 'quests/content.json':{readonly schema:typeof ChapterViewSchema;readonly source:'@wildshard/format/questPageComposition#ChapterViewSchema'};
  readonly 'quests/chapters.json':{readonly schema:typeof ChapterStoryPresentationSchema;readonly source:'@wildshard/format/questStory#ChapterStoryPresentationSchema'};
  readonly 'quests/native-spots.json':{readonly schema:typeof NativeQuestServiceSpotsSchema;readonly source:'@wildshard/format/nativeQuestComposition#NativeQuestServiceSpotsSchema'};
  readonly 'quests/contracts.json':{readonly schema:typeof ContractCatalogueSchema;readonly source:'@wildshard/format/contracts#ContractCatalogueSchema'};
  readonly 'quests/carried.json':{readonly schema:typeof CarriedQuestSchema;readonly source:'@wildshard/format/questSteps#CarriedQuestSchema'};
  readonly 'quests/panels.json':{readonly schema:typeof QuestPanelCatalogueSchema;readonly source:'@wildshard/format/panelTemplate#QuestPanelCatalogueSchema'};
  readonly 'actors/roster.json':{readonly schema:typeof NativePopulationRowsSchema;readonly source:'@wildshard/format/populationRoster#NativePopulationRowsSchema'};
  readonly 'actors/elites.json':{readonly schema:typeof EliteFeatureSchema;readonly source:'@wildshard/format/eliteFeature#EliteFeatureSchema'};
  readonly 'sim/returns.json':{readonly schema:typeof PageReturnRowsSchema;readonly source:'@wildshard/format/namedJsonContracts#PageReturnRowsSchema'};
  readonly 'quests/hints.json':{readonly schema:typeof QuestHintRowsSchema;readonly source:'@wildshard/format/questSteps#QuestHintRowsSchema'};
  readonly 'world/cover-composition.json':{readonly schema:typeof CoverCompositionSchema;readonly source:'@wildshard/format/streamedCover#CoverCompositionSchema'};
  readonly 'world/meadow.json':{readonly schema:typeof PopulationFieldSchema;readonly source:'@wildshard/format/populationEnvironment#PopulationFieldSchema'};
  readonly 'world/dressing-desktop.json':{readonly schema:typeof SceneDressingSchema;readonly source:'@wildshard/format/sceneDressing#SceneDressingSchema'};
  readonly 'world/dressing-phone.json':{readonly schema:typeof SceneDressingSchema;readonly source:'@wildshard/format/sceneDressing#SceneDressingSchema'};
  readonly 'world/building-sites.json':{readonly schema:typeof LivingPageSitesSchema;readonly source:'@wildshard/format/forestPage#LivingPageSitesSchema'};
  readonly 'models/shape-book.json':{readonly schema:typeof FixedDrawRowsSchema;readonly source:'@wildshard/format/fixedDraws#FixedDrawRowsSchema'};
  readonly 'world/portals/scene.json':{readonly schema:typeof WorldSceneSchema;readonly source:'@wildshard/format/clientChannels#WorldSceneSchema'};
  readonly 'world/portals/sparks.json':{readonly schema:typeof SceneBuffersSchema;readonly source:'@wildshard/format/sceneBuffers#SceneBuffersSchema'};
  readonly 'audio/scene.json':{readonly schema:typeof AudioSceneSchema;readonly source:'@wildshard/format/audioScene#AudioSceneSchema'};
  readonly 'world/weather.json':{readonly schema:typeof WeatherDocumentSchema;readonly source:'@wildshard/format/weatherBundle#WeatherDocumentSchema'};
  readonly 'world/weather-fx.json':{readonly schema:typeof WeatherEffectsSchema;readonly source:'@wildshard/format/weatherEffects#WeatherEffectsSchema'};
  readonly 'world/rain.json':{readonly schema:typeof RainPresentationSchema;readonly source:'@wildshard/format/rainPresentation#RainPresentationSchema'};
  readonly 'world/weather-observations.json':{readonly schema:typeof ForestWeatherObservationSchema;readonly source:'@wildshard/format/rangedPage#ForestWeatherObservationSchema'};
  readonly 'look/post.json':{readonly schema:typeof PostGraphLookSchema;readonly source:'@wildshard/format/postGraphLook#PostGraphLookSchema'};
  readonly 'people/cards.json':{readonly schema:typeof KitFigureCardsSchema;readonly source:'@wildshard/format/questFigures#KitFigureCardsSchema'};
  readonly 'quests/persistence.json':{readonly schema:typeof AdventurePersistenceSchema;readonly source:'@wildshard/format/namedJsonContracts#AdventurePersistenceSchema'};
  readonly 'world/forest-page.json':{readonly schema:typeof ForestPageSchema;readonly source:'@wildshard/format/forestPage#ForestPageSchema'};
  readonly 'world/crag-cave.json':{readonly schema:typeof CaveFileSchema;readonly source:'@wildshard/format/caveInterior#CaveFileSchema'};
  readonly 'world/cave-interior.json':{readonly schema:typeof CaveInteriorSchema;readonly source:'@wildshard/format/caveInterior#CaveInteriorSchema'};
  readonly 'world/forest-weather.json':{readonly schema:typeof ForestWeatherSchema;readonly source:'@wildshard/format/forestWeather#ForestWeatherSchema'};
  readonly 'models/world-scenes.json':{readonly schema:typeof WorldSceneModelsSchema;readonly source:'@wildshard/format/worldSceneModels#WorldSceneModelsSchema'};
  readonly 'actors/species-looks.json':{readonly schema:typeof PackedCreatureLooksSchema;readonly source:'@wildshard/format/speciesLooks#PackedCreatureLooksSchema'};
  readonly 'people/catalogue.json':{readonly schema:typeof FigureCatalogueSchema;readonly source:'@wildshard/format/figures#FigureCatalogueSchema'};
  readonly 'quests/chapter-director.json':{readonly schema:typeof ChapterDirectorSchema;readonly source:'@wildshard/format/chapterDirector#ChapterDirectorSchema'};
  readonly 'quests/story.json':{readonly schema:typeof QuestStorySchema;readonly source:'@wildshard/format/questStory#QuestStorySchema'};
  readonly 'quests/stall.json':{readonly schema:typeof QuestTraderSchema;readonly source:'@wildshard/format/namedJsonContracts#QuestTraderSchema'};
  readonly 'quests/achievements.json':{readonly schema:typeof AchievementCounterDataSchema;readonly source:'@wildshard/format/achievementCounters#AchievementCounterDataSchema'};
  readonly 'quests/page-composition.json':{readonly schema:typeof QuestPageCompositionSchema;readonly source:'@wildshard/format/questPageComposition#QuestPageCompositionSchema'};
  readonly 'quests/services.json':{readonly schema:typeof QuestServiceActionsSchema;readonly source:'@wildshard/format/questSteps#QuestServiceActionsSchema'};
  readonly 'quests/trader.json':{readonly schema:typeof QuestPageInteractionsSchema;readonly source:'@wildshard/format/questInteractions#QuestPageInteractionsSchema'};
  readonly 'quests/mill-door.json':{readonly schema:typeof QuestPageInteractionsSchema;readonly source:'@wildshard/format/questInteractions#QuestPageInteractionsSchema'};
  readonly 'quests/lanterns.json':{readonly schema:typeof QuestPageInteractionsSchema;readonly source:'@wildshard/format/questInteractions#QuestPageInteractionsSchema'};
  readonly 'world/building-life.json': { readonly schema: typeof BuildingLifeDocumentSchema; readonly source: '@wildshard/format/buildings#BuildingLifeDocumentSchema' };
  readonly 'world/island/plan-phone.json': { readonly schema: typeof BakedPlacementPlanSchema; readonly source: '@wildshard/format/bakedTiles#BakedPlacementPlanSchema' };
  readonly 'world/island/plan-desktop.json': { readonly schema: typeof BakedPlacementPlanSchema; readonly source: '@wildshard/format/bakedTiles#BakedPlacementPlanSchema' };
  readonly 'world/casts.json': { readonly schema: typeof WorldSceneWeldSchema; readonly source: '@wildshard/format/worldSceneWeld#WorldSceneWeldSchema' };
  readonly 'world/fabric.json': { readonly schema: typeof WorldSceneWeldSchema; readonly source: '@wildshard/format/worldSceneWeld#WorldSceneWeldSchema' };
  readonly 'world/sources/bakes.json': { readonly schema: typeof SceneBakeSourceSchema; readonly source: '@wildshard/format/sceneSources#SceneBakeSourceSchema' };
}
export const REGISTERED_JSON:RegisteredJsonContracts = {
  'poses/monkey.json':{schema:PerchBodyFileSchema,source:'@wildshard/format/mixedPopulation#PerchBodyFileSchema'},
  'world/water.json':{schema:WaterWorldSchema,source:'@wildshard/format/waterWorld#WaterWorldSchema'},
  'weapons/bow-page.json':{schema:HeldBowFileSchema,source:'@wildshard/format/weaponProfiles#HeldBowFileSchema'},
  'weapons/rifle-page.json':{schema:HeldFirearmPageSchema,source:'@wildshard/format/weaponProfiles#HeldFirearmPageSchema'},
  'weapons/sabre.json':{schema:BladeDocumentSchema,source:'@wildshard/format/heldWeaponDocuments#BladeDocumentSchema'},
  'weapons/spear.json':{schema:PolearmDocumentSchema,source:'@wildshard/format/heldWeaponDocuments#PolearmDocumentSchema'},
  'held/slots.json':{schema:HeldSlotsDocumentSchema,source:'@wildshard/format/heldWeaponDocuments#HeldSlotsDocumentSchema'},
  'weapons/jian-row.json':{schema:HeldJianDocumentSchema,source:'@wildshard/format/heldJianDocument#HeldJianDocumentSchema'},
  'world/dressing-pages/0.json':{schema:SceneScatterPageSchema,source:'@wildshard/format/sceneDressing#SceneScatterPageSchema'},
  'world/dressing-pages/1.json':{schema:SceneScatterPageSchema,source:'@wildshard/format/sceneDressing#SceneScatterPageSchema'},
  'sim/population-metadata.json':{schema:PopulationHabitatSchema,source:'@wildshard/format/populationEnvironment#PopulationHabitatSchema'},
  'sim/taming-poses.json':{schema:TamingPoseFileSchema,source:'@wildshard/format/populationRoster#TamingPoseFileSchema'},
  'quests/discovery.json':{schema:AdventureContentSchema,source:'@wildshard/format/questStory#AdventureContentSchema'},
  'actors/sheep.json':{schema:SpeciesActorsFileSchema,source:'@wildshard/format/speciesActorsFile#SpeciesActorsFileSchema'},
  'actors/wildlife.json':{schema:WildlifePopulationSchema,source:'@wildshard/format/wildlifePopulation#WildlifePopulationSchema'},
  'combat/roaming.json':{schema:RoamingCombatSchema,source:'@wildshard/format/roamingCombat#RoamingCombatSchema'},
  'client/ranged-page.json':{schema:RangedPageSchema,source:'@wildshard/format/rangedPage#RangedPageSchema'},
  'combat/room-entry.json':{schema:ArenaRoomDocumentSchema,source:'@wildshard/format/arenaRoomDocument#ArenaRoomDocumentSchema'},
  'combat/timed-encounters.json':{schema:TimedEncountersSchema,source:'@wildshard/format/encounterRows#TimedEncountersSchema'},
  'combat/titan-fight.json':{schema:ArenaScriptFightFileSchema,source:'@wildshard/format/arenaScriptRows#ArenaScriptFightFileSchema'},
  'combat/titan-geometry.json':{schema:ArenaScriptGeometrySchema,source:'@wildshard/format/arenaScriptRows#ArenaScriptGeometrySchema'},
  'models/cloud-specimen.json':{schema:CloudSpecimenSchema,source:'@wildshard/format/encounterRows#CloudSpecimenSchema'},
  'riding/mounted-figure.json':{schema:MountedSpecimenSeatSchema,source:'@wildshard/format/mountedSpecimenRows#MountedSpecimenSeatSchema'},
  'riding/session.json':{schema:ClientRidingSessionSchema,source:'@wildshard/format/riding#ClientRidingSessionSchema'},

  'geometry/fixed-kits.json':{schema:FixedPracticeFileSchema,source:'@wildshard/format/practiceCourseRows#FixedPracticeFileSchema'},
  'models/fixed-geometry.json':{schema:FixedGeometryGroupsSchema,source:'@wildshard/format/islandLibrary#FixedGeometryGroupsSchema'},
  'models/cover-phone.json':{schema:SpecimenBookSchema,source:'@wildshard/format/specimenCatalogue#SpecimenBookSchema'},
  'models/cover-desktop.json':{schema:SpecimenBookSchema,source:'@wildshard/format/specimenCatalogue#SpecimenBookSchema'},
  'models/gear-book.json':{schema:SpecimenBookSchema,source:'@wildshard/format/specimenCatalogue#SpecimenBookSchema'},
  'models/held-cards.json':{schema:HeldGraphCardsSchema,source:'@wildshard/format/heldArms#HeldGraphCardsSchema'},
  'look/cover-appearance.json':{schema:CoverAppearanceSchema,source:'@wildshard/format/coverAppearance#CoverAppearanceSchema'},
  'quests/interaction-source.json':{schema:QuestInteractionSourceSchema,source:'@wildshard/format/questInteractionSource#QuestInteractionSourceSchema'},
  'quests/runtime.json':{schema:QuestRuntimeDocumentSchema,source:'@wildshard/format/questRuntime#QuestRuntimeDocumentSchema'},
  'quests/content.json':{schema:ChapterViewSchema,source:'@wildshard/format/questPageComposition#ChapterViewSchema'},
  'quests/chapters.json':{schema:ChapterStoryPresentationSchema,source:'@wildshard/format/questStory#ChapterStoryPresentationSchema'},
  'quests/native-spots.json':{schema:NativeQuestServiceSpotsSchema,source:'@wildshard/format/nativeQuestComposition#NativeQuestServiceSpotsSchema'},
  'quests/contracts.json':{schema:ContractCatalogueSchema,source:'@wildshard/format/contracts#ContractCatalogueSchema'},
  'quests/carried.json':{schema:CarriedQuestSchema,source:'@wildshard/format/questSteps#CarriedQuestSchema'},
  'quests/panels.json':{schema:QuestPanelCatalogueSchema,source:'@wildshard/format/panelTemplate#QuestPanelCatalogueSchema'},
  'actors/roster.json':{schema:NativePopulationRowsSchema,source:'@wildshard/format/populationRoster#NativePopulationRowsSchema'},
  'actors/elites.json':{schema:EliteFeatureSchema,source:'@wildshard/format/eliteFeature#EliteFeatureSchema'},
  'sim/returns.json':{schema:PageReturnRowsSchema,source:'@wildshard/format/namedJsonContracts#PageReturnRowsSchema'},
  'quests/hints.json':{schema:QuestHintRowsSchema,source:'@wildshard/format/questSteps#QuestHintRowsSchema'},
  'world/cover-composition.json':{schema:CoverCompositionSchema,source:'@wildshard/format/streamedCover#CoverCompositionSchema'},
  'world/meadow.json':{schema:PopulationFieldSchema,source:'@wildshard/format/populationEnvironment#PopulationFieldSchema'},
  'world/dressing-desktop.json':{schema:SceneDressingSchema,source:'@wildshard/format/sceneDressing#SceneDressingSchema'},
  'world/dressing-phone.json':{schema:SceneDressingSchema,source:'@wildshard/format/sceneDressing#SceneDressingSchema'},
  'world/building-sites.json':{schema:LivingPageSitesSchema,source:'@wildshard/format/forestPage#LivingPageSitesSchema'},
  'models/shape-book.json':{schema:FixedDrawRowsSchema,source:'@wildshard/format/fixedDraws#FixedDrawRowsSchema'},
  'world/portals/scene.json':{schema:WorldSceneSchema,source:'@wildshard/format/clientChannels#WorldSceneSchema'},
  'world/portals/sparks.json':{schema:SceneBuffersSchema,source:'@wildshard/format/sceneBuffers#SceneBuffersSchema'},
  'audio/scene.json':{schema:AudioSceneSchema,source:'@wildshard/format/audioScene#AudioSceneSchema'},
  'world/weather.json':{schema:WeatherDocumentSchema,source:'@wildshard/format/weatherBundle#WeatherDocumentSchema'},
  'world/weather-fx.json':{schema:WeatherEffectsSchema,source:'@wildshard/format/weatherEffects#WeatherEffectsSchema'},
  'world/rain.json':{schema:RainPresentationSchema,source:'@wildshard/format/rainPresentation#RainPresentationSchema'},
  'world/weather-observations.json':{schema:ForestWeatherObservationSchema,source:'@wildshard/format/rangedPage#ForestWeatherObservationSchema'},
  'look/post.json':{schema:PostGraphLookSchema,source:'@wildshard/format/postGraphLook#PostGraphLookSchema'},
  'people/cards.json':{schema:KitFigureCardsSchema,source:'@wildshard/format/questFigures#KitFigureCardsSchema'},
  'quests/persistence.json':{schema:AdventurePersistenceSchema,source:'@wildshard/format/namedJsonContracts#AdventurePersistenceSchema'},
  'world/forest-page.json':{schema:ForestPageSchema,source:'@wildshard/format/forestPage#ForestPageSchema'},
  'world/crag-cave.json':{schema:CaveFileSchema,source:'@wildshard/format/caveInterior#CaveFileSchema'},
  'world/cave-interior.json':{schema:CaveInteriorSchema,source:'@wildshard/format/caveInterior#CaveInteriorSchema'},
  'world/forest-weather.json':{schema:ForestWeatherSchema,source:'@wildshard/format/forestWeather#ForestWeatherSchema'},
  'models/world-scenes.json':{schema:WorldSceneModelsSchema,source:'@wildshard/format/worldSceneModels#WorldSceneModelsSchema'},
  'actors/species-looks.json': {schema:PackedCreatureLooksSchema,source:'@wildshard/format/speciesLooks#PackedCreatureLooksSchema'},
  'people/catalogue.json': {schema:FigureCatalogueSchema,source:'@wildshard/format/figures#FigureCatalogueSchema'},
  'quests/chapter-director.json': {schema:ChapterDirectorSchema,source:'@wildshard/format/chapterDirector#ChapterDirectorSchema'},
  'quests/story.json': {schema:QuestStorySchema,source:'@wildshard/format/questStory#QuestStorySchema'},
  'quests/stall.json': {schema:QuestTraderSchema,source:'@wildshard/format/namedJsonContracts#QuestTraderSchema'},
  'quests/achievements.json': {schema:AchievementCounterDataSchema,source:'@wildshard/format/achievementCounters#AchievementCounterDataSchema'},
  'quests/page-composition.json': {schema:QuestPageCompositionSchema,source:'@wildshard/format/questPageComposition#QuestPageCompositionSchema'},
  'quests/services.json': {schema:QuestServiceActionsSchema,source:'@wildshard/format/questSteps#QuestServiceActionsSchema'},
  'quests/trader.json': {schema:QuestPageInteractionsSchema,source:'@wildshard/format/questInteractions#QuestPageInteractionsSchema'},
  'quests/mill-door.json': {schema:QuestPageInteractionsSchema,source:'@wildshard/format/questInteractions#QuestPageInteractionsSchema'},
  'quests/lanterns.json': {schema:QuestPageInteractionsSchema,source:'@wildshard/format/questInteractions#QuestPageInteractionsSchema'},
  'world/building-life.json': { schema: BuildingLifeDocumentSchema, source: '@wildshard/format/buildings#BuildingLifeDocumentSchema' },
  'world/island/plan-phone.json': { schema: BakedPlacementPlanSchema, source: '@wildshard/format/bakedTiles#BakedPlacementPlanSchema' },
  'world/island/plan-desktop.json': { schema: BakedPlacementPlanSchema, source: '@wildshard/format/bakedTiles#BakedPlacementPlanSchema' },
  'world/casts.json': { schema: WorldSceneWeldSchema, source: '@wildshard/format/worldSceneWeld#WorldSceneWeldSchema' },
  'world/fabric.json': { schema: WorldSceneWeldSchema, source: '@wildshard/format/worldSceneWeld#WorldSceneWeldSchema' },
  'world/sources/bakes.json': { schema: SceneBakeSourceSchema, source: '@wildshard/format/sceneSources#SceneBakeSourceSchema' },
};
export type RegisteredJsonName=keyof typeof REGISTERED_JSON;
/** JSON decoding preserves the wire input; defaults belong to its consumer. */
export type RegisteredJsonValues={readonly[Name in RegisteredJsonName]:v.InferInput<(typeof REGISTERED_JSON)[Name]['schema']>};

/** Existing streamed placement names; no shard identity or draw policy. */
export type RegisteredPlacementJsonName = `world/placements/${string}.json`|`scenes/placements/${string}.json`;
export type RegisteredScenePageJsonName=`world/scene-pages/${string}.json`;
export type RegisteredPlacementPageJsonName=`world/placement-pages/${string}.json`;
export type RegisteredFieldJsonName=`world/fields/${string}.json`|`world/cards/${string}.json`;
export type RegisteredWorldSceneJsonName=`world/scenes/${string}.json`|`scenes/${string}.json`;
/** HOST-AUDIT HA22: a director and a posed draw library under any bounded id. */
type RegisteredDirectorJsonName=`directors/${string}.json`;
type RegisteredDrawJsonName=`look/${string}-draw.json`;
/** HOST-AUDIT HA22 (lane ha22-2): the folder families, each `<folder>/<id>.json` with the old fixed name's contract. */
export type RegisteredSchemaJsonName=RegisteredJsonName|`world/habitats/${string}.json`|`actors/populations/${string}.json`|`look/crowd-bodies/${string}.json`|`look/creature-books/${string}.json`|`world/baked-plans/${string}.json`|`world/building-lives/${string}.json`|`world/compositions/${string}.json`|`world/population-fields/${string}.json`|`look/appearances/${string}.json`|`world/biome-pages/${string}.json`|`world/building-sites/${string}.json`|`world/interior-shells/${string}.json`|`world/interiors/${string}.json`|`models/specimen-books/${string}.json`|`models/cloud-specimens/${string}.json`|`models/fixed-draws/${string}.json`|`world/weather-effects/${string}.json`|`world/rains/${string}.json`|`world/weather-observations/${string}.json`|`world/waters/${string}.json`|`world/scatter-pages/${string}.json`|`world/dressings/${string}.json`|`audio/scenes/${string}.json`|`world/sources/${string}.json`|`world/bake-sources/${string}.json`|`world/welds/${string}.json`|`models/world-scenes/${string}.json`|`people/catalogue/${string}.json`|`people/cards/${string}.json`|`geometry/fixed-kits/${string}.json`|`models/fixed-geometry/${string}.json`|RegisteredScenePageJsonName|RegisteredPlacementJsonName|RegisteredPlacementPageJsonName|RegisteredFieldJsonName|RegisteredWorldSceneJsonName|RegisteredDirectorJsonName|RegisteredDrawJsonName;
export interface RegisteredPlacementContract {
  readonly schema:typeof WorldScenePlacementSchema;
  readonly source:'@wildshard/format/worldScenePlacement#WorldScenePlacementSchema';
}
export interface RegisteredScenePageContract {
  readonly schema:typeof WorldScenePageSchema;
  readonly source:'@wildshard/format/worldScenePages#WorldScenePageSchema';
}
export interface RegisteredPlacementPageContract {
  readonly schema:typeof WorldScenePlacementPageSchema;
  readonly source:'@wildshard/format/worldScenePlacement#WorldScenePlacementPageSchema';
}
export interface RegisteredFieldContract {
  readonly schema:typeof SceneBuffersSchema;
  readonly source:'@wildshard/format/sceneBuffers#SceneBuffersSchema';
}
export interface RegisteredWorldSceneContract {
  readonly schema:typeof WorldSceneSchema;
  readonly source:'@wildshard/format/clientChannels#WorldSceneSchema';
}
interface RegisteredDirectorContract {
  readonly schema:typeof DirectorDocumentSchema;
  readonly source:'@wildshard/format/directorDocument#DirectorDocumentSchema';
}
interface RegisteredDrawContract {
  readonly schema:typeof PosedLibrarySchema;
  readonly source:'@wildshard/format/namedJsonContracts#PosedLibrarySchema';
}
export type RegisteredJsonContract=RegisteredJsonContracts[RegisteredJsonName]|RegisteredHeldClassContract|RegisteredFolderContracts|RegisteredDirectorContract|RegisteredDrawContract|RegisteredScenePageContract|RegisteredPlacementContract|RegisteredPlacementPageContract|RegisteredFieldContract|RegisteredWorldSceneContract;
const scenePageContract:RegisteredScenePageContract={schema:WorldScenePageSchema,source:'@wildshard/format/worldScenePages#WorldScenePageSchema'};
const worldSceneContract:RegisteredWorldSceneContract={schema:WorldSceneSchema,source:'@wildshard/format/clientChannels#WorldSceneSchema'};
const directorContract:RegisteredDirectorContract={schema:DirectorDocumentSchema,source:'@wildshard/format/directorDocument#DirectorDocumentSchema'};
const fieldContract:RegisteredFieldContract={schema:SceneBuffersSchema,source:'@wildshard/format/sceneBuffers#SceneBuffersSchema'};
const placementContract:RegisteredPlacementContract={schema:WorldScenePlacementSchema,source:'@wildshard/format/worldScenePlacement#WorldScenePlacementSchema'};
const placementPageContract:RegisteredPlacementPageContract={schema:WorldScenePlacementPageSchema,source:'@wildshard/format/worldScenePlacement#WorldScenePlacementPageSchema'};
const drawContract:RegisteredDrawContract={schema:PosedLibrarySchema,source:'@wildshard/format/namedJsonContracts#PosedLibrarySchema'};
/** A scene page or placement page under one bounded platform id; a page folder with a bad id is refused, not unknown. */
function pageContract(name:string):RegisteredScenePageContract|RegisteredPlacementPageContract|undefined{
  if(name.endsWith('.json')&&name.startsWith('world/scene-pages/')){
    if(!/^world\/scene-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u.test(name))
      throw new Error('Scene page JSON requires one bounded platform id');
    return scenePageContract;
  }
  if(name.endsWith('.json')&&name.startsWith('world/placement-pages/')){
    if(!/^world\/placement-pages\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u.test(name))
      throw new Error('Placement page JSON requires one bounded platform id');
    return placementPageContract;
  }
  return undefined;
}
const placementPrefixes=['world/placements/','scenes/placements/'];
/** Shared families use the existing defining parser, not an inferred schema.
 * Binary members keep their original independent admission. */
/** HOST-AUDIT HA22: a scene (`scenes/<id>.json`, not a placement), a director (`directors/<id>.json`) and a posed draw
 *  library (`look/<id>-draw.json`) under any bounded id, as `world/scenes/` already is; an exact name first, while a
 *  served head still carries one (registered-json-fixed-names.test.ts). */
function namedContract(name:string):RegisteredJsonContract|undefined{
  if(isRegisteredJsonName(name)){return REGISTERED_JSON[name];}
  if(!name.startsWith('scenes/placements/')&&/^scenes\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u.test(name)){return worldSceneContract;}
  if(/^look\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,173}-draw\.json$/u.test(name)){return drawContract;}
  return isDirectorFile(name)?directorContract:folderContract(name);
}
export function registeredJsonContract(name:RegisteredSchemaJsonName):RegisteredJsonContract;
export function registeredJsonContract(name:string):RegisteredJsonContract|undefined;
export function registeredJsonContract(name:string):RegisteredJsonContract|undefined{
  boundedFolderId(name);
  const named=namedContract(name);
  if(named!==undefined){return named;}
  const page=pageContract(name);
  if(page!==undefined){return page;}
  if(name.endsWith('.json')&&name.startsWith('world/scenes/')){
    if(!/^world\/scenes\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u.test(name))
      throw new Error('World scene JSON requires one bounded platform id');
    return worldSceneContract;
  }
  if(name.endsWith('.json')&&(name.startsWith('world/fields/')||name.startsWith('world/cards/'))){
    if(!/^world\/(?:fields|cards)\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u.test(name))
      throw new Error('Field JSON requires one bounded platform id');
    return fieldContract;
  }
  // HOST-AUDIT HA14 (G7): an item's held document is checked as the class its folder names, by that class's contract
  if(name.endsWith('.json')&&name.startsWith('items/held/')){
    const heldClass=heldDocumentClass(name);
    if(heldClass===undefined){throw new Error('Held item JSON requires a held class and one bounded id');}
    return HELD_CLASS_SCHEMAS[heldClass];
  }
  if(name.endsWith('.json')&&placementPrefixes.some(prefix=>name.startsWith(prefix))){
    if(!/^(?:world\/placements|scenes\/placements)\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u.test(name))
      throw new Error('Placement JSON requires one bounded platform id');
    return placementContract;
  }
  return undefined;
}

/** Exact registered names, with no suffix, shard or inferred alias policy. */
export function isRegisteredJsonName(name:string):name is RegisteredJsonName {return Object.hasOwn(REGISTERED_JSON,name);}

/** Verify the original consumer contracts without replacing or rewriting the
 * caller's decoded document. Existing semantic checks remain authoritative. */
export function validateRegisteredJson(name:string,value:unknown):void {
  const heldClass=heldDocumentClass(name);
  if(heldClass==='grapple'){parsePostGraphDocument(v.parse(HeldGrappleDocumentSchema,value).look.post);return;}
  if(heldClass!==undefined){v.parse(HELD_CLASS_SCHEMAS[heldClass].schema,value);return;}
  switch(name){
    case 'poses/monkey.json':v.parse(PerchBodyFileSchema,value);break;
    case 'world/water.json':v.parse(WaterWorldSchema,value);break;
    case 'weapons/bow-page.json':v.parse(HeldBowFileSchema,value);break;
    case 'weapons/rifle-page.json':v.parse(HeldFirearmPageSchema,value);break;
    case 'weapons/sabre.json':v.parse(BladeDocumentSchema,value);break;
    case 'weapons/spear.json':v.parse(PolearmDocumentSchema,value);break;
    case 'held/slots.json':v.parse(HeldSlotsDocumentSchema,value);parseHeldSlots(value);break;
    case 'weapons/jian-row.json':parsePostGraphDocument(v.parse(HeldJianDocumentSchema,value).look.post);break;
    case 'world/dressing-pages/0.json':v.parse(SceneScatterPageSchema,value);break;
    case 'world/dressing-pages/1.json':v.parse(SceneScatterPageSchema,value);break;
    case 'sim/population-metadata.json':v.parse(PopulationHabitatSchema,value);break;
    case 'sim/taming-poses.json':v.parse(TamingPoseFileSchema,value);break;
    case 'quests/discovery.json':v.parse(AdventureContentSchema,value);break;
    case 'actors/sheep.json':v.parse(SpeciesActorsFileSchema,value);break;
    case 'actors/wildlife.json':v.parse(WildlifePopulationSchema,value);break;
    case 'combat/roaming.json':v.parse(RoamingCombatSchema,value);break;
    case 'client/ranged-page.json':v.parse(RangedPageSchema,value);break;
    case 'combat/room-entry.json':v.parse(ArenaRoomDocumentSchema,value);break;
    case 'combat/timed-encounters.json':v.parse(TimedEncountersSchema,value);break;
    case 'combat/titan-fight.json':v.parse(ArenaScriptFightFileSchema,value);break;
    case 'combat/titan-geometry.json':v.parse(ArenaScriptGeometrySchema,value);break;
    case 'models/cloud-specimen.json':v.parse(CloudSpecimenSchema,value);break;
    case 'riding/mounted-figure.json':v.parse(MountedSpecimenSeatSchema,value);break;
    case 'riding/session.json':v.parse(ClientRidingSessionSchema,value);break;

    case 'geometry/fixed-kits.json':v.parse(FixedPracticeFileSchema,value);break;
    case 'models/fixed-geometry.json':v.parse(FixedGeometryGroupsSchema,value);break;
    case 'models/cover-phone.json':v.parse(SpecimenBookSchema,value);break;
    case 'models/cover-desktop.json':v.parse(SpecimenBookSchema,value);break;
    case 'models/gear-book.json':v.parse(SpecimenBookSchema,value);break;
    case 'models/held-cards.json':v.parse(HeldGraphCardsSchema,value);break;
    case 'look/cover-appearance.json':v.parse(CoverAppearanceSchema,value);break;
    case 'world/sources/bakes.json':v.parse(SceneBakeSourceSchema,value);break;
    case 'world/island/plan-phone.json':
    case 'world/island/plan-desktop.json':v.parse(BakedPlacementPlanSchema,value);break;
    case 'world/casts.json':
    case 'world/fabric.json':parseWorldSceneWeld(value);break;
    case 'world/building-life.json':v.parse(BuildingLifeDocumentSchema,value);break;
    case 'quests/native-spots.json':parseNativeQuestServiceSpots(value);break;
    case 'quests/contracts.json':parseContractCatalogue(value);break;
    case 'quests/carried.json':parseCarriedQuest(value);break;
    case 'quests/panels.json':parseQuestPanelCatalogue(value);break;
    case 'quests/hints.json':parseQuestHintRows(value);break;
    case 'world/dressing-desktop.json':
    case 'world/dressing-phone.json':v.parse(SceneDressingSchema,value);break;
    case 'world/portals/scene.json':parseWorldScene(value);break;
    case 'world/portals/sparks.json':parseSceneBuffers(value);break;
    case 'audio/scene.json':v.parse(AudioSceneSchema,value);break;
    case 'world/weather.json':parseWeatherDocument(value);break;
    case 'world/weather-fx.json':parseWeatherEffects(value);break;
    case 'world/rain.json':v.parse(RainPresentationSchema,value);break;
    case 'world/weather-observations.json':v.parse(ForestWeatherObservationSchema,value);break;
    case 'look/post.json':parsePostGraphDocument(value);break;
    case 'people/cards.json':v.parse(KitFigureCardsSchema,value);break;
    case 'actors/roster.json':parseNativePopulationRows(value);break;
    case 'actors/elites.json':parseEliteFeature(value);break;
    case 'sim/returns.json':v.parse(PageReturnRowsSchema,value);break;
    case 'quests/persistence.json':v.parse(AdventurePersistenceSchema,value);break;
    case 'world/building-sites.json':v.parse(LivingPageSitesSchema,value);break;
    case 'models/shape-book.json':v.parse(FixedDrawRowsSchema,value);break;
    case 'world/cover-composition.json':v.parse(CoverCompositionSchema,value);break;
    case 'world/meadow.json':v.parse(PopulationFieldSchema,value);break;
    case 'world/forest-page.json':v.parse(ForestPageSchema,value);break;
    case 'world/crag-cave.json':v.parse(CaveFileSchema,value);break;
    case 'world/cave-interior.json':v.parse(CaveInteriorSchema,value);break;
    case 'world/forest-weather.json':v.parse(ForestWeatherSchema,value);break;
    case 'models/world-scenes.json':parseWorldSceneModels(value);break;
    case 'actors/species-looks.json':v.parse(PackedCreatureLooksSchema,value);break;
    case 'people/catalogue.json':v.parse(FigureCatalogueSchema,value);break;
    case 'quests/chapter-director.json':parseChapterDirector(value);break;
    case 'quests/story.json':parseQuestStory(value);break;
    case 'quests/interaction-source.json':v.parse(QuestInteractionSourceSchema,value);break;
    case 'quests/runtime.json':v.parse(QuestRuntimeDocumentSchema,value);break;
    case 'quests/content.json':v.parse(ChapterViewSchema,value);break;
    case 'quests/chapters.json':parseChapterStoryPresentation(value);break;
    case 'quests/stall.json':v.parse(QuestTraderSchema,value);break;
    case 'quests/achievements.json':parseAchievementCounterData(value);break;
    case 'quests/page-composition.json':v.parse(QuestPageCompositionSchema,value);break;
    case 'quests/services.json':parseQuestServiceActions(value);break;
    case 'quests/trader.json':
    case 'quests/mill-door.json':
    case 'quests/lanterns.json':parseQuestPageInteractions(value);break;
    default:
      if(name.startsWith('world/scene-pages/')) {
        const contract=registeredJsonContract(name);
        if(contract===undefined)throw new Error(`Unregistered JSON name: ${name}`);
        v.parse(WorldScenePageSchema,value);return;
      }
      if(registeredJsonContract(name)===worldSceneContract){parseWorldScene(value);break;}
      if(registeredJsonContract(name)===directorContract){v.parse(DirectorDocumentSchema,value);break;}
      if(registeredJsonContract(name)===drawContract){v.parse(PosedLibrarySchema,value);break;}
      {const folder=folderFamily(name);if(folder!==undefined){folder.parse(value);break;}}
      if(registeredJsonContract(name)===fieldContract){parseSceneBuffers(value);break;}
      if(registeredJsonContract(name)===placementPageContract){parseWorldScenePlacementPage(value);break;}
      if(registeredJsonContract(name)===placementContract){parseWorldScenePlacement(value);break;}
      // J91: a server-class file's own platform family admits it; no client contract names it.
      if(name.startsWith('server/'))break;
      throw new Error(`Unregistered JSON name: ${name}`);
  }
}
