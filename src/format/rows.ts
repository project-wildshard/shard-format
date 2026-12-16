/* oxlint-disable import/max-dependencies -- HA6 (G2): the day row takes the one clock and sky from day-sky.ts */
import { StrikeDebrisSchema, strikeDebrisCatalogueRules } from './strike-debris.ts';
import type { StrikeDebrisPolicy } from './strike-debris.ts';
import type { HarvestDrop, HarvestTime } from './harvest-rows.ts';
import { HarvestDropsSchema, HarvestTimeSchema, harvestSpeciesRules } from './harvest-rows.ts';
import { LootEconomySchema, BarterEconomySchema, lootEconomyRules } from './lootEconomy.ts';
import * as v from 'valibot';
import { DayEaseSchema, DayFractionSchema, DayModeSchema, DayNightSchema, DayPathSchema, DayRateSchema, DaySkySchema } from './day-sky.ts';
import type { DayMode, DayPath, DayPhase, DaySky } from './day-sky.ts';
import { isJsonData } from './json.ts';
import { SPECIES_PARTS, STRIKE_PARTS } from './item-template.ts';
import type { SpeciesParts, StrikePartEntries, StrikeParts } from './item-template.ts';
import { sketchReference } from './sketch.ts';
import { JournalRowSchema, journalRowRules } from './compendiumRows.ts';
import { ActorProjectionV2Schema, CreatureAttackableSchema, CreatureMountSchema, creatureMountRules, CreatureTypeSchema, CreatureBodySchema, CreatureTemperamentSchema, CreatureSensesSchema, CreatureAbilitySchema, CreaturePresentationSchema } from './creature-layers.ts';
import type { CreatureMountInput } from './creature-mount.ts';
import type { ActorProjectionV2Rows, CreatureAbilityInput, CreatureLayers } from './creature-layers.ts';
import { creatureSizeRules } from './creature-sizes.ts';
import { SKIN_CLIPS_RECIPE, SkinClipMapSchema } from './skins.ts';
import type { SkinClipMap } from './skins.ts';
import { WeatherClimateSchema } from './weather-climate.ts';
import { SpeciesSchema } from './speciesPrograms.ts';
import { DirectedSpeciesSchema } from './speciesLooks.ts';
import type { DirectedSpeciesRows } from './speciesLooks.ts';
import type { SpeciesData, SpeciesDataInput } from './speciesPrograms.ts';
import type { WeatherClimate } from './weather-climate.ts';

