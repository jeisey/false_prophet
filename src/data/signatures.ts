/**
 * The five low-health SIGNATURE challenges (one per possible starter).
 *
 * A SIGNATURE is NOT the SOLO button and NOT the full-band BREAKDOWN: it is a
 * short touch mini-game that opens automatically, once per run, the first time
 * a non-lethal hit takes the starting member below 50% HP. Clearing it fires a
 * one-off reward (numbers live in SIGNATURE.rewards, gameConfig.ts).
 *
 * This file is pure data + tiny pure helpers (no Phaser, no DOM): definitions,
 * touch geometry in CSS pixels, timing windows, copy, and the SFX mapping.
 */
import type { SfxName } from '../audio/sfxBank';
import type { MemberId } from './band';

export type SignatureKind = 'trace' | 'strum' | 'hold' | 'sequence' | 'pulse';

interface SignatureBase {
  member: MemberId;
  kind: SignatureKind;
  /** Display name, e.g. "BLACKOUT CADENZA". */
  name: string;
  /** One-line touch instruction shown during the challenge. */
  how: string;
  /** Keyboard alternative, shown on non-touch devices. */
  keys: string;
  /** What success does (character select / how-to). */
  reward: string;
  /** Shown on character select: what you will be asked to do. */
  ask: string;
  /** Seconds the input window stays open (<= SIGNATURE.maxInputSeconds). */
  inputSeconds: number;
  /** Floating text when the reward fires. */
  shout: string;
}

/** VEX: one drag through four fret nodes in order. Node positions are 0..1 of the pad. */
export interface TraceDef extends SignatureBase {
  kind: 'trace';
  nodes: readonly { x: number; y: number }[];
  /** Touch radius around a node centre (CSS px) — a 60 px target. */
  hitRadius: number;
}

/** ASH: separate upward strums. */
export interface StrumDef extends SignatureBase {
  kind: 'strum';
  needed: number;
  /** Net upward travel for a strum to count (CSS px). */
  minTravel: number;
  /** Largest sideways drift allowed, as a fraction of the upward travel. */
  maxSideRatio: number;
  /** Downward travel that rejects the press as a wrong-way strum (CSS px). */
  backTolerance: number;
}

/** GRAVE: hold to charge, release inside the window. Times are seconds of hold. */
export interface HoldDef extends SignatureBase {
  kind: 'hold';
  windowStart: number;
  windowEnd: number;
}

/** RIOT: tap numbered pads in order. `cells[k]` is the grid cell (row-major) of step k. */
export interface SequenceDef extends SignatureBase {
  kind: 'sequence';
  columns: number;
  cells: readonly number[];
}

/** NYX: land vocal pulses as rings converge. Times are seconds into the input window. */
export interface PulseDef extends SignatureBase {
  kind: 'pulse';
  needed: number;
  /** Moment each ring meets the target. One more pulse than needed: one miss is forgiven. */
  times: readonly number[];
  /** A tap within ± this of a pulse lands it (seconds). */
  window: number;
  /** How long a ring is visible converging before its pulse. */
  approach: number;
}

export type SignatureDef = TraceDef | StrumDef | HoldDef | SequenceDef | PulseDef;

