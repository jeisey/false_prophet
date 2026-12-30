/**
 * Level 2 — DEAD NEON: the outskirts of Las Vegas, one dimension to the left.
 *
 * Hub and spoke: the tour bus comes down beside a highway crossroads. Four
 * signals sit at equal distance in four directions and are ALL live from the
 * start, so the route is the player's call; the dead casino waits up the road.
 * Asphalt is the fastest way around and the most dangerous place to stand.
 *
 * Coordinates are authored at 1x and scaled, exactly like the island.
 */
import { scaler, type MapDef, type RegionDef, type SignDef, type SiteDef, type Vec } from './map';

const VEGAS_SCALE = 1.55;
const { P, PV } = scaler(VEGAS_SCALE);

const WORLD = { width: P(4400), height: P(4600) };

const OUTLINE: Vec[] = PV([
  [700, 260], [1250, 330], [1600, 180], [2200, 140], [2800, 180], [3160, 330], [3700, 250], [4150, 620], [4240, 1200],
  [4160, 1750], [4270, 2300], [4180, 2740], [4280, 3250], [4170, 3800], [3900, 4280], [3300, 4430], [2700, 4350],
  [2200, 4480], [1700, 4380], [1080, 4450], [520, 4300], [200, 3840], [130, 3300], [240, 2800], [120, 2300],
  [230, 1700], [140, 1150], [330, 600],
]);

const REGIONS: RegionDef[] = [
  {
    id: 'crossroads', name: 'MILE MARKER 666', ground: ['#2a1f36', '#3a2b48'],
    poly: PV([[1500, 1600], [2900, 1600], [2750, 2500], [3100, 3050], [2450, 3300], [1900, 3300], [1300, 3050], [1650, 2500]]),
    mix: { chip: 5, tumble: 2, scorpion: 2 },
    decor: [{ kind: 'scrub', density: 1.4 }, { kind: 'cactus', density: 0.78 }, { kind: 'tires', density: 0.39 }, { kind: 'pole', density: 0.22 }, { kind: 'redrock', density: 0.62 }],
  },
  {
    id: 'dunes', name: 'SHARKSKIN DUNES', ground: ['#4a3350', '#664664'],
    poly: PV([[100, 1500], [1500, 1600], [1650, 2500], [1300, 3050], [100, 3050]]),
    mix: { scorpion: 5, tumble: 3, chip: 3, buzzard: 1 },
    decor: [{ kind: 'scrub', density: 0.93 }, { kind: 'steer', density: 0.62 }, { kind: 'joshua', density: 0.54 }, { kind: 'redrock', density: 0.62 }, { kind: 'cactus', density: 0.46 }],
  },
  {
    id: 'funland', name: 'LUCKY’S FUNLAND', ground: ['#3a1738', '#5a2350'],
    poly: PV([[100, 3050], [1300, 3050], [1900, 3300], [1950, 4500], [100, 4500]]),
    mix: { dice: 5, chip: 4, bandit: 1.6, lizard: 1 },
    decor: [{ kind: 'booth', density: 0.5 }, { kind: 'carousel', density: 0.5 }, { kind: 'marquee', density: 0.37 }, { kind: 'cards', density: 0.78 }, { kind: 'scrub', density: 0.62 }],
  },
  {
    id: 'gulch', name: 'RATTLESNAKE GULCH', ground: ['#44202c', '#64303a'],
    poly: PV([[2450, 3300], [3100, 3050], [4300, 3050], [4300, 4500], [1950, 4500], [1900, 3300]]),
    mix: { buzzard: 4, scorpion: 4, tumble: 2, chip: 3, lizard: 0.6 },
    decor: [{ kind: 'hoodoo', density: 0.78 }, { kind: 'redrock', density: 1.24 }, { kind: 'cactus', density: 0.78 }, { kind: 'steer', density: 0.54 }],
  },
  {
    id: 'boneyard', name: 'THE NEON BONEYARD', ground: ['#14283a', '#1f3f52'],
    poly: PV([[2900, 1600], [4300, 1450], [4300, 3050], [3100, 3050], [2750, 2500]]),
    mix: { chip: 4, dice: 3, lizard: 2, bandit: 1.6, buzzard: 1 },
    decor: [{ kind: 'neon', density: 0.85 }, { kind: 'marquee', density: 0.62 }, { kind: 'tires', density: 0.46 }, { kind: 'cards', density: 0.31 }, { kind: 'scrub', density: 0.54 }],
  },
  {
    id: 'strip', name: 'THE LAST CHANCE', ground: ['#1c1230', '#2f1d4a'],
    poly: PV([[100, 100], [4300, 100], [4300, 1450], [2900, 1600], [1500, 1600], [100, 1500]]),
    mix: { chip: 4, dice: 3, bandit: 2, lizard: 2, buzzard: 2, scorpion: 1 },
    decor: [{ kind: 'chips', density: 0.54 }, { kind: 'cards', density: 0.62 }, { kind: 'neon', density: 0.37 }, { kind: 'joshua', density: 0.31 }, { kind: 'scrub', density: 0.46 }],
  },
];