const id = v.pipe(v.string(), v.regex(/^[a-z][a-zA-Z0-9.:-]*$/u), v.maxLength(128));
const text = v.pipe(v.string(), v.maxLength(4096));
const finite = v.pipe(v.number(), v.finite());
const positive = v.pipe(finite, v.minValue(0.000001), v.maxValue(10000000));
const nonnegative = v.pipe(finite, v.minValue(0), v.maxValue(10000000));
const unit = v.pipe(finite, v.minValue(0), v.maxValue(1));
/** HOST-AUDIT HA9: a weather chain's seed is a 32-bit word. */
const NO_SEED = 0;
const MAX_SEED = 4_294_967_295;
const dimension = v.pipe(positive, v.maxValue(20));
const MAX_OVERSHOOT = 30;
const overshoot = v.pipe(nonnegative, v.maxValue(MAX_OVERSHOOT));
const STRIKE_UNITS = ['world', 'actor'] as const;
/** How a strike row's shape sizes follow its body's scale (OF11b). */
type StrikeUnits = typeof STRIKE_UNITS[number];
/** A flyer's bake has no legs (OF11a): legs are nonnegative, the body stays positive. */
const NO_LEGS = 0;
const legs = v.union([v.literal(NO_LEGS), dimension]);
const duration = v.pipe(positive, v.maxValue(86400));
const ordered = v.pipe(v.tuple([positive, positive]), v.check(([a, b]) => a <= b, 'ordered range'));
const shape = v.variant('kind', [
  v.strictObject({ kind: v.literal('point'), radius: dimension }), v.strictObject({ kind: v.literal('sphere'), radius: dimension }),
  v.strictObject({ kind: v.literal('lane'), length: dimension, width: dimension }),
  v.strictObject({ kind: v.literal('arc'), radius: dimension, halfAngle: v.pipe(positive, v.maxValue(Math.PI)) }),
  v.strictObject({ kind: v.literal('wedge'), length: dimension, halfAngle: v.pipe(positive, v.maxValue(Math.PI)) }),
  v.pipe(v.strictObject({ kind: v.literal('ring'), inner: nonnegative, outer: dimension }), v.check((r) => r.inner <= r.outer, 'ordered ring')),
]);
const strike: v.StrictObjectSchema<{ readonly debris: v.ExactOptionalSchema<v.GenericSchema<StrikeDebrisPolicy>, undefined>; readonly id: v.GenericSchema<StrikeRowsInput['id'], StrikeRows['id']>; readonly shape: v.GenericSchema<StrikeRowsInput['shape'], StrikeRows['shape']>; readonly windup: v.GenericSchema<StrikeRowsInput['windup'], StrikeRows['windup']>; readonly active: v.GenericSchema<StrikeRowsInput['active'], StrikeRows['active']>; readonly recover: v.GenericSchema<StrikeRowsInput['recover'], StrikeRows['recover']>; readonly cooldown: v.GenericSchema<StrikeRowsInput['cooldown'], StrikeRows['cooldown']>; readonly range: v.GenericSchema<StrikeRowsInput['range'], StrikeRows['range']>; readonly damage: v.GenericSchema<StrikeRowsInput['damage'], StrikeRows['damage']>; readonly tags: v.SchemaWithPipe<readonly [v.ArraySchema<v.GenericSchema<`${string}.${string}`>, undefined>, v.MaxLengthAction<StrikeRows['tags'], 32, undefined>]>; readonly weight: v.GenericSchema<StrikeRowsInput['weight'], StrikeRows['weight']>; readonly speed: v.GenericSchema<StrikeRowsInput['speed'], StrikeRows['speed']>; readonly overshoot: v.ExactOptionalSchema<v.GenericSchema<number, number>, undefined>; readonly units: v.ExactOptionalSchema<v.GenericSchema<StrikeUnits, StrikeUnits>, undefined>; } & StrikePartEntries, undefined> = v.strictObject({ ...STRIKE_PARTS, debris: v.exactOptional(StrikeDebrisSchema), id, shape, windup: nonnegative, active: nonnegative, recover: nonnegative, cooldown: nonnegative, range: dimension, damage: nonnegative,
  tags: v.pipe(v.array(v.custom<`${string}.${string}`>((value) => typeof value === 'string' && value.length <= 128 && /^[a-z][a-zA-Z0-9.-]*\.[a-zA-Z0-9.-]+$/u.test(value))), v.maxLength(32)), weight: nonnegative, speed: v.pipe(nonnegative, v.maxValue(15)),
  /** OF11b: a lane charge runs this far past its target (a challenge brain scores its charge by its own tuning). */
  overshoot: v.exactOptional(overshoot),
  /** OF11b: how the shape's sizes follow the body's scale: `world` metres as written, `actor` times the scale. Absent, they
   *  grow with a body larger than scale 1 and never shrink (the engine runner's default, as every row so far meant). */
  units: v.exactOptional(v.picklist(STRIKE_UNITS)) });
const numbers = v.strictObject({ overcast: unit, rain: unit, wet: unit, wind: unit, fog: unit });
/** HOST-AUDIT HA9: a chain's stream is the world seed's mixed with `seed` (else the row id's own stream); `first` is a
 *  state's length when the chain starts in it (its `length` after). */
