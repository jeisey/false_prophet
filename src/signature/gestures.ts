/**
 * Gesture recognizers for the five SIGNATURE challenges — pure logic.
 *
 * No DOM, no Phaser, no clocks of their own: the overlay feeds pointer
 * positions (CSS px, pad-local) and UI-clock times in, and gets a small
 * result back. That keeps every acceptance / rejection rule unit-testable.
 *
 * Shared rules:
 *  - only a FRESH press counts (the overlay never forwards pointers that were
 *    already down when it opened, and recognizers ignore unknown pointer ids);
 *  - a wrong / duplicate / cancelled input is rejected with a reason and never
 *    extends the deadline — the player may simply try again in the time left;
 *  - nothing here auto-repeats: one physical action yields at most one step.
 */
import type { HoldDef, PulseDef, SequenceDef, StrumDef } from '../data/signatures';

export type RejectReason =
  /** Trace must begin on the first node. */
  | 'start'
  /** Hit a later node before the next one. */
  | 'order'
  /** Lifted / lost the pointer before finishing. */
  | 'cancelled'
  /** Strum went sideways or downward. */
  | 'direction'
  /** Strum too short to count. */
  | 'short'
  /** Released a hold before the window. */
  | 'early'
  /** Held past the window. */
  | 'late'
  /** Tapped a pad that was already counted. */
  | 'duplicate'
  /** Tapped off the beat. */
  | 'timing'
  /** A pulse went by untapped. */
  | 'missed';

export interface GestureResult {
  /** 1-based step that was just accepted. */
  accepted?: number;
  rejected?: RejectReason;
  /** A hold started charging. */
  charging?: boolean;
  /** A hold entered its release window. */
  ready?: boolean;
  /** The whole gesture is complete (challenge won). */
  complete?: boolean;
  /** The challenge can no longer be won in the time left. */
  failed?: boolean;
}

export interface Point {
  x: number;
  y: number;
}

/** Shortest distance from point p to segment a-b. */
export function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

// ------------------------------------------------------------------ VEX: trace

/**
 * One continuous drag through the nodes in order. The press must land on node
 * 1; lifting early or touching a later node out of order resets the trace
 * (start again from node 1). Fast swipes are handled by testing the segment
 * between samples, not just the sample points.
 */
export class TraceRecognizer {
  /** Nodes reached so far (0..nodes.length). */
  progress = 0;
  private pointer: number | null = null;
  private last: Point = { x: 0, y: 0 };
  done = false;

  constructor(
    private nodes: readonly Point[],
    private hitRadius: number,
  ) {}

  get total(): number {
    return this.nodes.length;
  }

  get tracing(): boolean {
    return this.pointer !== null;
  }

  /** Where the drag currently is (for drawing the live line). */
  get cursor(): Point {
    return this.last;
  }

  setGeometry(nodes: readonly Point[], hitRadius: number): void {
    this.nodes = nodes;
    this.hitRadius = hitRadius;
  }

  down(id: number, x: number, y: number): GestureResult | null {
    if (this.done || this.pointer !== null) return null;
    const first = this.nodes[0];
    if (Math.hypot(x - first.x, y - first.y) > this.hitRadius) return { rejected: 'start' };
    this.pointer = id;
    this.last = { x, y };
    this.progress = 1;
    return { accepted: 1 };
  }

  move(id: number, x: number, y: number): GestureResult | null {
    if (this.done || id !== this.pointer) return null;
    const cur = { x, y };
    const prev = this.last;
    this.last = cur;
    const next = this.nodes[this.progress];
    if (next && segmentDistance(next, prev, cur) <= this.hitRadius) {
      this.progress++;
      if (this.progress >= this.nodes.length) {
        this.done = true;
        this.pointer = null;
        return { accepted: this.progress, complete: true };
      }
      return { accepted: this.progress };
    }
    // out of order: clearly inside a node further along than the next one
    for (let i = this.progress + 1; i < this.nodes.length; i++) {
      if (segmentDistance(this.nodes[i], prev, cur) <= this.hitRadius * 0.7) {
        this.reset();
        return { rejected: 'order' };
      }
    }
    return null;
  }

  up(id: number): GestureResult | null {
    if (this.done || id !== this.pointer) return null;
    this.reset();
    return { rejected: 'cancelled' };
  }

