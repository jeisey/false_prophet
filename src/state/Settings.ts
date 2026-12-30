/**
 * Lightweight persistence (localStorage): preferences + progression only.
 * Interrupted runs are intentionally NOT saved — a run is one focused session.
 */
import { AUDIO_MIX, type SongId } from '../config/audioConfig';
import { JOYSTICK } from '../config/gameConfig';
import type { MemberId } from '../data/band';
import { DEFAULT_LOADOUT, isValidSkin, sanitizeLoadout, type Loadout, type SkinId } from '../data/skins';
import { DEFAULT_STAGE, isStageId, sanitizeTracks, stageSong, type StageId } from '../data/stages';

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  reducedShake: boolean;
  reducedFlash: boolean;
  haptics: boolean;
  damageNumbers: boolean;
  /** Play the crash intro before every run (otherwise only until it has been seen). */
  introAlways: boolean;
  /** Joystick sensitivity: higher = less thumb travel for full speed. */
  stickSensitivity: number;
  /** Selected cosmetic skin per band member (validated against the skin registry). */
  skins: Loadout;
  /** Selected track per stage (validated against the stage's song list). */
  tracks: Record<StageId, SongId>;
}

/** Records of one stage after the first. */
export interface StageProgress {
  /** Most time remaining on a victorious run (seconds), or null. */
  best: number | null;
  wins: number;
  introWatched: boolean;
}

/**
 * The top-level fields predate level 2 and keep meaning "level 1" (or the
 * whole game, for run counts), so saves from older versions stay valid in both
 * directions. Later stages live under `stages`.
 */