const firstLength = v.exactOptional(ordered);
const chainSeed = v.exactOptional(v.pipe(finite, v.integer(), v.minValue(NO_SEED), v.maxValue(MAX_SEED)));
const weather = v.strictObject({ id, states: v.pipe(v.array(v.strictObject({ id, next: id, length: ordered, first: firstLength, numbers })), v.minLength(1), v.maxLength(64)), initial: numbers, soak: unit, dry: unit,
  seed: chainSeed,
  modes: v.pipe(v.array(v.strictObject({ id, hold: v.nullable(id), at: unit, dry: v.boolean() })), v.maxLength(64)),
  /** HOST-AUDIT HA9 (G3): declared channels, local cells, holds, strikes, wind, lifts and cover (weather-climate.ts) */
  climate: v.exactOptional(WeatherClimateSchema) });
/** OF23e3: a weather row may name its program instead of a plain chain: a product file the server parses as a
 *  `WeatherProgram` and runs (the rows a native assembly's `weather.program` host read; Pine's `world/weather.json`). */
const programFile = v.pipe(text, v.nonEmpty());
const programWeather = v.strictObject({ id, program: programFile });
const weatherRow = v.union([weather, programWeather]);
const hour = v.pipe(finite, v.minValue(0), v.maxValue(24));
/** A schedule may run to the next night: hours from 0 to 48. */
const NO_HOURS = 0;
const TWO_DAYS = 48;
const ONE_DAY = 24;
const SPAN_SLACK = 1e-9;
const PHASE_END = 1;
/** A phase clock's start and picks stand in [0, 1) (1 is the next day's 0, which the engine reads as 06:00 but lights as
 *  night), its sky keys in [0, 1] (a key at 1 closes the loop); an hour clock's are bounded by their schemas. */
/** HA6: a sky's curve points in the clock's units (its night, the moon's fade, dawn); the sun heights are not points. */
type Points = readonly number[];
type CurvePoints = Readonly<{ night: Readonly<{ rise: Points; fall: Points; eve?: Readonly<{ span: Points }> }>; fade: Readonly<{ moonIn: Points; moonOut: Points }>; dawn?: Readonly<{ at: number; width: Points }> }>;
function curvePoints(curves: CurvePoints | undefined): number[] {
  if (curves === undefined) {
    return [];
  }
  const { night, fade, dawn } = curves;
  return [...night.rise, ...night.fall, ...(night.eve?.span ?? []), ...fade.moonIn, ...fade.moonOut, ...(dawn === undefined ? [] : [dawn.at, ...dawn.width])];
}
function dayPointsInUnits(row: Readonly<{ units: string; start: number; times?: Readonly<Record<string, number>>; fixed: Readonly<Record<string, number>>; presets: Readonly<Record<string, number>>; sky?: Readonly<{ keys: readonly Readonly<{ at: number }>[]; curves?: CurvePoints }> }>): boolean {
  if (row.units !== 'phase') {
    return true;
  }
  const picks = [row.start, ...Object.values(row.fixed), ...Object.values(row.presets), ...Object.values(row.times ?? {})];
  const keys = [...(row.sky?.keys ?? []).map((point: Readonly<{ at: number }>): number => point.at), ...curvePoints(row.sky?.curves)];
  return picks.every((point: number): boolean => point >= NO_HOURS && point < PHASE_END) && keys.every((point: number): boolean => point >= NO_HOURS && point <= PHASE_END);
}
/** A schedule segment's end may pass midnight (`dayCycle.ts` DayClockSegment: `to` may pass 24). */
const hourEnd = v.pipe(finite, v.minValue(NO_HOURS), v.maxValue(TWO_DAYS));
/** HOST-AUDIT HA6 (G2): the one clock and the one sky. A phase clock (`units: 'phase'`) counts 0 to 1 with `dayFraction`
 *  its day; `pauseOnPin` pauses it when a time is picked; `mode`, `rate`, `ease`, `night`, `path` and `sky` are
 *  `day-sky.ts`'s. Absent, the row runs as before. */