  /** Keyboard alternative: digits 1..n in order. */
  key(digit: number): GestureResult | null {
    if (this.done || this.pointer !== null) return null;
    if (digit === this.progress + 1) {
      this.progress++;
      if (this.progress >= this.nodes.length) {
        this.done = true;
        return { accepted: this.progress, complete: true };
      }
      return { accepted: this.progress };
    }
    if (digit >= 1 && digit <= this.nodes.length) {
      const had = this.progress > 0;
      this.progress = 0;
      return { rejected: had ? 'order' : 'start' };
    }
    return null;
  }

  /** Drop any drag in progress (overlay paused / lost capture). */
  reset(): void {
    this.pointer = null;
    this.progress = 0;
  }
}

// ------------------------------------------------------------------ ASH: strum

interface Press {
  x0: number;
  y0: number;
  /** This press has already produced its one result. */
  spent: boolean;
}

/**
 * Separate upward strums. Each press can count at most once, so one long
 * stroke is one strum no matter how far it travels; sideways and downward
 * drags are rejected; a tap is too short.
 */
export class StrumRecognizer {
  count = 0;
  done = false;
  private presses = new Map<number, Press>();

  constructor(private def: Pick<StrumDef, 'needed' | 'minTravel' | 'maxSideRatio' | 'backTolerance'>) {}

  get total(): number {
    return this.def.needed;
  }

  down(id: number, x: number, y: number): GestureResult | null {
    if (this.done) return null;
    this.presses.set(id, { x0: x, y0: y, spent: false });
    return null;
  }

  move(id: number, x: number, y: number): GestureResult | null {
    const p = this.presses.get(id);
    if (this.done || !p || p.spent) return null;
    const dx = x - p.x0;
    const up = p.y0 - y; // screen y grows downward
    if (up >= this.def.minTravel) {
      p.spent = true;
      if (Math.abs(dx) > up * this.def.maxSideRatio) return { rejected: 'direction' };
      return this.accept();
    }
    if (-up >= this.def.backTolerance || Math.abs(dx) >= this.def.minTravel) {
      p.spent = true;
      return { rejected: 'direction' };
    }
    return null;
  }

  up(id: number): GestureResult | null {
    const p = this.presses.get(id);
    this.presses.delete(id);
    if (this.done || !p || p.spent) return null;
    return { rejected: 'short' };
  }

  /** Lost pointer: forget the press without feedback. */
  cancel(id: number): void {
    this.presses.delete(id);
  }

  /** Keyboard alternative: one fresh key press = one strum. */
  key(): GestureResult | null {
    if (this.done) return null;
    return this.accept();
  }

  reset(): void {
    this.presses.clear();
  }

  private accept(): GestureResult {
    this.count++;
    if (this.count >= this.def.needed) {
      this.done = true;
      this.presses.clear();
      return { accepted: this.count, complete: true };
    }
    return { accepted: this.count };
  }
}

// ------------------------------------------------------------------ GRAVE: hold + release

/**
 * Hold to charge, release inside [windowStart, windowEnd] seconds of hold.
 * Releasing early or holding past the window fizzles the charge; press again.
 * A second finger / key auto-repeat while already holding is ignored.
 */
export class HoldRecognizer {
  done = false;
  private holder: number | string | null = null;
  private startedAt = 0;
  private announcedReady = false;

  constructor(private def: Pick<HoldDef, 'windowStart' | 'windowEnd'>) {}

  get holding(): boolean {
    return this.holder !== null;
  }

  /** Seconds held so far. */
  heldFor(now: number): number {
    return this.holder === null ? 0 : Math.max(0, now - this.startedAt);
  }

  /** 0..1 fill of the charge meter (1 = end of the release window). */
  charge(now: number): number {
    return Math.min(1, this.heldFor(now) / this.def.windowEnd);
  }

  inWindow(now: number): boolean {
    const h = this.heldFor(now);
    return this.holder !== null && h >= this.def.windowStart && h <= this.def.windowEnd;
  }

  down(id: number | string, now: number): GestureResult | null {
    if (this.done || this.holder !== null) return null;
    this.holder = id;
    this.startedAt = now;
    this.announcedReady = false;
    return { charging: true };
  }

  /** Call every frame while the input window is open. */
  tick(now: number): GestureResult | null {
    if (this.done || this.holder === null) return null;
    const h = now - this.startedAt;
    if (h > this.def.windowEnd) {
      this.holder = null;
      return { rejected: 'late' };
    }
    if (!this.announcedReady && h >= this.def.windowStart) {
      this.announcedReady = true;
      return { ready: true };
    }
    return null;
  }

