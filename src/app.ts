/**
 * Shared application context: persistence, audio, the Phaser game, overlay UI
 * and the current run. Scenes and menus reach shared services through here.
 */
import type Phaser from 'phaser';
import { AudioEngine } from './audio/AudioEngine';
import type { MemberId } from './data/band';
import { resolveAppearance, type Appearance } from './data/skins';
import type { SongDef } from './config/audioConfig';
import { STAGES, stageSong, type StageDef, type StageId } from './data/stages';
import { platform } from './platform';
import type { HapticCue } from './platform/types';
import type { RunState } from './state/RunState';
import { Store } from './state/Settings';
import type { Overlay } from './ui/Overlay';

const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

export const App = {
  store: new Store(),
  audio: new AudioEngine(),
  game: null as unknown as Phaser.Game,
  ui: null as unknown as Overlay,
  run: null as RunState | null,
  selected: 'lead' as MemberId,
  /** Stage picked in the menu; a run keeps its own (`run.stage`). */
  selectedStage: 'island' as StageId,
  /** ?debug enables the test hooks on window.__FP__. */
  debug: params.has('debug'),
  /** ?speed=N multiplies game time (testing only). */
  speed: Math.max(0.25, Math.min(20, Number(params.get('speed') ?? 1) || 1)),
  /** ?autopilot lets a simple bot play (testing only). */
  autopilot: params.has('autopilot'),
  /** Debug only: cues sent to the haptics service (most recent last). */
  hapticLog: [] as HapticCue[],

  /**
   * Semantic haptic feedback. The platform service owns the setting, rate
   * limiting and native/web differences; this never throws or blocks.
   */
  haptic(cue: HapticCue): void {
    if (this.debug) {
      this.hapticLog.push(cue);
      if (this.hapticLog.length > 200) this.hapticLog.shift();
    }
    platform.haptic(cue);
  },

  /** The stage being played, or the one picked in the menu. */
  get stage(): StageDef {
    return this.run?.stage ?? STAGES[this.selectedStage];
  },

  /** The track the player chose for a stage. The single route from a stage to its music. */
  songFor(stage: StageId): SongDef {
    return stageSong(stage, this.store.settings.tracks[stage]);
  },

  /**
   * How a band member looks right now: the run's snapshotted loadout during a
   * run, otherwise the saved skin selection. The single route from a member
   * id to sprite keys and cosmetic effect colors.
   */
  look(member: MemberId): Appearance {
    const loadout = this.run?.loadout ?? this.store.settings.skins;
    return resolveAppearance(member, loadout[member]);
  },
};

App.selectedStage = App.store.progress.lastStage;

export function applyAudioSettings(): void {
  const s = App.store.settings;
  App.audio.setMusicVolume(s.musicVolume);
  App.audio.setSfxVolume(s.sfxVolume);
  App.audio.setMuted(s.muted);
}

export function applyPlatformSettings(): void {
  platform.setHapticsEnabled(App.store.settings.haptics);
}
