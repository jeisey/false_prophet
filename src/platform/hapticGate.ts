/**
 * Pure haptic policy: what each semantic cue plays, and a rate-limit gate that
 * DROPS (never queues) cues arriving while the previous effect is still
 * playing or within the minimum interval. A strictly higher-priority cue may
 * pre-empt (the motor is simply re-triggered, which replaces the old effect).
 */
import type { HapticCue } from './types';

/** 0 = tick, 1 = result, 2 = major result (may also pre-empt a plain result). */
export type HapticPriority = 0 | 1 | 2;

export type NativeHaptic =
  | { kind: 'impact'; style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }
  | { kind: 'notification'; type: 'SUCCESS' | 'WARNING' | 'ERROR' };

export interface HapticSpec {
  priority: HapticPriority;
  /** Capacitor Haptics effect used inside the native shell. */
  native: NativeHaptic;
  /** `navigator.vibrate` pattern (ms on/off/on…) used in browsers. */
  web: readonly number[];
  /** Nominal length of the native effect (ms), used for the no-overlap gate. */
  nativeMs: number;
}

const impact = (style: 'LIGHT' | 'MEDIUM' | 'HEAVY'): NativeHaptic => ({ kind: 'impact', style });
const notify = (type: 'SUCCESS' | 'WARNING' | 'ERROR'): NativeHaptic => ({ kind: 'notification', type });

/** Native lengths follow @capacitor/haptics 8 (Android timings). */
export const HAPTIC_SPECS: Readonly<Record<HapticCue, HapticSpec>> = {
  tap: { priority: 0, native: impact('LIGHT'), web: [8], nativeMs: 50 },
  accept: { priority: 0, native: impact('LIGHT'), web: [12], nativeMs: 50 },
  reject: { priority: 0, native: impact('MEDIUM'), web: [10, 35, 10], nativeMs: 45 },
  hurt: { priority: 0, native: impact('MEDIUM'), web: [30], nativeMs: 45 },
  heavy: { priority: 0, native: impact('HEAVY'), web: [45], nativeMs: 60 },
  success: { priority: 1, native: notify('SUCCESS'), web: [20, 50, 30], nativeMs: 125 },
  failure: { priority: 1, native: notify('ERROR'), web: [30, 45, 50], nativeMs: 125 },
  rescue: { priority: 1, native: notify('SUCCESS'), web: [15, 40, 15, 40, 40], nativeMs: 125 },
  breakdown: { priority: 2, native: impact('HEAVY'), web: [60, 30, 90], nativeMs: 60 },
  victory: { priority: 2, native: notify('SUCCESS'), web: [30, 60, 30, 60, 120], nativeMs: 125 },
  defeat: { priority: 2, native: notify('WARNING'), web: [120, 60, 200], nativeMs: 210 },
};

export const RESULT_CUES: readonly HapticCue[] = ['success', 'failure', 'rescue', 'breakdown', 'victory', 'defeat'];

export function patternMs(pattern: readonly number[]): number {
  let total = 0;
  for (const v of pattern) total += Math.max(0, v);
  return total;
}

export const HAPTIC_MIN_INTERVAL_MS = 50;

export class HapticGate {
  private busyUntil = Number.NEGATIVE_INFINITY;
  private lastAt = Number.NEGATIVE_INFINITY;
  private lastPriority: HapticPriority = 0;

  constructor(
    private readonly now: () => number,
    readonly minIntervalMs: number = HAPTIC_MIN_INTERVAL_MS,
  ) {}

  /**
   * Returns true when an effect of the given priority and length may start
   * right now (and records it); false when it must be dropped.
   */
  admit(priority: HapticPriority, durationMs: number): boolean {
    const t = this.now();
    // A clock that jumped backwards must not silence haptics forever.
    if (t < this.lastAt) this.reset();
    if (t < this.busyUntil && priority <= this.lastPriority) return false;
    this.lastAt = t;
    this.lastPriority = priority;
    this.busyUntil = t + Math.max(this.minIntervalMs, Number.isFinite(durationMs) ? durationMs : 0);
    return true;
  }

  reset(): void {
    this.busyUntil = Number.NEGATIVE_INFINITY;
    this.lastAt = Number.NEGATIVE_INFINITY;
    this.lastPriority = 0;
  }
}
