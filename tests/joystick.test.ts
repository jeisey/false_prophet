import { describe, expect, it } from 'vitest';
import { JOYSTICK, PLAYER } from '../src/config/gameConfig';
import { JoystickModel, clampSensitivity, joystickTuning, knobMagnification, stickMagnitude, travelForMagnitude } from '../src/input/joystick';
import { approachVelocity, timeToFraction } from '../src/input/movement';

describe('joystick response (CSS px of thumb travel)', () => {
  const t = joystickTuning(1);

  it('has a small dead zone', () => {
    expect(t.deadZone).toBeGreaterThanOrEqual(5);
    expect(t.deadZone).toBeLessThanOrEqual(10);
    expect(stickMagnitude(0, t)).toBe(0);
    expect(stickMagnitude(t.deadZone, t)).toBe(0);
    expect(stickMagnitude(t.deadZone + 0.5, t)).toBeGreaterThan(0);
  });

  it('reaches ~90% within 10–15 px at default sensitivity (a thumb roll, not a swipe)', () => {
    const d90 = travelForMagnitude(0.9, t);
    expect(d90).toBeGreaterThanOrEqual(10);
    expect(d90).toBeLessThanOrEqual(15);
    expect(stickMagnitude(d90, t)).toBeCloseTo(0.9, 5);
  });

  it('a held thumb that relaxes a few px keeps most of its speed (the radius is not too tight)', () => {
    expect(stickMagnitude(t.followRadius - 2, t)).toBeGreaterThan(0.95);
    expect(stickMagnitude(t.followRadius - 4, t)).toBeGreaterThan(0.8);
    // even the most sensitive setting must not stall the hero
    const hi = joystickTuning(JOYSTICK.sensitivityMax);
    expect(stickMagnitude(hi.followRadius - 4, hi)).toBeGreaterThan(0.6);
  });

  it('is monotonic and clamps to exactly 1', () => {
    let prev = 0;
    for (let d = 0; d <= 200; d += 0.5) {
      const m = stickMagnitude(d, t);
      expect(m).toBeGreaterThanOrEqual(prev);
      expect(m).toBeLessThanOrEqual(1);
      prev = m;
    }
    expect(stickMagnitude(t.radius, t)).toBe(1);
    expect(stickMagnitude(5000, t)).toBe(1);
  });

  it('sensitivity is bounded and scales the travel', () => {
    expect(clampSensitivity(99)).toBe(JOYSTICK.sensitivityMax);
    expect(clampSensitivity(-1)).toBe(JOYSTICK.sensitivityMin);
    expect(clampSensitivity('nope')).toBe(JOYSTICK.sensitivityDefault);
    const hi = travelForMagnitude(0.9, joystickTuning(JOYSTICK.sensitivityMax));
    const lo = travelForMagnitude(0.9, joystickTuning(JOYSTICK.sensitivityMin));
    expect(hi).toBeLessThan(travelForMagnitude(0.9, t));
    expect(lo).toBeGreaterThan(travelForMagnitude(0.9, t));
  });
});

