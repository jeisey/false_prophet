import Phaser from 'phaser';
import { App, applyAudioSettings, applyPlatformSettings } from './app';
import { handleBack, handleLifecycle, resetHeldInputs } from './flow';
import { layout } from './game/Layout';
import { BootScene } from './game/scenes/BootScene';
import { BackdropScene } from './game/scenes/BackdropScene';
import { IntroScene } from './game/scenes/IntroScene';
import { GameScene } from './game/scenes/GameScene';
import { HudScene } from './game/scenes/HudScene';
import { platform } from './platform';
import { Overlay } from './ui/Overlay';
import { installDebugHooks } from './debug';

layout.measure();
layout.apply();
document.body.dataset.platform = platform.kind;

const s = layout.state;
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#000000',
  width: Math.round(s.W * s.rs),
  height: Math.round(s.H * s.rs),
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
  render: { antialias: true, powerPreference: 'high-performance', roundPixels: false },
  input: { activePointers: 4, keyboard: true, mouse: true, touch: true },
  fps: { target: 60, smoothStep: true },
  audio: { noAudio: true },
  disableContextMenu: true,
  banner: false,
  scene: [BootScene, BackdropScene, IntroScene, GameScene, HudScene],
});
App.game = game;
App.ui = new Overlay(document.getElementById('ui')!);
applyAudioSettings();
applyPlatformSettings();
App.store.onSettings(applyAudioSettings);
App.store.onSettings(applyPlatformSettings);
// native shell: mirror every save to durable storage (no-op in a browser)
App.store.onWrite = (key, json) => platform.mirrorStorage(key, json);

// ---- responsive frame
const onResize = () => layout.refresh();
window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
layout.on((st) => {
  game.scale.setGameSize(Math.round(st.W * st.rs), Math.round(st.H * st.rs));
  game.events.emit('layout', st);
});

// ---- host lifecycle: ONE de-duplicated stream for browser visibility and
// native pause/resume. Background freezes the run + audio; see handleLifecycle.
platform.onLifecycle(handleLifecycle);
if (platform.lifecycle === 'background') handleLifecycle('background');
// Android Back follows the same navigation as Esc.
platform.onBack(handleBack);
// Losing focus must never leave a direction or button held.
window.addEventListener('blur', resetHeldInputs);

// ---- block browser gestures that fight the game (pinch zoom, pull-to-refresh, double-tap zoom)
const SCROLLABLE = '.lineup, .panel, .howto, .scrolls, input[type=range]';
const CONTROL = 'button, input, select, textarea, a, label, [role=button]';
const within = (t: EventTarget | null, selector: string) => t instanceof Element && !!t.closest(selector);
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1 || !within(e.target, SCROLLABLE)) e.preventDefault();
  },
  { passive: false },
);
let lastTouchEnd = 0;
document.addEventListener(
  'touchend',
  (e) => {
    // Double-tap-zoom guard: swallow the second of two quick taps on inert
    // surfaces only. Real controls (including the children of a button) always
    // get their click, so fast menu taps are never eaten; the SIGNATURE
    // challenges use pointer events and are unaffected either way.
    const now = Date.now();
    if (now - lastTouchEnd < 300 && !within(e.target, CONTROL)) e.preventDefault();
    lastTouchEnd = now;
  },
  { passive: false },
);
document.addEventListener('contextmenu', (e) => e.preventDefault());

if (App.debug) installDebugHooks();
