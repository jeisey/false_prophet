/**
 * ChallengeSession — the small explicit state machine behind a SIGNATURE
 * overlay. Pure: it owns no timers and no DOM, it is ticked by the overlay.
 *
 *   intro ──(introSeconds)──▶ input ──(success | fail | timeout | skip)──▶ resolve ──▶ done
 *
 * Time comes from an injectable monotonic UI clock that is independent of the
 * run clock, slow-motion and the audio clock. Only FOREGROUND, UNPAUSED time
 * is counted: pause() freezes every phase exactly where it is, and the time
 * spent paused or backgrounded is excluded from the budget. The whole
 * uninterrupted sequence is intro + input + resolve <= 7 s by construction.
 *
 * `onDone` fires exactly once, when the resolve phase (result feedback +
 * fade-out) has finished. A disposed session never calls back, so a challenge
 * abandoned by quitting cannot award anything in another screen or run.
 */
import { SIGNATURE } from '../config/gameConfig';
import type { SignatureOutcome } from '../state/RunState';

export interface UiClock {
  /** Monotonic seconds. */
  now(): number;
}

export const systemUiClock: UiClock = {
  now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000,
};

export type SessionPhase = 'intro' | 'input' | 'resolve' | 'done';

export interface SessionTiming {
  introSeconds: number;
  inputSeconds: number;
  resolveSeconds: number;
  skipResolveSeconds: number;
  /** Largest step accepted in one tick. */
  maxStep: number;
}

export function sessionTiming(inputSeconds: number): SessionTiming {
  return {
    introSeconds: SIGNATURE.introSeconds,
    inputSeconds: Math.min(inputSeconds, SIGNATURE.maxInputSeconds),
    resolveSeconds: SIGNATURE.resolveSeconds,
    skipResolveSeconds: SIGNATURE.skipResolveSeconds,
    maxStep: SIGNATURE.maxClockStep,
  };
}

/** Longest possible uninterrupted duration for a timing set. */
export function maxDuration(t: SessionTiming): number {
  return t.introSeconds + t.inputSeconds + Math.max(t.resolveSeconds, t.skipResolveSeconds);
}

export class ChallengeSession {
  phase: SessionPhase = 'intro';
  outcome: SignatureOutcome | null = null;
  /** Foreground, unpaused seconds since the overlay opened. */
  activeTime = 0;
  /** Seconds into the input window (0 before it opens). */
  inputTime = 0;
  /** Seconds into the resolve phase. */
  resolveTime = 0;
  private resolveLength = 0;
  private pausedFlag = false;
  private disposed = false;
  private last: number;
  private reported = false;

  constructor(
    private clock: UiClock,
    readonly timing: SessionTiming,
    private onDone: (outcome: SignatureOutcome) => void,
  ) {
    this.last = clock.now();
  }

  get paused(): boolean {
    return this.pausedFlag;
  }

  get acceptingInput(): boolean {
    return this.phase === 'input' && !this.pausedFlag && !this.disposed;
  }

  /** 1 → 0 across the input window (full during the intro). */
  get inputFractionLeft(): number {
    if (this.phase === 'intro') return 1;
    if (this.phase !== 'input') return 0;
    return Math.max(0, 1 - this.inputTime / this.timing.inputSeconds);
  }

  get inputSecondsLeft(): number {
    return this.inputFractionLeft * this.timing.inputSeconds;
  }

  /** 0 → 1 across the resolve phase (drives the fade-out). */
  get resolveFraction(): number {
    if (this.phase === 'done') return 1;
    if (this.phase !== 'resolve') return 0;
    return Math.min(1, this.resolveTime / Math.max(1e-6, this.resolveLength));
  }

  /** Advance by the UI clock. Returns the foreground seconds consumed this tick. */
  tick(): number {
    const now = this.clock.now();
    let dt = now - this.last;
    this.last = now;
    if (this.disposed || this.pausedFlag || this.phase === 'done') return 0;
    if (!(dt > 0)) return 0;
    dt = Math.min(dt, this.timing.maxStep);
    let left = dt;
    while (left > 1e-9 && this.phase !== 'done') {
      if (this.phase === 'intro') {
        const use = Math.min(left, this.timing.introSeconds - this.activeTime);
        this.activeTime += use;
        left -= use;
        if (this.activeTime >= this.timing.introSeconds - 1e-9) this.phase = 'input';
      } else if (this.phase === 'input') {
        const use = Math.min(left, this.timing.inputSeconds - this.inputTime);
        this.activeTime += use;
        this.inputTime += use;
        left -= use;
        if (this.inputTime >= this.timing.inputSeconds - 1e-9) this.finish('timeout');
      } else {
        const use = Math.min(left, this.resolveLength - this.resolveTime);
        this.activeTime += use;
        this.resolveTime += use;
        left -= use;
        if (this.resolveTime >= this.resolveLength - 1e-9) {
          this.phase = 'done';
          this.report();
        }
      }
    }
    return dt - left;
  }

  /** End the input window with an outcome. Only the first call counts. */
  finish(outcome: SignatureOutcome): boolean {
    if (this.disposed || this.outcome !== null) return false;
    if (this.phase !== 'input' && !(outcome === 'skip' && this.phase === 'intro')) return false;
    this.outcome = outcome;
    this.phase = 'resolve';
    this.resolveTime = 0;
    this.resolveLength = outcome === 'skip' ? this.timing.skipResolveSeconds : this.timing.resolveSeconds;
    return true;
  }

  /** Skip / give up: fails the challenge immediately, no confirmation. */
  skip(): boolean {
    return this.finish('skip');
  }

  /** Freeze every phase where it is (pause, Back, app backgrounded). */
  pause(): void {
    if (this.disposed) return;
    this.pausedFlag = true;
  }

  /** Continue; the time spent paused is not counted. */
  resume(): void {
    if (this.disposed) return;
    this.pausedFlag = false;
    this.last = this.clock.now();
  }

  /** Abandon the session: it will never call back. */
  dispose(): void {
    this.disposed = true;
  }

  private report(): void {
    if (this.reported || this.disposed || this.outcome === null) return;
    this.reported = true;
    this.onDone(this.outcome);
  }
}