describe('floating joystick model', () => {
  it('outputs a normalized vector in the drag direction', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(100, 400);
    expect(j.magnitude).toBe(0);
    j.move(100 + 300, 400);
    expect(j.x).toBeCloseTo(1, 6);
    expect(j.y).toBeCloseTo(0, 6);
    j.move(100 + 300, 400 + 300);
    expect(j.magnitude).toBeLessThanOrEqual(1 + 1e-9);
    expect(j.magnitude).toBeGreaterThan(0.99);
  });

  it('a displaced thumb held still keeps its vector indefinitely (no decay, no recentring)', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(60, 500);
    j.move(60, 470);
    const { x, y, originX, originY } = j;
    expect(y).toBeLessThan(-0.9);
    // nothing in the model runs per frame; re-delivering the same position changes nothing
    for (let i = 0; i < 2000; i++) j.move(60, 470);
    expect(j.x).toBe(x);
    expect(j.y).toBe(y);
    expect(j.originX).toBe(originX);
    expect(j.originY).toBe(originY);
  });

  it('dragging to a screen edge keeps full deflection (the origin follows, the vector does not shrink)', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(200, 500);
    for (let x = 200; x >= 0; x -= 7) j.move(x, 500); // run the thumb into the left edge
    expect(j.x).toBeCloseTo(-1, 6);
    j.move(0, 500); // pinned at the edge
    j.move(0, 500);
    expect(j.x).toBeCloseTo(-1, 6);
    expect(j.originX - j.thumbX).toBeCloseTo(j.tuning.followRadius, 6);
  });

  it('reversing takes far less than the old full stick diameter', () => {
    const tun = joystickTuning(1);
    const j = new JoystickModel(tun);
    j.start(200, 500);
    j.move(320, 500); // full right, origin dragged along
    expect(j.x).toBeCloseTo(1, 6);
    // walk back left until 90% in the opposite direction
    let travelled = 0;
    let x = 320;
    while (j.x > -0.9 && travelled < 400) {
      x -= 1;
      travelled += 1;
      j.move(x, 500);
    }
    expect(travelled).toBeLessThanOrEqual(tun.followRadius + travelForMagnitude(0.9, tun) + 1);
    expect(travelled).toBeLessThanOrEqual(30); // was 54 px with the 30 px radius
  });

  it('a 90° turn made by swiping in the new direction is short too', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(200, 500);
    j.move(320, 500); // full right
    let travelled = 0;
    while (Math.atan2(-j.y, j.x) < (Math.PI * 3) / 8 && travelled < 400) {
      travelled += 1;
      j.move(320, 500 - travelled);
    }
    // heading within 22.5° of straight up, at speed (was 49 px)
    expect(travelled).toBeLessThanOrEqual(28);
    expect(j.magnitude).toBeGreaterThan(0.9);
  });

  it('the thumb is never further from the origin than the max radius, whatever it does', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(200, 500);
    expect([j.originX, j.originY]).toEqual([200, 500]); // exactly where it landed
    let x = 200;
    let y = 500;
    for (let i = 0; i < 2000; i++) {
      x += Math.sin(i * 1.7) * 40;
      y += Math.cos(i * 2.3) * 40;
      j.move(x, y);
      expect(Math.hypot(j.thumbX - j.originX, j.thumbY - j.originY)).toBeLessThanOrEqual(j.tuning.followRadius + 1e-6);
    }
  });

  it('full deflection is drawn at the rim at every sensitivity', () => {
    for (const s of [JOYSTICK.sensitivityMin, 1, JOYSTICK.sensitivityMax]) {
      const t = joystickTuning(s);
      const ring = JOYSTICK.minVisualRadius;
      const m = knobMagnification(ring, t);
      expect(m).toBeGreaterThanOrEqual(1);
      expect(t.followRadius * m).toBeGreaterThanOrEqual(ring * JOYSTICK.knobReach - 1e-9);
      expect(t.followRadius * m).toBeLessThan(ring); // never flies off the ring
    }
  });

  it('never drifts or flips from sub-dead-zone jitter', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(100, 100);
    for (let i = 0; i < 200; i++) {
      j.move(100 + Math.sin(i) * 2.5, 100 + Math.cos(i * 1.3) * 2.5);
      expect(j.magnitude).toBe(0);
    }
    expect(j.originX).toBe(100);
    expect(j.originY).toBe(100);
  });

  it('release / cancel clears everything; moves after release are ignored', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(10, 10);
    j.move(60, 10);
    j.end();
    expect(j.active).toBe(false);
    expect(j.magnitude).toBe(0);
    j.move(200, 200);
    expect(j.magnitude).toBe(0);
    j.move(Number.NaN, 5);
    expect(j.magnitude).toBe(0);
  });

  it('changing sensitivity mid-drag keeps direction', () => {
    const j = new JoystickModel(joystickTuning(1));
    j.start(0, 0);
    j.move(9, 0);
    const before = j.x;
    j.setTuning(joystickTuning(JOYSTICK.sensitivityMax));
    expect(j.x).toBeGreaterThan(before);
    expect(j.y).toBeCloseTo(0, 9);
  });
});

