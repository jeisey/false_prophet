/**
 * SignatureOverlay — the reusable, accessible DOM front-end for the five
 * low-health SIGNATURE challenges.
 *
 * It owns presentation and input plumbing only:
 *   pointer / keyboard events ─▶ pure recognizers (src/signature/gestures.ts)
 *   requestAnimationFrame     ─▶ pure session clock (src/signature/session.ts)
 * and reports exactly one outcome through `hooks.onDone` after the result
 * feedback has faded. Destroying it (quit, restart, menu) disposes the session
 * so nothing can complete later in another screen or run.
 *
 * Input rules enforced here:
 *  - only pointers that go DOWN on the pad after the input window opens are
 *    tracked; a thumb that was already steering when the overlay appeared is
 *    never seen (its events belong to the canvas) and cannot count;
 *  - pointer events are used throughout (no click synthesis), so a held key,
 *    a second finger or a ghost click cannot double-count a step;
 *  - while paused or resolving, input is ignored.
 *
 * Sizes are CSS pixels: targets are >= 56 px on every screen density.
 */
import type { Appearance } from '../data/skins';
import {
  signatureSfx,
  type SfxCall,
  type SignatureCue,
  type SignatureDef,
} from '../data/signatures';
import type { HapticCue } from '../platform/types';
import {
  HoldRecognizer,
  PulseRecognizer,
  SequenceRecognizer,
  StrumRecognizer,
  TraceRecognizer,
  type GestureResult,
  type Point,
  type RejectReason,
} from '../signature/gestures';
import { ChallengeSession, sessionTiming, systemUiClock, type UiClock } from '../signature/session';
import type { SignatureOutcome } from '../state/RunState';

export interface SignatureHooks {
  /** Called once, after the result has been shown and the overlay has faded. */
  onDone(outcome: SignatureOutcome): void;
  /** QUIT TO MENU from the paused panel. */
  onQuit(): void;
}

export interface SignatureDeps {
  clock?: UiClock;
  sfx(call: SfxCall): void;
  haptic(cue: HapticCue): void;
  /** Called from the RESUME tap (a user gesture) so suspended audio can restart. */
  resumeAudio(): void;
  /** Reduced flashing / motion preference. */
  calm: boolean;
  touch: boolean;
}

const REJECT_TEXT: Record<RejectReason, string> = {
  start: 'START ON FRET 1',
  order: 'WRONG ORDER',
  cancelled: 'KEEP YOUR FINGER DOWN — START AT 1',
  direction: 'STRUM UPWARD',
  short: 'LONGER STRUM',
  early: 'TOO EARLY — HOLD AGAIN',
  late: 'TOO LATE — HOLD AGAIN',
  duplicate: 'ALREADY HIT',
  timing: 'OFF KEY — WAIT FOR THE RING',
  missed: 'MISSED ONE',
};

/** Minimum gap between two "rejected" feedback bursts (seconds of real time). */
const REJECT_FEEDBACK_GAP = 0.18;
/** SKIP only arms after this much active time, so a stray tap cannot skip instantly. */
const SKIP_ARM_SECONDS = 0.6;

export interface SignatureSnapshot {
  kind: string;
  member: string;
  phase: string;
  paused: boolean;
  outcome: SignatureOutcome | null;
  activeTime: number;
  inputTime: number;
  inputSeconds: number;
  progress: number;
  total: number;
  /** Names of the SFX dispatched so far (most recent last). */
  sfx: string[];
  /** Feedback cue types so far. */
  cues: string[];
  /** Pulse challenge: seconds (input time) at which each ring lands. */
  pulseTimes?: number[];
  /** Hold challenge: release window in seconds of hold. */
  holdWindow?: [number, number];
}