const MAX_NAMED_TIMES = 64;
/** Named times a URL (`?tod=`), a script or a quest may set the clock to: a name and a clock point, as the picks. */
const namedTimes = v.pipe(v.record(id, finite), v.check((row: Readonly<Record<string, number>>): boolean => Object.keys(row).length <= MAX_NAMED_TIMES, 'at most 64 named times'));
const dayClock = { dayFraction: v.exactOptional(DayFractionSchema), pauseOnPin: v.exactOptional(v.boolean()), times: v.exactOptional(namedTimes), mode: v.exactOptional(DayModeSchema),
  rate: v.exactOptional(DayRateSchema), ease: v.exactOptional(DayEaseSchema), night: v.exactOptional(DayNightSchema), path: v.exactOptional(DayPathSchema),
  sky: v.exactOptional(DaySkySchema) };
const day = v.strictObject({ id, units: v.picklist(['hour', 'phase']), start: hour, ...dayClock,
  schedule: v.pipe(v.array(v.strictObject({ phase: v.picklist(['dawn', 'day', 'golden', 'dusk', 'night']), from: hourEnd, to: hourEnd, minutes: duration })), v.minLength(1), v.maxLength(64)),
  sun: v.strictObject({ maxElevation: v.pipe(finite, v.minValue(0), v.maxValue(90)), azimuthOffset: v.pipe(finite, v.minValue(-180), v.maxValue(180)) }),
  fixed: v.strictObject({ midday: hour, golden: hour, sunset: hour, night: hour }), presets: v.strictObject({ dawn: hour, noon: hour, dusk: hour, night: hour }) });
const mods = v.strictObject({ speed: positive, chargeDist: positive, damageTaken: positive, chargeDamage: nonnegative, relentless: v.boolean() });
// Body Y names the rig pivot. A flying hull can place it at zero.
const GROUND_PIVOT = 0;
const bodyPivot = v.union([v.literal(GROUND_PIVOT), dimension]);
const dims = v.strictObject({ bodyY: bodyPivot, bodyHalfLen: dimension, bodyRadius: dimension, headRadius: dimension, legLen: legs,
  feet: v.pipe(v.array(v.tuple([finite, finite])), v.maxLength(16)), halfWidth: dimension, capsuleAxis: v.exactOptional(v.picklist(['y', 'z'])) });
const variant = v.strictObject({ id, label: text, rarity: v.picklist(['common', 'uncommon', 'rare', 'legendary']), weight: nonnegative, scale: ordered, hp: positive, mods });
const flight = v.strictObject({ altitude: v.pipe(finite, v.minValue(-250), v.maxValue(250)),
  above: v.exactOptional(v.picklist(['ground', 'world'])), climbRate: v.pipe(positive, v.maxValue(30)), diveRate: v.pipe(positive, v.maxValue(30)),
  lockRange: v.exactOptional(v.pipe(positive, v.maxValue(600))), bank: v.exactOptional(v.pipe(finite, v.check(n => n > 0 && n < Math.PI / 2, 'flight bank between 0 and pi/2'))) });
const MAX_ABILITIES = 32;
const abilities = v.pipe(v.array(CreatureAbilitySchema), v.maxLength(MAX_ABILITIES));
// HOST-AUDIT HA14 (G7): `mass` and the reserved combat `rules` (item-template.ts)
const species = v.strictObject({ ...SPECIES_PARTS, id, kind: id, label: text, capExempt: v.exactOptional(v.boolean()), harvest: v.exactOptional(HarvestDropsSchema),
  // HOST-AUDIT HA16: the harvest's hold (harvest-rows.ts)
  harvestTime: v.exactOptional(HarvestTimeSchema), aggressive: v.boolean(), lockable: v.boolean(), dims, flight: v.exactOptional(flight),
  variants: v.pipe(v.array(variant), v.minLength(1), v.maxLength(64)),
  type: v.exactOptional(CreatureTypeSchema), body: v.exactOptional(CreatureBodySchema),
  temperament: v.exactOptional(CreatureTemperamentSchema), senses: v.exactOptional(CreatureSensesSchema),
  abilities: v.exactOptional(abilities), presentation: v.exactOptional(CreaturePresentationSchema), mount: v.exactOptional(CreatureMountSchema),
  attackable: v.exactOptional(CreatureAttackableSchema),
  // ONE-FORMAT OF30: a declared species may carry its view projection (Nalati's balbal guest), so no species programme holds it
  projection: v.exactOptional(ActorProjectionV2Schema),
  // HOST-AUDIT HA15 (0.119): the kind's sim record (the species program's row), so a world raises a body its population
  // never boots (an encounter's riders, an arena guest) from the row, where a shard shipped its own species book
  sim: v.exactOptional(SpeciesSchema),
  // HOST-AUDIT HA15 (0.119): the look book that holds the kind's packed look row and its skeleton's bones
  // oxlint-disable-next-line unicorn/max-nested-calls -- a valibot schema nests its pipes
  book: v.exactOptional(v.pipe(v.string(), v.regex(/^look\/creature-books\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,179}\.json$/u))),
  // HOST-AUDIT HA15 (0.119): a directed kind's row (an encounter's riders steered by a signal and clock), where a shard
  // shipped it on its own species book's look row
  directed: v.exactOptional(DirectedSpeciesSchema) });
