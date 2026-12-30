/**
 * Floating analog joystick math — pure (no Phaser, no DOM) so it can be tested
 * and tuned in isolation. The HUD owns rendering and pointer plumbing.
 *
 * All distances are CSS pixels of real thumb travel. Callers convert pointer
 * coordinates with the live layout transform before calling in; never feed
 * logical units, canvas pixels or device pixels here.
 *
 * Feel goals (see JOYSTICK in gameConfig):
 *  - a small dead zone, then an ease-out response so ~13 px of travel already
 *    gives 90% speed (a roll of the thumb, not a swipe);
 *  - the vector depends only on where the thumb is relative to the stick
 *    origin, so a thumb held still keeps moving the character forever — it
 *    never decays, recentres itself, or chases a screen-space destination;
 *  - the origin trails the thumb at the control radius, so a reversal is a
 *    short flick instead of a trip back across the whole stick, and the thumb
 *    can stay in roughly one spot.
 */
import { JOYSTICK } from '../config/gameConfig';

export interface JoystickTuning {
  /** No output inside this radius. */
  deadZone: number;
  /** Travel for full output. */
  radius: number;
  /** Ease-out exponent. */
  curve: number;
  /** The origin follows once the thumb is further than this. */
  followRadius: number;
}

export function clampSensitivity(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return JOYSTICK.sensitivityDefault;
  return Math.max(JOYSTICK.sensitivityMin, Math.min(JOYSTICK.sensitivityMax, n));
}

/** Tuning for a player sensitivity (higher = less thumb travel for full speed). */
export function joystickTuning(sensitivity: number = JOYSTICK.sensitivityDefault): JoystickTuning {
  const radius = JOYSTICK.radius / clampSensitivity(sensitivity);
  return {
    deadZone: JOYSTICK.deadZone,
    radius,
    curve: JOYSTICK.curve,
    followRadius: radius * JOYSTICK.followRatio,
  };
}

/** Output magnitude 0..1 for a thumb `dist` CSS px from the origin. */
export function stickMagnitude(dist: number, t: JoystickTuning): number {
  if (!(dist > t.deadZone)) return 0;
  const k = Math.min(1, (dist - t.deadZone) / Math.max(1e-6, t.radius - t.deadZone));
  return 1 - Math.pow(1 - k, t.curve);
}

/** Thumb travel (CSS px) needed for output magnitude `mag` (inverse of stickMagnitude). */
export function travelForMagnitude(mag: number, t: JoystickTuning): number {
  const m = Math.max(0, Math.min(1, mag));
  if (m <= 0) return t.deadZone;
  return t.deadZone + (1 - Math.pow(1 - m, 1 / t.curve)) * (t.radius - t.deadZone);
}

/**
 * How much to magnify the knob's drawn offset from the origin so that full
 * deflection always reaches the rim of a ring of radius `ringRadius` (CSS px).
 * Never below 1: the knob is not drawn short of the thumb. Visual only.
 */
export function knobMagnification(ringRadius: number, t: JoystickTuning): number {
  return Math.max(1, (ringRadius * JOYSTICK.knobReach) / Math.max(1e-6, t.followRadius));
}

export class JoystickModel {
  active = false;
  /** Stick origin (CSS px). */
  originX = 0;
  originY = 0;
  /** Last thumb position (CSS px). */
  thumbX = 0;
  thumbY = 0;
  /** Output vector, magnitude 0..1. */
  x = 0;
  y = 0;

  constructor(public tuning: JoystickTuning = joystickTuning()) {}

  get magnitude(): number {
    return Math.hypot(this.x, this.y);
  }

  /** Thumb down: the stick appears under it with zero output. */
  start(px: number, py: number): void {
    this.active = true;
    this.originX = this.thumbX = px;
    this.originY = this.thumbY = py;
    this.x = this.y = 0;
  }

  /**
   * Thumb moved. Only a real movement changes the origin (it is dragged along
   * once the thumb passes the follow radius); nothing here runs per frame, so
   * a stationary thumb can never drift or cancel its own direction.
   */
  move(px: number, py: number): void {
    if (!this.active) return;
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    this.thumbX = px;
    this.thumbY = py;
    let dx = px - this.originX;
    let dy = py - this.originY;
    let d = Math.hypot(dx, dy);
    const f = this.tuning.followRadius;
    if (d > f) {
      this.originX = px - (dx / d) * f;
      this.originY = py - (dy / d) * f;
      dx = px - this.originX;
      dy = py - this.originY;
      d = f;
    }
    const mag = stickMagnitude(d, this.tuning);
    if (mag <= 0 || d <= 0) {
      this.x = this.y = 0;
      return;
    }
    this.x = (dx / d) * mag;
    this.y = (dy / d) * mag;
  }

  /** Thumb up / cancelled / lost: everything returns to rest. */
  end(): void {
    this.active = false;
    this.x = this.y = 0;
  }

  /** Apply a new sensitivity mid-drag without a jump in direction. */
  setTuning(t: JoystickTuning): void {
    this.tuning = t;
    if (this.active) this.move(this.thumbX, this.thumbY);
  }
}