export class SignatureOverlay {
  private session: ChallengeSession;
  private clock: UiClock;
  private raf = 0;
  private destroyed = false;
  private pad: HTMLElement;
  private status: HTMLElement;
  private timerFill: HTMLElement;
  private timerText: HTMLElement;
  private timerBar: HTMLElement;
  private pausedPanel: HTMLElement;
  private stepsEl: HTMLElement;
  private lastReject = -1;
  private lastTimerLabel = '';
  private progress = 0;
  private total = 1;
  private sfxLog: string[] = [];
  private cueLog: string[] = [];
  private offs: Array<() => void> = [];

  // kind-specific
  private trace: TraceRecognizer | null = null;
  private strum: StrumRecognizer | null = null;
  private hold: HoldRecognizer | null = null;
  private seq: SequenceRecognizer | null = null;
  private pulse: PulseRecognizer | null = null;
  private nodesPx: Point[] = [];
  private traceLine: SVGPolylineElement | null = null;
  private traceLive: SVGLineElement | null = null;
  private holdFill: HTMLElement | null = null;
  private rings: HTMLElement[] = [];
  private holdKeyDown = false;

  constructor(
    private root: HTMLElement,
    private def: SignatureDef,
    look: Appearance,
    private hooks: SignatureHooks,
    private deps: SignatureDeps,
  ) {
    this.clock = deps.clock ?? systemUiClock;
    this.session = new ChallengeSession(this.clock, sessionTiming(def.inputSeconds), (outcome) => this.finishUp(outcome));

    root.classList.add('signature');
    if (deps.calm) root.classList.add('calm');
    root.dataset.kind = def.kind;
    root.dataset.phase = 'intro';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', `Signature challenge: ${def.name}. ${def.how}`);
    root.style.setProperty('--fx', look.fxCss);
    root.style.setProperty('--fx2', look.fx2Css);
    root.innerHTML = `
      <button class="plate small corner-btn sig-skip" data-act="sig-skip" aria-label="Skip the signature challenge">SKIP</button>
      <div class="sig-head">
        <div class="sig-kicker">SIGNATURE &middot; ONE CHANCE PER RUN</div>
        <h1 class="sig-name">${def.name}</h1>
        <div class="sig-how">${deps.touch ? def.how : `${def.how}<span class="sig-keys">${def.keys}</span>`}</div>
      </div>
      <div class="sig-body">
        <div class="sig-status" role="status" aria-live="assertive"></div>
        <div class="sig-steps" aria-hidden="true"></div>
        <div class="sig-pad" tabindex="-1"></div>
        <div class="sig-timer" role="progressbar" aria-label="Time left" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i><span></span></div>
      </div>
      <div class="sig-paused" hidden>
        <div class="sig-paused-t">CHALLENGE PAUSED</div>
        <div class="fine">YOUR TIME IS FROZEN. THE ATTEMPT IS STILL YOURS.</div>
        <button class="plate big" data-act="sig-resume">RESUME</button>
        <button class="plate small danger" data-act="sig-quit">QUIT TO MENU</button>
      </div>`;
    this.pad = root.querySelector('.sig-pad') as HTMLElement;
    this.status = root.querySelector('.sig-status') as HTMLElement;
    this.stepsEl = root.querySelector('.sig-steps') as HTMLElement;
    this.timerBar = root.querySelector('.sig-timer') as HTMLElement;
    this.timerFill = this.timerBar.querySelector('i') as HTMLElement;
    this.timerText = this.timerBar.querySelector('span') as HTMLElement;
    this.pausedPanel = root.querySelector('.sig-paused') as HTMLElement;

    this.buildPad();
    this.renderSteps();
    this.wire();
    this.cue({ type: 'open' });
    if (!deps.touch) this.pad.focus({ preventScroll: true });
    this.raf = requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------------------------ public

  get paused(): boolean {
    return this.session.paused;
  }

  /** Freeze the challenge in place and show the RESUME affordance. Idempotent. */
  pause(): void {
    if (this.destroyed || this.session.phase === 'done' || this.session.paused) return;
    this.session.pause();
    this.dropPresses();
    this.pausedPanel.hidden = false;
    this.root.dataset.paused = 'true';
    if (!this.deps.touch) (this.pausedPanel.querySelector('[data-act=sig-resume]') as HTMLElement)?.focus({ preventScroll: true });
  }

  /** Continue from exactly where it stopped. Must come from a user action. */
  resume(): void {
    if (this.destroyed || !this.session.paused) return;
    this.deps.resumeAudio();
    this.session.resume();
    this.pausedPanel.hidden = true;
    delete this.root.dataset.paused;
    if (!this.deps.touch) this.pad.focus({ preventScroll: true });
  }

  togglePause(): void {
    if (this.session.paused) this.resume();
    else this.pause();
  }

  snapshot(): SignatureSnapshot {
    return {
      kind: this.def.kind,
      member: this.def.member,
      phase: this.session.phase,
      paused: this.session.paused,
      outcome: this.session.outcome,
      activeTime: this.session.activeTime,
      inputTime: this.session.inputTime,
      inputSeconds: this.session.timing.inputSeconds,
      progress: this.progress,
      total: this.total,
      sfx: this.sfxLog.slice(),
      cues: this.cueLog.slice(),
      pulseTimes: this.def.kind === 'pulse' ? [...this.def.times] : undefined,
      holdWindow: this.def.kind === 'hold' ? [this.def.windowStart, this.def.windowEnd] : undefined,
    };
  }

  /** Remove listeners and timers. The session can never report after this. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.session.dispose();
    cancelAnimationFrame(this.raf);
    for (const off of this.offs) off();
    this.offs = [];
  }

  // ------------------------------------------------------------------ build

  private buildPad(): void {
    const d = this.def;
    const pad = this.pad;
    pad.dataset.kind = d.kind;
    switch (d.kind) {
      case 'trace': {
        this.total = d.nodes.length;
        pad.innerHTML =
          `<svg class="sig-svg" aria-hidden="true"><polyline class="route"></polyline><polyline class="done"></polyline><line class="live"></line></svg>` +
          d.nodes.map((_, i) => `<div class="sig-node" data-node="${i}"><b>${i + 1}</b></div>`).join('');
        this.traceLine = pad.querySelector('polyline.done');
        this.traceLive = pad.querySelector('line.live');
        this.trace = new TraceRecognizer([], d.hitRadius);
        break;
      }
      case 'strum': {
        this.total = d.needed;
        pad.innerHTML = `<div class="sig-strings" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="sig-arrow" aria-hidden="true">&#9650;<br>&#9650;<br>&#9650;</div><div class="sig-zone-label">STRUM ZONE</div>`;
        this.strum = new StrumRecognizer(d);
        break;
      }
      case 'hold': {
        this.total = 1;
        const lo = (d.windowStart / d.windowEnd) * 100;
        pad.innerHTML = `<div class="sig-meter" aria-hidden="true"><i class="zone" style="left:${lo}%"></i><i class="fill"></i></div><div class="sig-holdpad"><span class="a">HOLD</span><span class="b">RELEASE!</span></div>`;
        this.holdFill = pad.querySelector('.sig-meter .fill');
        this.hold = new HoldRecognizer(d);
        break;
      }
      case 'sequence': {
        this.total = d.cells.length;
        this.seq = new SequenceRecognizer(d);
        const cellCount = d.cells.length;
        let html = '';
        for (let cell = 0; cell < cellCount; cell++) {
          const step = this.seq.stepAtCell(cell);
          html += `<button class="sig-drum" data-step="${step}" aria-label="Pad ${step + 1}"><b>${step + 1}</b></button>`;
        }
        pad.style.setProperty('--cols', String(d.columns));
        pad.innerHTML = html;
        break;
      }
      case 'pulse': {
        this.total = d.needed;
        this.pulse = new PulseRecognizer(d);
        pad.innerHTML = `<div class="sig-target"><span>NOW</span></div>` + d.times.map(() => `<div class="sig-ring" aria-hidden="true"></div>`).join('');
        this.rings = [...pad.querySelectorAll('.sig-ring')] as HTMLElement[];
        break;
      }
    }
    this.layoutPad();
  }

  /** Convert normalised geometry to pad-local CSS pixels. */
  private layoutPad(): void {
    if (this.def.kind !== 'trace' || !this.trace) return;
    const r = this.pad.getBoundingClientRect();
    const w = r.width || 320;
    const h = r.height || 220;
    this.nodesPx = this.def.nodes.map((n) => ({ x: n.x * w, y: n.y * h }));
    this.trace.setGeometry(this.nodesPx, this.def.hitRadius);
    this.pad.querySelectorAll<HTMLElement>('.sig-node').forEach((el, i) => {
      el.style.left = `${this.nodesPx[i].x}px`;
      el.style.top = `${this.nodesPx[i].y}px`;
    });
    const svg = this.pad.querySelector('svg');
    svg?.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.pad.querySelector('polyline.route')?.setAttribute('points', this.nodesPx.map((p) => `${p.x},${p.y}`).join(' '));
  }

  private renderSteps(): void {
    let html = '';
    for (let i = 0; i < this.total; i++) html += `<i class="${i < this.progress ? 'on' : ''}"></i>`;
    this.stepsEl.innerHTML = html;
    this.root.dataset.progress = String(this.progress);
    if (this.def.kind === 'trace') {
      this.pad.querySelectorAll('.sig-node').forEach((el, i) => {
        el.classList.toggle('hit', i < this.progress);
        el.classList.toggle('next', i === this.progress);
      });
      this.traceLine?.setAttribute('points', this.nodesPx.slice(0, this.progress).map((p) => `${p.x},${p.y}`).join(' '));
    } else if (this.def.kind === 'sequence') {
      this.pad.querySelectorAll<HTMLElement>('.sig-drum').forEach((el) => {
        const step = Number(el.dataset.step);
        el.classList.toggle('hit', step < this.progress);
        el.classList.toggle('now', step === this.progress);
        el.classList.toggle('next', step === this.progress + 1);
      });
    }
  }

  // ------------------------------------------------------------------ input

  private on<K extends keyof HTMLElementEventMap>(el: HTMLElement | Document | Window, type: K | string, fn: (e: any) => void, opts?: AddEventListenerOptions): void {
    el.addEventListener(type, fn as EventListener, opts);
    this.offs.push(() => el.removeEventListener(type, fn as EventListener, opts));
  }

  private wire(): void {
    const pad = this.pad;
    const local = (e: PointerEvent): Point => {
      const r = pad.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const tracked = new Set<number>();

    this.on(pad, 'pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      if (!this.session.acceptingInput) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      tracked.add(e.pointerId);
      try {
        pad.setPointerCapture(e.pointerId);
      } catch {
        /* capture is best-effort */
      }
      const p = local(e);
      const t = this.session.inputTime;
      switch (this.def.kind) {
        case 'trace':
          this.layoutPad();
          this.apply(this.trace!.down(e.pointerId, p.x, p.y));
          break;
        case 'strum':
          this.apply(this.strum!.down(e.pointerId, p.x, p.y));
          break;
        case 'hold':
          this.apply(this.hold!.down(e.pointerId, t));
          break;
        case 'sequence': {
          const btn = (e.target as Element | null)?.closest?.('[data-step]') as HTMLElement | null;
          if (btn) this.apply(this.seq!.tap(Number(btn.dataset.step)));
          break;
        }
        case 'pulse':
          this.apply(this.pulse!.tap(t));
          break;
      }
    });
    this.on(pad, 'pointermove', (e: PointerEvent) => {
      if (!tracked.has(e.pointerId) || !this.session.acceptingInput) return;
      const p = local(e);
      if (this.def.kind === 'trace') this.apply(this.trace!.move(e.pointerId, p.x, p.y));
      else if (this.def.kind === 'strum') this.apply(this.strum!.move(e.pointerId, p.x, p.y));
    });
    const up = (e: PointerEvent, cancelled: boolean): void => {
      if (!tracked.delete(e.pointerId)) return;
      if (!this.session.acceptingInput) {
        // released during the result / while paused: nothing to judge
        this.dropPressesKeepProgress();
        return;
      }
      const t = this.session.inputTime;
      if (this.def.kind === 'trace') this.apply(this.trace!.up(e.pointerId));
      else if (this.def.kind === 'strum') {
        if (cancelled) this.strum!.cancel(e.pointerId);
        else this.apply(this.strum!.up(e.pointerId));
      } else if (this.def.kind === 'hold') {
        if (cancelled) this.hold!.cancel();
        else this.apply(this.hold!.up(e.pointerId, t));
      }
    };
    this.on(pad, 'pointerup', (e: PointerEvent) => up(e, false));
    this.on(pad, 'pointercancel', (e: PointerEvent) => up(e, true));
    this.on(pad, 'lostpointercapture', (e: PointerEvent) => up(e, true));
    // keyboard-activated pad buttons (Enter/Space on a focused drum pad): a
    // pointer-originated click has detail > 0 and was already handled above
    this.on(pad, 'click', (e: MouseEvent) => {
      if (e.detail !== 0 || this.def.kind !== 'sequence' || !this.session.acceptingInput) return;
      const btn = (e.target as Element | null)?.closest?.('[data-step]') as HTMLElement | null;
      if (btn) this.apply(this.seq!.tap(Number(btn.dataset.step)));
    });

    this.on(this.root.querySelector('[data-act=sig-skip]') as HTMLElement, 'click', (e: Event) => {
      e.preventDefault();
      if (this.session.paused || this.session.activeTime < SKIP_ARM_SECONDS) return;
      if (this.session.skip()) this.onResolved('skip');
    });
    this.on(this.root.querySelector('[data-act=sig-resume]') as HTMLElement, 'click', (e: Event) => {
      e.preventDefault();
      this.resume();
    });
    this.on(this.root.querySelector('[data-act=sig-quit]') as HTMLElement, 'click', (e: Event) => {
      e.preventDefault();
      this.destroy();
      this.hooks.onQuit();
    });

    this.on(document, 'keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.on(document, 'keyup', (e: KeyboardEvent) => this.keyUp(e));
    this.on(window, 'resize', () => this.layoutPad());
  }

  private keyDown(e: KeyboardEvent): void {
    if (this.destroyed) return;
    const k = e.key;
    if (k === 'Escape' || k === 'p' || k === 'P') {
      e.preventDefault();
      if (!e.repeat) this.togglePause();
      return;
    }
    if (this.session.paused) {
      if (k === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault();
        this.resume();
      }
      return;
    }
    const onButton = document.activeElement instanceof HTMLButtonElement && !this.pad.contains(document.activeElement);
    const space = k === ' ' || k === 'Spacebar';
    const enter = k === 'Enter';
    const digit = k.length === 1 && k >= '1' && k <= '9' ? Number(k) : 0;
    const t = this.session.inputTime;
    let handled = false;
    switch (this.def.kind) {
      case 'trace':
        if (digit) {
          handled = true;
          if (!e.repeat && this.session.acceptingInput) this.apply(this.trace!.key(digit));
        }
        break;
      case 'strum':
        if (k === 'ArrowUp' || k === 'w' || k === 'W') {
          handled = true;
          // a held key auto-repeats: only the fresh press is a strum
          if (!e.repeat && this.session.acceptingInput) this.apply(this.strum!.key());
        }
        break;
      case 'hold':
        if ((space || enter) && !onButton) {
          handled = true;
          if (!e.repeat && !this.holdKeyDown && this.session.acceptingInput) {
            this.holdKeyDown = true;
            this.apply(this.hold!.down('key', t));
          }
        }
        break;
      case 'sequence':
        if (digit) {
          handled = true;
          if (!e.repeat && this.session.acceptingInput) this.apply(this.seq!.tap(digit - 1));
        }
        break;
      case 'pulse':
        if ((space || enter) && !onButton) {
          handled = true;
          if (!e.repeat && this.session.acceptingInput) this.apply(this.pulse!.tap(t));
        }
        break;
    }
    if (handled) e.preventDefault();
  }

  private keyUp(e: KeyboardEvent): void {
    if (this.destroyed || this.def.kind !== 'hold') return;
    if (e.key !== ' ' && e.key !== 'Spacebar' && e.key !== 'Enter') return;
    if (!this.holdKeyDown) return;
    this.holdKeyDown = false;
    if (this.session.acceptingInput) this.apply(this.hold!.up('key', this.session.inputTime));
    else this.hold!.cancel();
  }

  /** Forget every press in progress (pause, lost capture, resolve). */
  private dropPresses(): void {
    this.trace?.reset();
    this.strum?.reset();
    this.hold?.cancel();
    this.holdKeyDown = false;
    if (this.def.kind === 'trace') {
      this.progress = 0;
      this.renderSteps();
    }
    this.pad.classList.remove('holding', 'ready');
  }

  // ------------------------------------------------------------------ feedback

  private apply(r: GestureResult | null): void {
    if (!r || this.destroyed) return;
    if (r.charging) {
      this.pad.classList.add('holding');
      this.pad.classList.remove('ready');
      this.cue({ type: 'charge' });
      this.setStatus('CHARGING…', '');
    }
    if (r.ready) {
      this.pad.classList.add('ready');
      this.cue({ type: 'ready' });
      this.deps.haptic('tap');
      this.setStatus('RELEASE!', 'good');
    }
    if (r.accepted !== undefined) {
      this.progress = this.def.kind === 'hold' ? 1 : r.accepted;
      this.cue({ type: 'accept', step: r.accepted, total: this.total });
      this.deps.haptic('accept');
      this.renderSteps();
      this.pad.classList.remove('bad');
      if (!r.complete) this.setStatus(`${r.accepted} / ${this.total}`, 'good');
      this.bump();
    }
    if (r.rejected) {
      if (this.def.kind === 'trace') {
        this.progress = this.trace!.progress;
        this.renderSteps();
      }
      this.pad.classList.remove('holding', 'ready');
      this.rejectFeedback(r.rejected);
    }
    if (r.complete) {
      this.session.finish('success');
      this.onResolved('success');
    } else if (r.failed) {
      this.session.finish('fail');
      this.onResolved('fail');
    }
  }

  private rejectFeedback(reason: RejectReason): void {
    this.setStatus(REJECT_TEXT[reason], 'bad');
    const now = this.clock.now();
    if (now - this.lastReject < REJECT_FEEDBACK_GAP) return; // rate-limited: no SFX / haptic spam
    this.lastReject = now;
    this.cue({ type: 'reject' });
    this.deps.haptic('reject');
    this.pad.classList.remove('bad');
    void this.pad.offsetWidth; // restart the shake animation
    this.pad.classList.add('bad');
  }

  private bump(): void {
    this.pad.classList.remove('good');
    void this.pad.offsetWidth;
    this.pad.classList.add('good');
  }

  private setStatus(text: string, tone: '' | 'good' | 'bad'): void {
    this.status.textContent = text;
    this.status.dataset.tone = tone;
  }

  private cue(c: SignatureCue): void {
    const call = signatureSfx(this.def.member, c);
    this.cueLog.push(c.type);
    this.sfxLog.push(call.name);
    try {
      this.deps.sfx(call);
    } catch {
      /* sound is optional: muted / suspended / failed audio never blocks the challenge */
    }
  }

  /** The input window just ended: show the result (the session runs the fade). */
  private onResolved(outcome: SignatureOutcome): void {
    this.dropPressesKeepProgress();
    this.root.dataset.phase = 'resolve';
    this.root.dataset.outcome = outcome;
    if (outcome === 'success') {
      this.setStatus('SIGNATURE!', 'good');
      this.cue({ type: 'success' });
      this.deps.haptic('success');
    } else if (outcome === 'skip') {
      this.setStatus('SKIPPED', '');
    } else {
      this.setStatus(outcome === 'timeout' ? 'OUT OF TIME' : 'MISSED', 'bad');
      this.cue({ type: 'fail' });
      this.deps.haptic('failure');
    }
  }

  private dropPressesKeepProgress(): void {
    this.trace?.reset();
    this.strum?.reset();
    this.hold?.cancel();
    this.holdKeyDown = false;
    this.pad.classList.remove('holding', 'ready');
  }

  private finishUp(outcome: SignatureOutcome): void {
    if (this.destroyed) return;
    this.destroy();
    this.hooks.onDone(outcome);
  }

  // ------------------------------------------------------------------ frame

  private frame = (): void => {
    if (this.destroyed) return;
    const before = this.session.phase;
    this.session.tick();
    const s = this.session;
    if (s.phase === 'done') return; // finishUp already ran
    if (before === 'intro' && s.phase === 'input') {
      this.root.dataset.phase = 'input';
      this.setStatus('GO!', 'good');
    }
    if (before === 'input' && s.phase === 'resolve' && s.outcome === 'timeout') this.onResolved('timeout');

    if (s.acceptingInput) {
      const t = s.inputTime;
      if (this.hold) this.apply(this.hold.tick(t));
      if (this.pulse) this.apply(this.pulse.tick(t));
    }
    this.render();
    this.raf = requestAnimationFrame(this.frame);
  };

  private render(): void {
    const s = this.session;
    const frac = s.inputFractionLeft;
    this.timerFill.style.transform = `scaleX(${frac.toFixed(4)})`;
    const label = s.phase === 'input' ? s.inputSecondsLeft.toFixed(1) : s.phase === 'intro' ? s.timing.inputSeconds.toFixed(1) : '';
    if (label !== this.lastTimerLabel) {
      this.lastTimerLabel = label;
      this.timerText.textContent = label;
      this.timerBar.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
    }
    this.timerBar.classList.toggle('low', s.phase === 'input' && frac < 0.25);
    if (s.phase === 'resolve') {
      // hold the result, then fade out inside the resolve budget
      const k = s.resolveFraction;
      this.root.style.opacity = String(Math.max(0, 1 - Math.max(0, (k - 0.45) / 0.55)));
    }
    const t = s.inputTime;
    if (this.def.kind === 'trace' && this.traceLive && this.trace) {
      const from = this.nodesPx[this.progress - 1];
      if (this.trace.tracing && from) {
        const c = this.trace.cursor;
        this.traceLive.setAttribute('x1', String(from.x));
        this.traceLive.setAttribute('y1', String(from.y));
        this.traceLive.setAttribute('x2', String(c.x));
        this.traceLive.setAttribute('y2', String(c.y));
        this.traceLive.style.opacity = '1';
      } else this.traceLive.style.opacity = '0';
    } else if (this.hold && this.holdFill) {
      this.holdFill.style.transform = `scaleX(${this.hold.charge(t).toFixed(4)})`;
    } else if (this.pulse) {
      const open = s.phase === 'input' && this.pulse.open(t);
      this.pad.classList.toggle('open', open);
      this.rings.forEach((ring, i) => {
        const k = s.phase === 'input' ? this.pulse!.approachOf(i, t) : -1;
        if (k < 0) {
          ring.style.opacity = '0';
          return;
        }
        // ring shrinks from 2.6x to exactly 1x (the target) at its pulse time
        const scale = 1 + (1 - Math.min(1, k)) * 1.6;
        ring.style.opacity = String(Math.min(1, 0.25 + k));
        ring.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      });
    }
  }
}