const parameter = v.union([finite, v.boolean(), text, v.pipe(v.array(finite), v.maxLength(16))]);
const animationParameters = v.record(id, parameter);
const lookAnimation = v.strictObject({
  recipe: id, parameters: animationParameters, clipMap: v.exactOptional(SkinClipMapSchema),
});
const look = v.strictObject({ id, species: id, recipe: id, material: v.optional(v.nullable(id), null), parameters: v.record(id, parameter),
  animation: lookAnimation });
const basicCompendium = v.strictObject({ id, className: id, title: text, tabs: v.pipe(v.array(v.strictObject({ id, label: text })), v.maxLength(16)), stamp: text,
  stats: v.pipe(v.array(v.strictObject({ label: text, value: text })), v.maxLength(8)),
  entries: v.pipe(v.array(v.strictObject({ id, kind: v.literal('species'), tab: id, name: text, notes: text, sketch: v.pipe(text, v.check(sketchReference, 'bounded inert SVG data or admitted sketch hash')), species: id })), v.maxLength(256)) });
const loot = v.union([
  v.strictObject({ id, gear: v.literal('purse.coins'), finds: v.null(), marks: v.null(), charted: v.boolean(), chime: id, economy: v.exactOptional(LootEconomySchema) }),
  v.strictObject({ id, economy: BarterEconomySchema }),
]);
const raw: v.StrictObjectSchema<{ readonly strikes: v.SchemaWithPipe<readonly [v.ArraySchema<typeof strike, undefined>, v.MaxLengthAction<ShardRows['strikes'], 256, undefined>]>; readonly weather: v.GenericSchema<ShardRowsInput['weather'], ShardRows['weather']>; readonly days: v.GenericSchema<ShardRowsInput['days'], ShardRows['days']>; readonly species: v.GenericSchema<ShardRowsInput['species'], ShardRows['species']>; readonly looks: v.GenericSchema<ShardRowsInput['looks'], ShardRows['looks']>; readonly compendiums: v.GenericSchema<ShardRowsInput['compendiums'], ShardRows['compendiums']>; readonly loot: v.GenericSchema<ShardRowsInput['loot'], ShardRows['loot']>; }, undefined> = v.strictObject({ strikes: v.pipe(v.array(strike), v.maxLength(256)), weather: v.pipe(v.array(weatherRow), v.maxLength(16)), days: v.pipe(v.array(day), v.maxLength(16)),
  species: v.pipe(v.array(species), v.maxLength(256)), looks: v.pipe(v.array(look), v.maxLength(256)), compendiums: v.pipe(v.array(v.union([basicCompendium, JournalRowSchema])), v.maxLength(16)), loot: v.pipe(v.array(loot), v.maxLength(16)) });
/** Pure author rows: numeric weights, state output tables, clocks and registered view/presentation recipes. */

/** Reference, uniqueness and complete clock/weather transition rules for data rows. */
/** HOST-AUDIT HA15 (0.119): the fields the sim rule reads of a species row. */
interface SimSpecies { readonly id: string; readonly kind: string; readonly variants: readonly { readonly id: string }[];
  readonly sim?: { readonly kind: string; readonly variants: readonly { readonly id: string }[]; readonly spawnOnly?: readonly { readonly id: string }[] } }