const SITES: SiteDef[] = [
  { id: 'A', region: 'dunes', x: P(780), y: P(2200), miniboss: 'loanshark', unlockAfter: 0 },
  { id: 'B', region: 'boneyard', x: P(3620), y: P(2160), miniboss: 'slim', unlockAfter: 0 },
  { id: 'C', region: 'funland', x: P(1120), y: P(3780), miniboss: 'wheel', unlockAfter: 0 },
  { id: 'D', region: 'gulch', x: P(3180), y: P(3860), miniboss: 'snakeeyes', unlockAfter: 0 },
];

const CLIFFS: { pts: Vec[]; w: number }[] = [
  // mesas between the outskirts and the Strip (passes at x≈870 and x≈3530)
  { pts: PV([[200, 1480], [560, 1420], [720, 1470]]), w: 120 },
  { pts: PV([[1000, 1360], [1360, 1300], [1560, 1180]]), w: 110 },
  { pts: PV([[4200, 1480], [3840, 1420], [3680, 1470]]), w: 120 },
  { pts: PV([[3400, 1360], [3040, 1300], [2840, 1180]]), w: 110 },
  // shoulders of the crossroads
  { pts: PV([[1480, 1900], [1420, 2200]]), w: 110 },
  { pts: PV([[2920, 1900], [2980, 2180]]), w: 110 },
  // the Gulch: a crooked slot canyon
  { pts: PV([[2480, 3240], [2620, 3420], [2760, 3480]]), w: 120 },
  { pts: PV([[2540, 3640], [2700, 3700], [2780, 3820]]), w: 110 },
  { pts: PV([[3180, 3180], [3320, 3380], [3300, 3560]]), w: 110 },
  { pts: PV([[3480, 3160], [3640, 3320]]), w: 90 },
  { pts: PV([[3560, 3900], [3680, 4080]]), w: 100 },
  // Funland: collapsed midway
  { pts: PV([[1580, 3640], [1680, 3780]]), w: 80 },
  { pts: PV([[420, 3500], [560, 3640]]), w: 80 },
];

/** Quicksand (slows and drags you in) and two pools nobody should swim in. */
const WATER: MapDef['water'] = [
  { x: P(420), y: P(2080), rx: P(130), ry: P(90), kind: 'bog' },
  { x: P(1130), y: P(1930), rx: P(120), ry: P(80), kind: 'bog' },
  { x: P(800), y: P(2900), rx: P(150), ry: P(90), kind: 'bog' },
  { x: P(1220), y: P(2900), rx: P(110), ry: P(70), kind: 'bog' },
  { x: P(3900), y: P(3640), rx: P(120), ry: P(90), kind: 'bog' },
  { x: P(2860), y: P(4180), rx: P(130), ry: P(70), kind: 'bog' },
  // the motel pool, the log flume
  { x: P(3990), y: P(2430), rx: P(90), ry: P(60), kind: 'deep' },
  { x: P(700), y: P(4090), rx: P(140), ry: P(70), kind: 'deep' },
];

/** The crashed tour bus. */
export const BUS = { x: P(2490), y: P(2460) };

const SOLIDS = [
  { x: P(2420), y: P(2450), r: 58 }, { x: P(2480), y: P(2440), r: 62 }, { x: P(2545), y: P(2430), r: 58 },
];

const TRAILS: Vec[][] = ([
  [[1700, 2720], [1350, 2480], [1050, 2300], [780, 2200]],
  [[2000, 2900], [1750, 3200], [1480, 3480], [1120, 3780]],
  [[2420, 2900], [2600, 3180], [2900, 3300], [3060, 3500], [3000, 3700], [3180, 3860]],
  [[2700, 2640], [3000, 2420], [3300, 2300], [3620, 2160]],
  // the long way round
  [[780, 2200], [560, 2600], [500, 3100], [760, 3500], [1120, 3780]],
  [[3180, 3860], [3620, 3600], [3860, 3100], [3780, 2600], [3620, 2160]],
  [[1120, 3780], [1700, 3980], [2230, 4060], [2750, 4020], [3180, 3860]],
  [[780, 2200], [900, 1750], [1300, 1560], [1800, 1560], [2200, 1500]],
  [[3620, 2160], [3450, 1720], [3050, 1560], [2600, 1560], [2200, 1500]],
] as Vec[][]).map(PV);