export const SIGNATURES: Record<MemberId, SignatureDef> = {
  lead: {
    member: 'lead',
    kind: 'trace',
    name: 'BLACKOUT CADENZA',
    how: 'TOUCH FRET 1 AND DRAG THROUGH 2 · 3 · 4',
    keys: 'KEYS 1 2 3 4 IN ORDER',
    ask: 'Trace four frets in one drag.',
    reward: 'A rapid chain-strike through nearby enemies, then a burst of speed.',
    inputSeconds: 5,
    shout: 'BLACKOUT CADENZA!',
    nodes: [
      { x: 0.14, y: 0.74 },
      { x: 0.38, y: 0.26 },
      { x: 0.62, y: 0.74 },
      { x: 0.86, y: 0.26 },
    ],
    hitRadius: 30,
  },
  rhythm: {
    member: 'rhythm',
    kind: 'strum',
    name: 'RIFFBREAKER',
    how: 'STRUM UP FOUR TIMES — LIFT BETWEEN STRUMS',
    keys: 'PRESS ↑ (OR W) FOUR TIMES',
    ask: 'Four separate upward strums.',
    reward: 'Three forward shockwaves that erase hostile shots and hurl enemies back.',
    inputSeconds: 5,
    shout: 'RIFFBREAKER!',
    needed: 4,
    minTravel: 44,
    maxSideRatio: 0.85,
    backTolerance: 26,
  },
  bass: {
    member: 'bass',
    kind: 'hold',
    name: 'DEADWEIGHT',
    how: 'HOLD TO CHARGE — LET GO IN THE GREEN',
    keys: 'HOLD SPACE, RELEASE IN THE GREEN',
    ask: 'Hold to charge, release in the marked zone.',
    reward: 'A low-end damage pulse and one heal of 18% max HP.',
    inputSeconds: 5.5,
    shout: 'DEADWEIGHT!',
    windowStart: 1.1,
    windowEnd: 2.1,
  },
  drums: {
    member: 'drums',
    kind: 'sequence',
    name: 'EIGHT COUNT RIOT',
    how: 'TAP THE PADS 1 TO 8 AS THEY LIGHT UP',
    keys: 'KEYS 1 TO 8 IN ORDER',
    ask: 'Tap eight numbered pads in order.',
    reward: 'A travelling shockwave that damages and staggers the crowd.',
    inputSeconds: 6,
    shout: 'EIGHT COUNT RIOT!',
    columns: 4,
    // a drum-fill zig-zag across two rows of four pads
    cells: [0, 5, 2, 7, 4, 1, 6, 3],
  },
  vocals: {
    member: 'vocals',
    kind: 'pulse',
    name: 'FINAL CHORUS',
    how: 'TAP WHEN EACH RING MEETS THE CIRCLE — THREE TIMES',
    keys: 'PRESS SPACE ON EACH RING',
    ask: 'Tap three converging rings in time.',
    reward: 'A restorative chorus: heal 25% max HP and take less damage for a moment.',
    inputSeconds: 6,
    shout: 'FINAL CHORUS!',
    needed: 3,
    times: [1.15, 2.4, 3.65, 4.9],
    window: 0.24,
    approach: 1.05,
  },
};

// ------------------------------------------------------------------ feedback

export type SignatureCue =
  /** The overlay opened. */
  | { type: 'open' }
  /** A gesture / sequence step was accepted (step is 1-based). */
  | { type: 'accept'; step: number; total: number }
  /** A hold started charging (GRAVE). */
  | { type: 'charge' }
  /** The hold entered its release window (GRAVE). */
  | { type: 'ready' }
  /** An input was rejected. */
  | { type: 'reject' }
  | { type: 'success' }
  | { type: 'fail' };

export interface SfxCall {
  name: SfxName;
  volume: number;
  rate: number;
}

/** E minor steps used to pitch accepted inputs upward (ratios of equal temperament). */
const E_MINOR = [1, 1.1892, 1.3348, 1.4983, 1.7818, 2, 2.3784, 2.6697];

/**
 * Instrument-appropriate sound for each challenge cue. Pure, so the mapping is
 * unit-tested; the overlay just plays what this returns.
 */
export function signatureSfx(member: MemberId, cue: SignatureCue): SfxCall {
  switch (cue.type) {
    case 'open':
      return { name: 'sigOpen', volume: 0.7, rate: 1 };
    case 'reject':
      return { name: 'sigBad', volume: 0.5, rate: 1 };
    case 'success':
      return { name: 'sigWin', volume: 0.85, rate: 1 };
    case 'fail':
      return { name: 'sigFail', volume: 0.6, rate: 1 };
    case 'charge':
      return { name: 'sigCharge', volume: 0.6, rate: 1 };
    case 'ready':
      return { name: 'tick', volume: 0.6, rate: 0.8 };
    case 'accept': {
      const i = Math.max(0, cue.step - 1);
      const last = cue.step >= cue.total;
      switch (member) {
        case 'lead':
          // ascending fret notes: E G B E
          return { name: 'sigFret', volume: 0.7, rate: [1, 1.1892, 1.4983, 2][i % 4] };
        case 'rhythm':
          // palm-muted chugs climbing a step each strum
          return { name: 'chord', volume: 0.65, rate: [0.84, 0.94, 1.06, 1.26][i % 4] };
        case 'bass':
          // the release: one sub drop
          return { name: 'bassPulse', volume: 0.9, rate: 0.7 };
        case 'drums':
          // kick / tom pattern, snare on the last count
          return last ? { name: 'snare', volume: 0.8, rate: 1 } : i % 2 === 0 ? { name: 'kick', volume: 0.75, rate: 1 } : { name: 'sigTom', volume: 0.75, rate: E_MINOR[(i >> 1) % 4] };
        case 'vocals':
          // a rising sung triad
          return { name: 'sigVox', volume: 0.75, rate: [1, 1.1892, 1.4983, 2][i % 4] };
      }
    }
  }
}