// HA15: a row's sim record is its own kind's, and every variant it raises is one the row declares
function speciesSimRules(speciesRows: readonly SimSpecies[]): string[] {
  const errors: string[] = [];
  for (const row of speciesRows) {
    if (row.sim !== undefined) {
      const declared = new Set(row.variants.map((owned: Readonly<{ id: string }>): string => owned.id));
      const raised = [...row.sim.variants, ...row.sim.spawnOnly ?? []];
      if (row.sim.kind !== row.kind || raised.some((raisedRow: Readonly<{ id: string }>): boolean => !declared.has(raisedRow.id))) {
        errors.push(`species sim: ${row.id}`);
      }
    }
  }
  return errors;
}

function rowRules(rows: ShardRows): string[] {
  const errors: string[] = harvestSpeciesRules(rows.species);
  for (const list of Object.values(rows)) if (new Set(list.map((r) => r.id)).size !== list.length) errors.push('unique row ids');
  for (const row of rows.loot) if (row.economy !== undefined && !('kind' in row.economy)) errors.push(...lootEconomyRules(row.economy));
  // OF23e3: a row that names its program has no chain to check
  for (const w of rows.weather) {
    if (!('program' in w)) {
      const states = new Set(w.states.map((s) => s.id));
      if (states.size !== w.states.length || w.states.some((s) => !states.has(s.next)) || w.modes.some((m) => m.hold !== null && !states.has(m.hold)) || new Set(w.modes.map((m) => m.id)).size !== w.modes.length) errors.push('weather states and transitions');
    }
  }
  // HA6: a schedule spans one day from any start hour (a keyed sky's runs 6 to 30), to rounding; a phase clock's
  // points (start, picks, sky keys) stand in 0 to 1.
  for (const clock of rows.days) { if (!dayPointsInUnits(clock)) { errors.push('day clock points stand in its units'); } }
  for (const d of rows.days) if (Math.abs((d.schedule.at(-1)?.to ?? NO_HOURS) - (d.schedule[0]?.from ?? NO_HOURS) - ONE_DAY) > SPAN_SLACK || (d.schedule[0]?.from ?? ONE_DAY) >= ONE_DAY || d.schedule.some((s, i) => s.from >= s.to || (i > 0 && d.schedule[i - 1]?.to !== s.from))) errors.push('complete ordered day schedule');
  const speciesIds = new Set(rows.species.map((s) => s.id));
  errors.push(...strikeDebrisCatalogueRules(rows), ...creatureSizeRules(rows.species), ...creatureMountRules(rows.species));
  for (const s of rows.species) if (new Set(s.variants.map((r) => r.id)).size !== s.variants.length || s.variants.some((r) => r.scale[1] > 10)) errors.push('species variants');
  errors.push(...speciesSimRules(rows.species));
  const strikeIds = new Set<string>();
  for (const strikeRow of rows.strikes) { strikeIds.add(strikeRow.id); }
  const lookIds = new Set<string>();
  for (const lookRow of rows.looks) {
    lookIds.add(lookRow.id);
    if (lookRow.animation.clipMap !== undefined && lookRow.animation.recipe !== SKIN_CLIPS_RECIPE) {
      errors.push('Clip maps require platform.clips');
    }
  }
  for (const speciesRow of rows.species) {
    for (const ability of speciesRow.abilities ?? []) {
      if (!strikeIds.has(ability.use)) { errors.push(`Unknown creature ability: ${ability.use}`); }
    }
    if (speciesRow.body !== undefined && !lookIds.has(speciesRow.body.look)) { errors.push(`Unknown creature look: ${speciesRow.body.look}`); }
    if (speciesRow.body?.swap !== undefined && !lookIds.has(speciesRow.body.swap.look)) { errors.push(`Unknown creature look: ${speciesRow.body.swap.look}`); }
  }
  for (const l of rows.looks) if (!speciesIds.has(l.species)) errors.push('look species');
  for (const c of rows.compendiums) {
    if ('kind' in c) { errors.push(...journalRowRules(c)); continue; }
    const tabs = new Set(c.tabs.map((t) => t.id));
    if (tabs.size !== c.tabs.length || new Set(c.entries.map((e) => e.id)).size !== c.entries.length || c.entries.some((e) => !tabs.has(e.tab) || !speciesIds.has(e.species))) errors.push('compendium references');
  }
  return errors;
}
// A value check (a bound) leaves the rows typed, so this message can run on rows `raw` refuses: it reads them, never throws.
function rowMessage(issue: Readonly<{ input: unknown }>): string {
  const parsed = v.safeParse(raw, issue.input);
  if (!parsed.success) {
    return 'row reference rules: the rows are refused first';
  }
  const reasons = rowRules(parsed.output);
  return `row reference rules: ${reasons.join('; ')}`;
}
/** The independent JSON check runs before strict row schemas; functions/accessors/cycles never become data. */
const RowsSchema: v.SchemaWithPipe<readonly [v.UnknownSchema, v.CheckAction<unknown, 'JSON-only rows'>, typeof raw, v.CheckAction<ShardRows, typeof rowMessage>]> = v.pipe(v.unknown(), v.check(isJsonData, 'JSON-only rows'), raw, v.check((rows) => rowRules(rows).length === 0, rowMessage));
/** Validate rows at the author boundary, before JSON serialization can erase closures. */
function parseRows(input: unknown): ShardRows { return v.parse(RowsSchema, input); }

