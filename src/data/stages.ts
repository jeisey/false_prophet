/**
 * The playable stages (levels). A stage bundles everything that differs
 * between levels: the map, the song, the roster and all level-specific words.
 * Rules, upgrades, the 18:00 clock and the band itself are shared.
 *
 * (`RunState.level` is the band's XP level, hence "stage" for the place.)
 */
import { SONGS, type SongDef, type SongId } from '../config/audioConfig';
import { FINAL_BOSS, PIT_BOSS, type EnemyKind, type FinalBossDef } from './enemies';
import { ISLAND_MAP } from './island';
import type { MapDef } from './map';
import { BOSS_LINES, INTRO_PANELS, TRANSMISSIONS, VEGAS_BOSS_LINES, VEGAS_INTRO_PANELS, VEGAS_TRANSMISSIONS, type BossLines, type IntroPanel, type Transmission } from './lore';
import { VEGAS_MAP } from './vegas';

export type StageId = 'island' | 'vegas';

export interface StageDef {
  id: StageId;
  /** 1-based order in menus. */
  number: number;
  name: string;
  place: string;
  blurb: string;
  accentCss: string;
  map: MapDef;
  /**
   * Tracks the player can choose for this stage, the default first. They must
   * share one tempo: fire rates and boss patterns follow the beat, so a song
   * choice may never make a level easier or harder.
   */
  songs: readonly [SongDef, ...SongDef[]];

  /** Minutes of elapsed run time before a species can appear. */
  unlockMin: Partial<Record<EnemyKind, number>>;
  /** Weak filler: spawns in packs, is never elite. */
  fodder: EnemyKind;
  /** Second-tier regular used for packs, swarms and elite fallbacks. */
  grunt: EnemyKind;
  /** Third regular mixed into later rescue waves. */
  bruiser: EnemyKind;
  finalBoss: FinalBossDef;

  transmissions: Record<'start' | 'firstRescue' | 'surge' | 'fullBand' | 'bossDefeat', Transmission>;
  bossLines: BossLines;
  intro: readonly IntroPanel[];
  text: {
    /** Region banner of the final arena. */
    finaleName: string;
    finaleOpen: string;
    reachFinale: string;
    destroyBoss: string;
    reachPortal: string;
    breakCore: string;
    coreLabel: string;
    releaseLine: string;
    signalToast: string;
    surge: string;
    surgeSub: string;
    bossDown: string;
    win: string;
    loseTime: string;
    loseHealth: string;
    winSmall: string;
    loseBig: [string, string];
    newBest: string;
  };
}

export const STAGES: Record<StageId, StageDef> = {
  island: {
    id: 'island',
    number: 1,
    name: 'BREAKDOWN',
    place: 'THE ISLAND',
    blurb: 'Their plane is down. The wildlife is percussion.',
    accentCss: '#ff2a2a',
    map: ISLAND_MAP,
    songs: [SONGS.nullHymn, SONGS.breakdown],
    unlockMin: { tick: 0, maraca: 0, castanet: 0.6, tambourine: 1.4, mantis: 2.2, tuba: 3.2, metronome: 4.5 },
    fodder: 'tick',
    grunt: 'maraca',
    bruiser: 'castanet',
    finalBoss: FINAL_BOSS,
    transmissions: TRANSMISSIONS,
    bossLines: BOSS_LINES,
    intro: INTRO_PANELS,
    text: {
      finaleName: 'THE RESONANCE SPIRE',
      finaleOpen: 'THE SPIRE IS OPEN',
      reachFinale: 'REACH THE SPIRE',
      destroyBoss: 'DESTROY THE NULL MAESTRO',
      reachPortal: 'REACH THE PORTAL',
      breakCore: 'BREAK THE SIPHON',
      coreLabel: 'SIPHON CORE',
      releaseLine: 'Keep them off me — this glass is thick!',
      signalToast: 'NEW SIGNAL',
      surge: 'THE ISLAND STIRS',
      surgeSub: 'something bigger is coming',
      bossDown: 'THE STORM BREAKS',
      win: 'The spectral storm tears open. Five survivors, one song, and a plane-shaped hole in an alien harvest.',
      loseTime: 'The Resonance Harvester completes its extraction. FALSE PROPHET is filed away as a very loud specimen.',
      loseHealth: 'The band falls silent. The island keeps the recording.',
      winSmall: 'REUNITED',
      loseBig: ['HARVEST', 'COMPLETE'],
      newBest: 'NEW BEST ESCAPE',
    },
  },
  vegas: {
    id: 'vegas',
    number: 2,
    name: 'DEAD NEON',
    place: 'OUTSIDE VEGAS',
    blurb: 'The bus is wrecked. Doors are in eighteen minutes.',
    accentCss: '#ff3ad0',
    map: VEGAS_MAP,
    songs: [SONGS.buryMeInNeon, SONGS.deadMansHand],
    unlockMin: { chip: 0, scorpion: 0, tumble: 0.5, dice: 0.9, buzzard: 1.6, bandit: 2.8, lizard: 3.6 },
    fodder: 'chip',
    grunt: 'scorpion',
    bruiser: 'dice',
    finalBoss: PIT_BOSS,
    transmissions: VEGAS_TRANSMISSIONS,
    bossLines: VEGAS_BOSS_LINES,
    intro: VEGAS_INTRO_PANELS,
    text: {
      finaleName: 'THE PIT',
      finaleOpen: 'THE LAST CHANCE IS OPEN',
      reachFinale: 'UP ROUTE 666 TO THE CASINO',
      destroyBoss: 'BREAK THE PIT BOSS',
      reachPortal: 'GET TO THE GIG — TAKE THE PORTAL',
      breakCore: 'RIP OUT THE COIN BOX',
      coreLabel: 'COIN BOX',
      releaseLine: 'The claw’s got me! Keep them busy!',
      signalToast: 'NEW SIGNAL',
      surge: 'HABOOB',
      surgeSub: 'the desert stands up and walks',
      bossDown: 'THE HOUSE FOLDS',
      win: 'They walk out of thin air, onto the stage of the Golden Coffin, four seconds before the downbeat. Nobody asks about the bus.',
      loseTime: 'Showtime. The lights come up on an empty stage, and the House starts the bidding on five very loud lots.',
      loseHealth: 'The band folds. The House always keeps the recording.',
      winSmall: 'SHOWTIME',
      loseBig: ['THE HOUSE', 'WINS'],
      newBest: 'EARLIEST LOAD-IN YET',
    },
  },
};

export const STAGE_ORDER: StageId[] = ['island', 'vegas'];
export const DEFAULT_STAGE: StageId = 'island';

export function isStageId(v: unknown): v is StageId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(STAGES, v);
}

/** The song a stage plays for a saved track choice; anything it does not offer means the default. */
export function stageSong(stage: StageId, pick?: unknown): SongDef {
  const { songs } = STAGES[stage];
  return songs.find((s) => s.id === pick) ?? songs[0];
}

/** One valid track per stage from whatever was saved. */
export function sanitizeTracks(raw: unknown): Record<StageId, SongId> {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<StageId, unknown>>;
  return { island: stageSong('island', saved.island).id, vegas: stageSong('vegas', saved.vegas).id };
}