export interface Progress {
  /** Most time remaining on a victorious run (seconds), or null. */
  bestTimeRemaining: number | null;
  victoriesByMember: Record<MemberId, number>;
  runsStarted: number;
  introWatched: boolean;
  lastStarter: MemberId | null;
  lastStage: StageId;
  stages: Partial<Record<StageId, StageProgress>>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SETTINGS_KEY = 'fp-breakdown.settings.v1';
export const PROGRESS_KEY = 'fp-breakdown.progress.v1';
/** Every localStorage key this game owns (mirrored to native storage in the app). */
export const STORAGE_KEYS: readonly string[] = [SETTINGS_KEY, PROGRESS_KEY];

export const DEFAULT_SETTINGS: Settings = {
  musicVolume: AUDIO_MIX.defaultMusicVolume,
  sfxVolume: AUDIO_MIX.defaultSfxVolume,
  muted: false,
  reducedShake: false,
  reducedFlash: false,
  haptics: true,
  damageNumbers: true,
  introAlways: false,
  stickSensitivity: JOYSTICK.sensitivityDefault,
  skins: { ...DEFAULT_LOADOUT },
  tracks: sanitizeTracks(null),
};

export const DEFAULT_PROGRESS: Progress = {
  bestTimeRemaining: null,
  victoriesByMember: { lead: 0, rhythm: 0, bass: 0, drums: 0, vocals: 0 },
  runsStarted: 0,
  introWatched: false,
  lastStarter: null,
  lastStage: DEFAULT_STAGE,
  stages: {},
};

function safeStorage(): StorageLike | null {
  try {
    const s = (globalThis as any).localStorage as StorageLike | undefined;
    if (!s) return null;
    const probe = '__fp_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export class Store {
  settings: Settings;
  progress: Progress;
  private listeners = new Set<(s: Settings) => void>();
  /** Optional write-through hook (the native shell mirrors saves to durable storage). */
  onWrite: ((key: string, json: string) => void) | null = null;

  constructor(private storage: StorageLike | null = safeStorage()) {
    // Old saves simply lack the newer fields and pick up the defaults; saved
    // values are validated in sanitize() (unknown skin ids fall back to Original,
    // unknown tracks to the stage's default).
    this.settings = { ...DEFAULT_SETTINGS, ...this.read<Partial<Settings>>(SETTINGS_KEY) };
    const p = this.read<Partial<Progress>>(PROGRESS_KEY);
    this.progress = {
      ...DEFAULT_PROGRESS,
      ...p,
      victoriesByMember: { ...DEFAULT_PROGRESS.victoriesByMember, ...(p?.victoriesByMember ?? {}) },
      lastStage: isStageId(p?.lastStage) ? p.lastStage : DEFAULT_STAGE,
      stages: sanitizeStages(p?.stages),
    };
    this.sanitize();
  }

  private read<T>(key: string): T | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: unknown): void {
    if (!this.storage) return;
    let json: string;
    try {
      json = JSON.stringify(value);
      this.storage.setItem(key, json);
    } catch {
      /* quota / private mode: ignore */
      return;
    }
    try {
      this.onWrite?.(key, json);
    } catch {
      /* mirror is best-effort */
    }
  }

  private sanitize(): void {
    const s = this.settings;
    s.musicVolume = clamp01(Number(s.musicVolume));
    s.sfxVolume = clamp01(Number(s.sfxVolume));
    s.muted = !!s.muted;
    s.reducedShake = !!s.reducedShake;
    s.reducedFlash = !!s.reducedFlash;
    s.haptics = s.haptics !== false;
    s.damageNumbers = s.damageNumbers !== false;
    s.introAlways = !!s.introAlways;
    const sens = Number(s.stickSensitivity);
    s.stickSensitivity = Number.isFinite(sens)
      ? Math.max(JOYSTICK.sensitivityMin, Math.min(JOYSTICK.sensitivityMax, sens))
      : JOYSTICK.sensitivityDefault;
    s.skins = sanitizeLoadout(s.skins);
    s.tracks = sanitizeTracks(s.tracks);
  }

  /** Choose a stage's track (ignored if that stage does not offer it). */
  setTrack(stage: StageId, song: SongId): boolean {
    if (stageSong(stage, song).id !== song) return false;
    this.updateSettings({ tracks: { ...this.settings.tracks, [stage]: song } });
    return true;
  }

  /** Choose a member's cosmetic skin (ignored if the id is not one of that member's skins). */
  setSkin(member: MemberId, skin: SkinId): boolean {
    if (!isValidSkin(member, skin)) return false;
    this.updateSettings({ skins: { ...this.settings.skins, [member]: skin } });
    return true;
  }

  updateSettings(patch: Partial<Settings>): void {
    Object.assign(this.settings, patch);
    this.sanitize();
    this.write(SETTINGS_KEY, this.settings);
    for (const l of this.listeners) l(this.settings);
  }

  onSettings(fn: (s: Settings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  saveProgress(): void {
    this.write(PROGRESS_KEY, this.progress);
  }

  /** Best time, wins and intro flag of a stage. */
  stageProgress(stage: StageId): StageProgress {
    const p = this.progress;
    if (stage === DEFAULT_STAGE) {
      const later = Object.values(p.stages).reduce((a, s) => a + (s?.wins ?? 0), 0);
      const all = Object.values(p.victoriesByMember).reduce((a, b) => a + b, 0);
      return { best: p.bestTimeRemaining, wins: Math.max(0, all - later), introWatched: p.introWatched };
    }
    return p.stages[stage] ?? { best: null, wins: 0, introWatched: false };
  }

  setLastStage(stage: StageId): void {
    if (this.progress.lastStage === stage) return;
    this.progress.lastStage = stage;
    this.saveProgress();
  }

  markIntroWatched(stage: StageId = DEFAULT_STAGE): void {
    if (stage === DEFAULT_STAGE) this.progress.introWatched = true;
    else this.progress.stages[stage] = { ...this.stageProgress(stage), introWatched: true };
    this.saveProgress();
  }

  recordRunStart(starter: MemberId, stage: StageId = DEFAULT_STAGE): void {
    this.progress.runsStarted++;
    this.progress.lastStarter = starter;
    this.progress.lastStage = stage;
    this.saveProgress();
  }

  /** Returns true if this is a new best for the stage. */
  recordVictory(starter: MemberId, timeRemaining: number, stage: StageId = DEFAULT_STAGE): boolean {
    this.progress.victoriesByMember[starter] = (this.progress.victoriesByMember[starter] ?? 0) + 1;
    if (stage !== DEFAULT_STAGE) {
      const s = this.stageProgress(stage);
      const best = s.best === null || timeRemaining > s.best;
      this.progress.stages[stage] = { ...s, wins: s.wins + 1, best: best ? timeRemaining : s.best };
      this.saveProgress();
      return best;
    }
    const best = this.progress.bestTimeRemaining;
    const isBest = best === null || timeRemaining > best;
    if (isBest) this.progress.bestTimeRemaining = timeRemaining;
    this.saveProgress();
    return isBest;
  }
}

function sanitizeStages(raw: unknown): Partial<Record<StageId, StageProgress>> {
  const out: Partial<Record<StageId, StageProgress>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw as Record<string, Partial<StageProgress> | null>)) {
    if (!isStageId(id) || id === DEFAULT_STAGE || !v) continue;
    out[id] = {
      best: typeof v.best === 'number' && Number.isFinite(v.best) ? v.best : null,
      wins: Math.max(0, Math.floor(Number(v.wins)) || 0),
      introWatched: !!v.introWatched,
    };
  }
  return out;
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8;
}