/** Admitted author data independent of validator implementation metadata. */
type StrikeRowsInput = StrikeRows;
interface StrikeRows extends StrikeParts { debris?: StrikeDebrisPolicy; id: string; shape: ({ kind: 'point'; radius: number; }) | ({ kind: 'sphere'; radius: number; }) | ({ kind: 'lane'; length: number; width: number; }) | ({ kind: 'arc'; radius: number; halfAngle: number; }) | ({ kind: 'wedge'; length: number; halfAngle: number; }) | ({ kind: 'ring'; inner: number; outer: number; }); windup: number; active: number; recover: number; cooldown: number; range: number; damage: number; tags: (`${string}.${string}`)[]; weight: number; speed: number; overshoot?: number; units?: StrikeUnits; }
interface ShardRowsInput { strikes: (StrikeRowsInput)[]; weather: (({ id: string; states: ({ id: string; next: string; length: [number, number]; first?: [number, number]; numbers: { overcast: number; rain: number; wet: number; wind: number; fog: number; }; })[]; initial: { overcast: number; rain: number; wet: number; wind: number; fog: number; }; soak: number; dry: number; seed?: number; modes: ({ id: string; hold: (string) | null; at: number; dry: boolean; })[]; climate?: WeatherClimate; }) | ({ id: string; program: string; }))[]; days: ({ id: string; units: 'hour' | 'phase'; start: number; dayFraction?: number; pauseOnPin?: boolean; times?: Record<string, number>; mode?: DayMode; rate?: number; ease?: number; night?: DayPhase[]; path?: DayPath; sky?: DaySky; schedule: ({ phase: 'dawn' | 'day' | 'golden' | 'dusk' | 'night'; from: number; to: number; minutes: number; })[]; sun: { maxElevation: number; azimuthOffset: number; }; fixed: { midday: number; golden: number; sunset: number; night: number; }; presets: { dawn: number; noon: number; dusk: number; night: number; }; })[]; species: SpeciesRowInput[]; looks: ({ id: string; species: string; recipe: string; material?: (string) | null | undefined; parameters: Record<string, (number) | (boolean) | (string) | ((number)[])>; animation: { recipe: string; parameters: Record<string, (number) | (boolean) | (string) | ((number)[])>; clipMap?: SkinClipMap<string>; }; })[]; compendiums: (({ id: string; className: string; title: string; tabs: ({ id: string; label: string; })[]; stamp: string; stats: ({ label: string; value: string; })[]; entries: ({ id: string; kind: 'species'; tab: string; name: string; notes: string; sketch: string; species: string; })[]; }) | (v.InferInput<typeof JournalRowSchema>))[]; loot: (({ id: string; gear: 'purse.coins'; finds: null; marks: null; charted: boolean; chime: string; economy?: v.InferInput<typeof LootEconomySchema>; }) | ({ id: string; economy: v.InferInput<typeof BarterEconomySchema>; }))[]; }
// oxlint-disable-next-line typescript/consistent-type-definitions -- Object.values needs the original implicit dictionary contract for row validation.
type ShardRows = { strikes: (StrikeRows)[]; weather: (({ id: string; states: ({ id: string; next: string; length: [number, number]; first?: [number, number]; numbers: { overcast: number; rain: number; wet: number; wind: number; fog: number; }; })[]; initial: { overcast: number; rain: number; wet: number; wind: number; fog: number; }; soak: number; dry: number; seed?: number; modes: ({ id: string; hold: (string) | null; at: number; dry: boolean; })[]; climate?: WeatherClimate; }) | ({ id: string; program: string; }))[]; days: ({ id: string; units: 'hour' | 'phase'; start: number; dayFraction?: number; pauseOnPin?: boolean; times?: Record<string, number>; mode?: DayMode; rate?: number; ease?: number; night?: DayPhase[]; path?: DayPath; sky?: DaySky; schedule: ({ phase: 'dawn' | 'day' | 'golden' | 'dusk' | 'night'; from: number; to: number; minutes: number; })[]; sun: { maxElevation: number; azimuthOffset: number; }; fixed: { midday: number; golden: number; sunset: number; night: number; }; presets: { dawn: number; noon: number; dusk: number; night: number; }; })[]; species: SpeciesRow[]; looks: ({ id: string; species: string; recipe: string; material: (string) | null; parameters: Record<string, (number) | (boolean) | (string) | ((number)[])>; animation: { recipe: string; parameters: Record<string, (number) | (boolean) | (string) | ((number)[])>; clipMap?: SkinClipMap; }; })[]; compendiums: (({ id: string; className: string; title: string; tabs: ({ id: string; label: string; })[]; stamp: string; stats: ({ label: string; value: string; })[]; entries: ({ id: string; kind: 'species'; tab: string; name: string; notes: string; sketch: string; species: string; })[]; }) | (v.InferOutput<typeof JournalRowSchema>))[]; loot: (({ id: string; gear: 'purse.coins'; finds: null; marks: null; charted: boolean; chime: string; economy?: v.InferOutput<typeof LootEconomySchema>; }) | ({ id: string; economy: v.InferOutput<typeof BarterEconomySchema>; }))[]; };

