/** Level 2's rules as plain math (no Phaser), so they can be unit tested. */
import type { Vec } from '../../data/map';

export interface RoadPath {
  pts: Vec[];
  /** Cumulative length at each point. */
  at: number[];
  length: number;
}

export function buildPath(pts: Vec[]): RoadPath {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, length: at[at.length - 1] };
}

/** Point and heading at distance `s` along the road, `lane` units to its right. */
export function pointOnPath(p: RoadPath, s: number, lane = 0): { x: number; y: number; angle: number } {
  const d = Math.max(0, Math.min(p.length, s));
  let i = 1;
  while (i < p.at.length - 1 && p.at[i] < d) i++;
  const [ax, ay] = p.pts[i - 1];
  const [bx, by] = p.pts[i];
  const k = (d - p.at[i - 1]) / (p.at[i] - p.at[i - 1] || 1);
  const angle = Math.atan2(by - ay, bx - ax);
  return { x: ax + (bx - ax) * k - Math.sin(angle) * lane, y: ay + (by - ay) * k + Math.cos(angle) * lane, angle };
}

/** Distance along the road of the point nearest to (x, y), and how far off it is. */
export function nearestOnPath(p: RoadPath, x: number, y: number): { s: number; dist: number } {
  let best = { s: 0, dist: Infinity };
  for (let i = 1; i < p.pts.length; i++) {
    const [ax, ay] = p.pts[i - 1];
    const [bx, by] = p.pts[i];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    const dist = Math.hypot(x - ax - dx * k, y - ay - dy * k);
    if (dist < best.dist) best = { s: p.at[i - 1] + Math.sqrt(l2) * k, dist };
  }
  return best;
}

export type SpinResult = 'cherries' | 'sevens' | 'bells' | 'skulls';

/** Roll a shrine. Low health tilts the reels toward cherries: the House likes repeat customers. */
export function rollSlot(rand: number, hpFrac: number): SpinResult {
  const cherries = hpFrac < 0.45 ? 0.5 : 0.28;
  const rest = 1 - cherries;
  if (rand < cherries) return 'cherries';
  if (rand < cherries + rest * 0.36) return 'sevens';
  if (rand < cherries + rest * 0.7) return 'bells';
  return 'skulls';
}

export type Color = 'red' | 'black';

/** Which color a point stands on: sectors alternate, starting with red at `offset`. */
export function sectorColor(x: number, y: number, offset: number, sectors: number): Color {
  let a = (Math.atan2(y, x) - offset) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return Math.floor((a / (Math.PI * 2)) * sectors) % 2 === 0 ? 'red' : 'black';
}