  up(id: number | string, now: number): GestureResult | null {
    if (this.done || id !== this.holder) return null;
    const h = now - this.startedAt;
    this.holder = null;
    if (h < this.def.windowStart) return { rejected: 'early' };
    if (h > this.def.windowEnd) return { rejected: 'late' };
    this.done = true;
    return { accepted: 1, complete: true };
  }

  /** Lost pointer / overlay paused: drop the charge without judging it. */
  cancel(): void {
    this.holder = null;
  }

  /** Shift the hold start when the UI clock was paused (keeps held time honest). */
  reset(): void {
    this.holder = null;
  }
}

// ------------------------------------------------------------------ RIOT: ordered taps

/**
 * Tap the numbered pads 1..n in order. Only the current pad counts; a pad
 * already counted is a duplicate, any other pad is out of order. Progress is
 * kept on a mistake (recoverable within the same deadline).
 */
export class SequenceRecognizer {
  /** Steps completed (the next expected step index, 0-based). */
  progress = 0;
  done = false;

  constructor(private def: Pick<SequenceDef, 'cells'>) {}

  get total(): number {
    return this.def.cells.length;
  }

  /** Step index (0-based) living in a grid cell, or -1. */
  stepAtCell(cell: number): number {
    return this.def.cells.indexOf(cell);
  }

  /** Tap on the pad for step `step` (0-based). */
  tap(step: number): GestureResult | null {
    if (this.done || step < 0 || step >= this.total) return null;
    if (step === this.progress) {
      this.progress++;
      if (this.progress >= this.total) {
        this.done = true;
        return { accepted: this.progress, complete: true };
      }
      return { accepted: this.progress };
    }
    return { rejected: step < this.progress ? 'duplicate' : 'order' };
  }
}

// ------------------------------------------------------------------ NYX: timed pulses

export type PulseStatus = 'pending' | 'hit' | 'missed';

/**
 * Land `needed` pulses. Each ring meets the target at a fixed time; a tap
 * within ±window lands that pulse. A tap outside every window is off-key and
 * spoils the next pulse, so mashing cannot win. One pulse more than needed is
 * scheduled, so a single mistake is forgiven. Fails early once it is no longer
 * possible to land enough.
 */
export class PulseRecognizer {
  readonly status: PulseStatus[];
  hits = 0;
  done = false;
  failed = false;

  constructor(private def: Pick<PulseDef, 'needed' | 'times' | 'window' | 'approach'>) {
    this.status = def.times.map(() => 'pending');
  }

  get total(): number {
    return this.def.needed;
  }

  /** 0 (ring just appeared) .. 1 (ring exactly on the target) for pulse i, or -1 if not visible. */
  approachOf(i: number, now: number): number {
    if (this.status[i] !== 'pending') return -1;
    const t = this.def.times[i];
    const k = 1 - (t - now) / this.def.approach;
    return k < 0 || now > t + this.def.window ? -1 : k;
  }

  /** True while some pulse can be landed right now (drives the "NOW" cue). */
  open(now: number): boolean {
    return this.def.times.some((t, i) => this.status[i] === 'pending' && Math.abs(now - t) <= this.def.window);
  }

  tap(now: number): GestureResult | null {
    if (this.done || this.failed) return null;
    for (let i = 0; i < this.def.times.length; i++) {
      if (this.status[i] !== 'pending') continue;
      if (Math.abs(now - this.def.times[i]) <= this.def.window) {
        this.status[i] = 'hit';
        this.hits++;
        if (this.hits >= this.def.needed) {
          this.done = true;
          return { accepted: this.hits, complete: true };
        }
        return { accepted: this.hits };
      }
    }
    // off-key: the next pulse still to come is spoiled
    const next = this.status.findIndex((s, i) => s === 'pending' && this.def.times[i] + this.def.window >= now);
    if (next >= 0) this.status[next] = 'missed';
    return this.checkFailed({ rejected: 'timing' });
  }

  /** Call every frame: pulses that went by untapped become misses. */
  tick(now: number): GestureResult | null {
    if (this.done || this.failed) return null;
    let missed = false;
    for (let i = 0; i < this.def.times.length; i++) {
      if (this.status[i] === 'pending' && now > this.def.times[i] + this.def.window) {
        this.status[i] = 'missed';
        missed = true;
      }
    }
    return missed ? this.checkFailed({ rejected: 'missed' }) : null;
  }

  private checkFailed(r: GestureResult): GestureResult {
    const left = this.status.filter((s) => s === 'pending').length;
    if (this.hits + left < this.def.needed) {
      this.failed = true;
      r.failed = true;
    }
    return r;
  }
}
