/**
 * Leader velocity response — pure and frame-rate independent.
 *
 * The old code used `v += (target - v) * min(1, 16·dt)`, which reaches 90% in
 * ~100 ms at 30 Hz but ~134 ms at 120 Hz. This uses the exact exponential
 * form, so 30/60/120 Hz all behave the same, with a faster rate while braking
 * or turning through zero so stops and reversals feel immediate.
 */

export interface Vec2 {
  x: number;
  y: number;
}

/** 1 - e^(-k·dt): the fraction of the remaining gap closed this step. */
export function responseFraction(rate: number, dt: number): number {
  if (!(dt > 0) || !(rate > 0)) return 0;
  return 1 - Math.exp(-rate * dt);
}

/**
 * Move velocity `v` toward `target`. `accel` applies when speeding up along
 * the requested direction; `brake` when the request is slower than the
 * current speed or points against it (stop / reverse).
 */
export function approachVelocity(v: Vec2, target: Vec2, dt: number, accel: number, brake: number): Vec2 {
  const speed2 = v.x * v.x + v.y * v.y;
  const target2 = target.x * target.x + target.y * target.y;
  const opposing = v.x * target.x + v.y * target.y < 0;
  const braking = opposing || target2 < speed2 - 1e-9;
  const a = responseFraction(braking ? brake : accel, dt);
  return { x: v.x + (target.x - v.x) * a, y: v.y + (target.y - v.y) * a };
}

/** Seconds for a step response to reach `fraction` of the target at `rate`. */
export function timeToFraction(rate: number, fraction = 0.9): number {
  return -Math.log(1 - fraction) / rate;
}
