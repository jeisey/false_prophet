/**
 * Haptic engine: enabled flag + gate + a backend. `fire` is strictly
 * fire-and-forget — it never throws, never returns a promise and never waits
 * for the backend, so it cannot block rendering or input.
 */
import { HAPTIC_SPECS, HapticGate, patternMs, type HapticSpec, type NativeHaptic } from './hapticGate';
import type { HapticCue } from './types';

export interface HapticBackend {
  /** Nominal length of the effect this backend will play for `spec` (ms). */
  duration(spec: HapticSpec): number;
  /** Start the effect. May throw or return a rejecting promise; both are swallowed. */
  play(spec: HapticSpec, cue: HapticCue): void | Promise<unknown>;
  /** Stop anything still playing (best effort). */
  cancel?(): void;
}

export interface HapticEngine {
  fire(cue: HapticCue): void;
  setEnabled(on: boolean): void;
  readonly enabled: boolean;
}

export function createHapticEngine(backend: HapticBackend, gate: HapticGate): HapticEngine {
  let enabled = true;
  return {
    get enabled() {
      return enabled;
    },
    setEnabled(on: boolean): void {
      const next = !!on;
      if (enabled && !next) {
        gate.reset();
        try {
          backend.cancel?.();
        } catch {
          /* unsupported */
        }
      }
      enabled = next;
    },
    fire(cue: HapticCue): void {
      if (!enabled) return;
      try {
        const spec = HAPTIC_SPECS[cue];
        if (!spec) return;
        if (!gate.admit(spec.priority, backend.duration(spec))) return;
        const pending = backend.play(spec, cue);
        if (pending && typeof (pending as Promise<unknown>).then === 'function') {
          (pending as Promise<unknown>).then(undefined, () => undefined);
        }
      } catch {
        /* haptics are decoration: never let them surface an error */
      }
    },
  };
}

/** Browser backend: short `navigator.vibrate` patterns; silent where unsupported. */
export function webHapticBackend(getNavigator: () => { vibrate?: (pattern: number | number[]) => boolean } | undefined): HapticBackend {
  return {
    duration: (spec) => patternMs(spec.web),
    play(spec) {
      const nav = getNavigator();
      if (nav && typeof nav.vibrate === 'function') nav.vibrate([...spec.web]);
    },
    cancel() {
      const nav = getNavigator();
      if (nav && typeof nav.vibrate === 'function') nav.vibrate(0);
    },
  };
}

/** The slice of @capacitor/haptics the native backend needs. */
export interface NativeHapticsPlugin {
  impact(options: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }): Promise<void>;
  notification(options: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }): Promise<void>;
}

/**
 * Native backend. `getPlugin` returns the loaded plugin or null while it is
 * still loading — cues that arrive before then are dropped, not queued.
 */
export function nativeHapticBackend(getPlugin: () => NativeHapticsPlugin | null): HapticBackend {
  return {
    duration: (spec) => spec.nativeMs,
    play(spec) {
      const plugin = getPlugin();
      if (!plugin) return;
      return runNative(plugin, spec.native);
    },
  };
}

function runNative(plugin: NativeHapticsPlugin, effect: NativeHaptic): Promise<void> {
  return effect.kind === 'impact' ? plugin.impact({ style: effect.style }) : plugin.notification({ type: effect.type });
}