type SpeciesRowInput = Omit<SpeciesRow, "abilities" | "mount" | "sim"> & { abilities?: CreatureAbilityInput[]; mount?: CreatureMountInput; sim?: SpeciesDataInput };

/** A species keeps its old fields, with optional explicit creature layers. */
interface SpeciesRow extends CreatureLayers, SpeciesParts { capExempt?: boolean; projection?: ActorProjectionV2Rows; sim?: SpeciesData; book?: string; directed?: DirectedSpeciesRows; harvest?: HarvestDrop[]; harvestTime?: HarvestTime; id: string; kind: string; label: string; aggressive: boolean; lockable: boolean; dims: { bodyY: number; bodyHalfLen: number; bodyRadius: number; headRadius: number; legLen: number; feet: ([number, number])[]; halfWidth: number; capsuleAxis?: 'y' | 'z'; }; flight?: { altitude: number; above?: 'ground' | 'world'; climbRate: number; diveRate: number; lockRange?: number; bank?: number; }; variants: ({ id: string; label: string; rarity: 'common' | 'uncommon' | 'rare' | 'legendary'; weight: number; scale: [number, number]; hp: number; mods: { speed: number; chargeDist: number; damageTaken: number; chargeDamage: number; relentless: boolean; }; })[]; }

export { rowRules, RowsSchema, parseRows };
export type { StrikeRowsInput, StrikeRows, ShardRowsInput, ShardRows, SpeciesRow };
