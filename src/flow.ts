/**
 * Top-level flow between menus, intro and gameplay, plus the app-level
 * reactions to host events (foreground/background, Back, lost focus).
 */
import { App } from './app';
import type { MemberId } from './data/band';
import { STAGES, type StageId } from './data/stages';
import type { LifecycleState } from './platform/types';
import { RunState } from './state/RunState';
import type { GameScene } from './game/scenes/GameScene';

const RUN_SCENES = ['intro', 'game', 'hud'];

function stopRunScenes(): void {
  const sm = App.game.scene;
  for (const k of RUN_SCENES) {
    if (sm.isActive(k) || sm.isPaused(k) || sm.isSleeping(k)) sm.stop(k);
  }
}

function activeGame(): GameScene | null {
  const sm = App.game?.scene;
  if (!sm || !sm.isActive('game')) return null;
  return sm.getScene('game') as GameScene;
}

export function goToMenu(): void {
  stopRunScenes();
  App.run = null;
  App.ui.hideAudioChip();
  App.audio.stopTransport();
  App.audio.setMusicDuck(1);
  App.audio.setMuffled(false);
  App.audio.resume();
  const sm = App.game.scene;
  if (!sm.isActive('backdrop')) sm.start('backdrop');
  // wait a tick so the backdrop scene exists before menus configure it
  setTimeout(() => App.ui.showTitle(), 0);
}

/**
 * Begin a run. Call from inside a user gesture: the AudioContext is created /
 * resumed here so mobile browsers allow sound.
 */
export function startRun(member: MemberId, skipIntro: boolean, stage: StageId = App.stage.id): void {
  App.audio.initialize();
  App.selectedStage = stage;
  App.audio.setSong(STAGES[stage].song);
  void App.audio.load().catch(() => undefined);
  App.audio.stopTransport();
  App.selected = member;
  // The five-member cosmetic loadout is snapshotted here: changing a skin in
  // a menu can never alter a run in progress, and PLAY AGAIN picks up the
  // current selection.
  App.run = new RunState(member, App.store.settings.skins, stage);
  App.store.recordRunStart(member, stage);
  App.ui.clear();
  stopRunScenes();
  const sm = App.game.scene;
  if (sm.isActive('backdrop')) sm.stop('backdrop');
  if (skipIntro) sm.start('game');
  else sm.start('intro');
}

/** Intro finished (or skipped): the clock starts once the world is ready. */
export function beginGameplay(): void {
  const sm = App.game.scene;
  if (sm.isActive('intro')) sm.stop('intro');
  App.ui.clear();
  sm.start('game');
}

// ------------------------------------------------------------------ host events

/**
 * The app went to the background / came back (already de-duplicated across
 * browser visibility and native lifecycle events by the platform service).
 *
 * Background: the run and any open challenge freeze, held inputs are dropped
 * and audio is suspended. Foreground: menus and passive modals get their
 * audio back, but a paused run or an open SIGNATURE challenge stays frozen
 * behind an explicit RESUME — nothing resumes combat by itself.
 */
export function handleLifecycle(state: LifecycleState): void {
  if (!App.game) return;
  if (state === 'background') {
    App.game.events.emit('page-hidden');
    App.audio.pause();
    return;
  }
  App.game.events.emit('page-visible');
  const run = App.run;
  const held = !!run && !run.isOver && (run.pausedBy('menu') || run.signatureActive);
  if (!held) App.audio.resume();
}

/** Window lost focus / pointer capture: nothing may stay "held". */
export function resetHeldInputs(): void {
  App.game?.events.emit('input-reset');
}

/**
 * Android Back (and the debug hook). Mirrors Esc: menus go back one level, an
 * open challenge pauses instead of being abandoned, gameplay opens the pause
 * menu. Returns false only at the title screen, where the shell minimizes.
 */
export function handleBack(): boolean {
  if (!App.ui) return false;
  if (App.ui.back()) return true;
  const gs = activeGame();
  if (gs && gs.started && !gs.run.isOver) {
    gs.togglePause();
    return true;
  }
  return false;
}
