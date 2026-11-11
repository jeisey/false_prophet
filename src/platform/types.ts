/**
 * Platform service contract: the ONE place gameplay/UI code talks to the host
 * (browser or Capacitor native shell). Combat/UI code calls semantic methods
 * here and never checks "am I native?" itself.
 */

/**
 * Semantic haptic cues. The service maps each to the best native effect
 * (Capacitor Haptics impact / notification) or a short `navigator.vibrate`
 * pattern on the web, and silently does nothing where unsupported.
 */
export type HapticCue =
  /** Light UI tick: toggles, card picks. */
  | 'tap'
  /** A mini-game input was accepted. Light + short. */
  | 'accept'
  /** A mini-game input was rejected. Distinct from accept. */
  | 'reject'
  /** Player took a meaningful hit. */
  | 'hurt'
  /** A heavy player action landed (SOLO, big detonation). */
  | 'heavy'
  /** Positive result (signature success, level-up pick). */
  | 'success'
  /** Negative result (signature failed / timed out). */
  | 'failure'
  /** Bandmate rescued. */
  | 'rescue'
  /** Full-band BREAKDOWN / full band assembled. */
  | 'breakdown'
  /** Run won. */
  | 'victory'
  /** Run lost. */
  | 'defeat';

export type LifecycleState = 'foreground' | 'background';

export interface PlatformService {
  /** 'web' in a browser; 'android' / 'ios' inside the Capacitor shell. */
  readonly kind: 'web' | 'android' | 'ios';
  readonly isNative: boolean;
  /** Current foreground/background state. */
  readonly lifecycle: LifecycleState;

  /**
   * One-time async startup: wires native listeners, restores mirrored storage
   * (see `hydrateStorage`). Safe to call on the web. Never rejects.
   */
  init(): Promise<void>;

  /**
   * Fire-and-forget haptic. Must never throw, never await anything on the
   * caller's stack, never queue: cues arriving faster than the rate limit are
   * dropped (result cues — success/failure/rescue/breakdown/victory/defeat —
   * take priority over a tick that just played). No-op while disabled.
   */
  haptic(cue: HapticCue): void;
  setHapticsEnabled(on: boolean): void;

  /**
   * Foreground/background transitions, DEDUPLICATED across the browser
   * `visibilitychange` event and the native app-state / pause / resume events:
   * listeners only ever see alternating background → foreground → background…
   * Returns an unsubscribe function.
   */
  onLifecycle(fn: (state: LifecycleState) => void): () => void;

  /**
   * Hardware/gesture Back (Android). Handlers are consulted newest-first; the
   * first to return true consumes the press. If none does, the app is
   * minimized (never killed mid-run by accident). No-op on the web.
   * Returns an unsubscribe function.
   */
  onBack(fn: () => boolean): () => void;

  /**
   * Native-only durable mirror of the given localStorage keys (WebView
   * localStorage can be evicted by the OS). `hydrateStorage` copies mirrored
   * values into localStorage for keys that are missing there; `mirrorStorage`
   * writes through. Both are no-ops on the web and never throw.
   */
  hydrateStorage(keys: readonly string[]): Promise<void>;
  mirrorStorage(key: string, json: string): void;
}