const ROADS: MapDef['roads'] = [
  { id: 'route666', pts: PV([[2200, 1360], [2200, 1700], [2140, 2100], [2200, 2500], [2200, 2900], [2290, 3300], [2200, 3750], [2230, 4150], [2200, 4480]]), w: 210 },
  { id: 'lastmile', pts: PV([[120, 2620], [620, 2740], [1150, 2640], [1700, 2720], [2200, 2700], [2700, 2640], [3200, 2740], [3750, 2640], [4270, 2700]]), w: 210 },
];

const ROAD_CASES: Vec[] = PV([
  [1840, 2460], [300, 1900], [1260, 2140], [480, 3960], [1700, 3560], [2640, 3560], [3560, 4260], [4080, 3420],
  [4060, 2060], [3300, 1700], [1080, 1040], [3340, 1000],
]);

const SLOTS: Vec[] = PV([
  [2010, 2330], [1500, 2900], [380, 2420], [860, 3260], [2560, 4180], [3420, 3020], [3960, 1880], [2560, 1720],
]);

const SIGNS: SignDef[] = [
  { x: P(1480), y: P(2470), text: 'SHARKSKIN DUNES', style: 'region' },
  { x: P(2960), y: P(2330), text: 'NEON BONEYARD', style: 'region' },
  { x: P(1880), y: P(3190), text: 'LUCKY’S FUNLAND', style: 'region' },
  { x: P(2500), y: P(3110), text: 'RATTLESNAKE GULCH', style: 'region' },
  { x: P(2360), y: P(1640), text: 'THE LAST CHANCE', style: 'region' },
  { x: P(2060), y: P(2620), text: 'MILE MARKER 666. Someone has scratched out “DAYS SINCE LAST PORTAL”.', style: 'note' },
  { x: P(2040), y: P(1470), text: 'HARVEST STATION 21 — THE HOUSE ALWAYS RESONATES', style: 'alien' },
  { x: P(620), y: P(2480), text: 'Dune plaque: “LOANS AGAINST ONE (1) VOICE. FRIENDLY TERMS. SHARP TEETH.”', style: 'alien' },
  { x: P(3300), y: P(2480), text: 'A dead sign still hums in E. It has been humming for forty years.', style: 'note' },
];

/** The Last Chance: a dead casino inside a ring of stage lights. */
const FINALE: MapDef['finale'] = {
  region: 'pit',
  x: P(2200),
  y: P(1020),
  barrierRadius: 540,
  barrierThickness: 44,
  gateAngle: Math.PI / 2,
  gateHalfWidth: 0.34,
  portal: { x: P(2200), y: P(370) },
  solid: { dx: 0, dy: -70, r: 76, squash: 1.5 },
};

export const VEGAS_MAP: MapDef = {
  scale: VEGAS_SCALE,
  world: WORLD,
  outline: OUTLINE,
  regions: REGIONS,
  fallbackRegion: 'crossroads',
  finale: FINALE,
  start: { x: P(2320), y: P(2570) },
  sites: SITES,
  cliffs: CLIFFS,
  water: WATER,
  solids: SOLIDS,
  trails: TRAILS,
  roads: ROADS,
  roadCases: ROAD_CASES,
  slots: SLOTS,
  signs: SIGNS,
  padRadius: 260,
  background: '#0a0612',
};

/** Tuning for the level's own rules (see game/systems/VegasRules.ts). */
export const VEGAS_RULES = {
  road: { speedMul: 1.22 },
  /** Ghost traffic: a full bar of warning, then something with no driver. */
  traffic: {
    firstAt: 40,
    interval: [15, 24] as [number, number],
    surgeInterval: [8, 14] as [number, number],
    warnBeats: 4,
    speed: 980,
    halfWidth: 46,
    playerDamage: 20,
    enemyDamage: 140,
  },
  slots: { radius: 62, spinSeconds: 1.7 },
  /** Gusts shove the band, light enemies and loose pickups downwind. */
  wind: { firstAt: 85, interval: [34, 52] as [number, number], seconds: 7, warn: 1.6, push: 44, surgePush: 66 },
  /** Quicksand pulls toward its center (units/s). */
  sinkPull: 30,
};