describe('leader velocity response', () => {
  /** Seconds until a step response from rest reaches 90% of the target speed. */
  function riseTime(hz: number): number {
    const dt = 1 / hz;
    let v = { x: 0, y: 0 };
    const target = { x: PLAYER.speed, y: 0 };
    let t = 0;
    while (v.x < 0.9 * PLAYER.speed && t < 2) {
      v = approachVelocity(v, target, dt, PLAYER.accel, PLAYER.brake);
      t += dt;
    }
    return t;
  }
  function stopTime(hz: number): number {
    const dt = 1 / hz;
    let v = { x: PLAYER.speed, y: 0 };
    let t = 0;
    while (v.x > 0.1 * PLAYER.speed && t < 2) {
      v = approachVelocity(v, { x: 0, y: 0 }, dt, PLAYER.accel, PLAYER.brake);
      t += dt;
    }
    return t;
  }

  it('reaches 90% of requested velocity in roughly 100 ms', () => {
    expect(timeToFraction(PLAYER.accel, 0.9)).toBeGreaterThan(0.085);
    expect(timeToFraction(PLAYER.accel, 0.9)).toBeLessThan(0.115);
  });

  it('behaves the same at 30 / 60 / 120 Hz (within one frame of quantisation)', () => {
    const ideal = timeToFraction(PLAYER.accel, 0.9);
    for (const hz of [30, 60, 120]) {
      const r = riseTime(hz);
      expect(r).toBeGreaterThanOrEqual(ideal - 1e-9);
      expect(r).toBeLessThanOrEqual(ideal + 1 / hz + 1e-9);
    }
    // identical velocity after the same elapsed time regardless of step size
    const after = (hz: number) => {
      let v = { x: 0, y: 0 };
      for (let i = 0; i < hz / 10; i++) v = approachVelocity(v, { x: PLAYER.speed, y: 0 }, 1 / hz, PLAYER.accel, PLAYER.brake);
      return v.x;
    };
    expect(after(30)).toBeCloseTo(after(120), 6);
    expect(after(60)).toBeCloseTo(after(120), 6);
  });

  it('stops promptly (faster than it accelerates) and never overshoots', () => {
    for (const hz of [30, 60, 120]) {
      expect(stopTime(hz)).toBeLessThanOrEqual(timeToFraction(PLAYER.brake, 0.9) + 1 / hz + 1e-9);
      expect(stopTime(hz)).toBeLessThan(riseTime(hz) + 1e-9);
    }
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 600; i++) {
      v = approachVelocity(v, { x: PLAYER.speed, y: 0 }, 1 / 60, PLAYER.accel, PLAYER.brake);
      expect(v.x).toBeLessThanOrEqual(PLAYER.speed + 1e-9);
    }
    expect(v.x).toBeCloseTo(PLAYER.speed, 6); // top speed unchanged
  });

  it('reverses through zero without a dead spot', () => {
    let v = { x: PLAYER.speed, y: 0 };
    let t = 0;
    while (v.x > -0.9 * PLAYER.speed && t < 2) {
      v = approachVelocity(v, { x: -PLAYER.speed, y: 0 }, 1 / 120, PLAYER.accel, PLAYER.brake);
      t += 1 / 120;
    }
    expect(t).toBeLessThan(0.16);
  });

  it('zero or negative dt changes nothing', () => {
    const v = approachVelocity({ x: 5, y: 5 }, { x: 100, y: 0 }, 0, PLAYER.accel, PLAYER.brake);
    expect(v).toEqual({ x: 5, y: 5 });
  });
});
