/**
 * Shared kit for the themed ("champion") skins: effect colors, pose helpers
 * and a few surface patterns. Paint helpers that only the themed skins need
 * live here rather than in paint.ts.
 *
 * Coordinates: sprite painters work in the same historic rig space as the
 * Original (body centre x=34, ground y=84); portrait painters work in
 * head-local units (head centre at 0,0; ~17 wide x 19 tall).
 */
import type { MemberId } from '../../../data/band';
import { skinDef, type SkinId } from '../../../data/skins';
import type { Pose } from '../characters';
import { PAL, blob, circle, fillStroke, line, numToHex, rng, stroke, type Ctx } from '../paint';

export const CX = 34;
export const GROUND = 84;

export type Pt = [number, number];

export interface ThemedLook {
  member: MemberId;
  skin: SkinId;
  /** Full sprite frame in rig space. */
  sprite(ctx: Ctx, pose: Pose): void;
  /** Portrait framing: head scale is `w / div`, head centre at `h * y`. */
  frame: { div: number; y: number };
  /** Bust + head in head-local units; `bottom` is the lower edge of the cell. */
  portrait(ctx: Ctx, bottom: number): void;
  /** Optional extra portrait layers in cell space, behind / in front of the bust. */
  backdrop?(ctx: Ctx, w: number, h: number): void;
  overlay?(ctx: Ctx, w: number, h: number): void;
}

/** A themed skin's effect accents (from the skin registry, never hard-coded). */
export function fxOf(member: MemberId, skin: SkinId): { p: string; s: string } {
  const { fx } = skinDef(member, skin);
  return { p: numToHex(fx.primary), s: numToHex(fx.secondary) };
}

/** Foot positions for a pose (same gait as the Original). */
export function stance(pose: Pose, wide = false): { front: Pt; back: Pt } {
  if (wide) return { front: [CX + 10, GROUND], back: [CX - 10, GROUND] };
  if (pose.run) {
    const s = Math.sin(pose.phase);
    const c = Math.cos(pose.phase);
    return {
      front: [CX + 3 + s * 9, GROUND - Math.max(0, -c) * 5],
      back: [CX - 3 - s * 9, GROUND - Math.max(0, c) * 5],
    };
  }
  return { front: [CX + 6, GROUND], back: [CX - 6, GROUND] };
}

/** Elbow position `drawArm` uses for a shoulder/hand pair. */
export function elbowOf(sx: number, sy: number, hx: number, hy: number, bend: number): Pt {
  return [(sx + hx) / 2 + 3 * bend, (sy + hy) / 2 + 2];
}

/** A hand, as `drawArm` paints it (used to re-show a hand over armour). */
export function hand(ctx: Ctx, hx: number, hy: number, w: number, complexion: string): void {
  circle(ctx, hx, hy, w * 0.5 + 0.4);
  fillStroke(ctx, complexion, 1.1);
}

/** Band around a forearm between `t0`..`t1` of the way from elbow to hand. */
export function cuff(ctx: Ctx, e: Pt, h: Pt, w: number, color: string, t0 = 0.5, t1 = 0.82): void {
  const ax = e[0] + (h[0] - e[0]) * t0;
  const ay = e[1] + (h[1] - e[1]) * t0;
  const bx = e[0] + (h[0] - e[0]) * t1;
  const by = e[1] + (h[1] - e[1]) * t1;
  ctx.save();
  ctx.lineCap = 'butt';
  for (const [c, lw] of [[PAL.ink, w + 2.2], [color, w + 0.2]] as const) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  ctx.restore();
}

/** Point on the leg curve `drawLeg` paints (t=0 hip, t=1 ankle). */
export function legPoint(hx: number, hy: number, fx: number, fy: number, t: number): Pt {
  const kx = (hx + fx) / 2 + 3;
  const ky = (hy + fy) / 2;
  const u = 1 - t;
  return [u * u * hx + 2 * u * t * kx + t * t * fx, u * u * hy + 2 * u * t * ky + t * t * (fy - 3)];
}

/** Add a closed polygon to the CURRENT path (no beginPath). */
export function addPoly(ctx: Ctx, pts: number[]): void {
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

/**
 * Run `fn` with the given (non-overlapping) polygons masked OUT, so limbs
 * tuck underneath armour / capes that were painted earlier.
 */
export function outside(ctx: Ctx, covers: number[][], fn: () => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-60, -60, 240, 240);
  for (const c of covers) addPoly(ctx, c);
  ctx.clip('evenodd');
  fn();
  ctx.restore();
}

export function stud(ctx: Ctx, x: number, y: number, r = 0.9, color: string = PAL.chrome): void {
  circle(ctx, x, y, r);
  fillStroke(ctx, color, 0.4);
}

/** Leopard rosettes over a rect. Caller fills the base color and clips. */
export function leopard(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number, cell = 3): void {
  const r = rng(seed);
  let row = 0;
  for (let py = y; py < y + h; py += cell, row++) {
    for (let px = x + (row % 2 ? cell / 2 : 0); px < x + w; px += cell) {
      const jx = px + (r() - 0.5) * cell * 0.5;
      const jy = py + (r() - 0.5) * cell * 0.5;
      const rad = cell * (0.24 + r() * 0.1);
      circle(ctx, jx, jy, rad * 0.75);
      ctx.fillStyle = '#a3561a';
      ctx.fill();
      const a0 = r() * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(jx, jy, rad, a0, a0 + Math.PI * 1.35);
      stroke(ctx, '#1a0e08', Math.max(0.45, cell * 0.2));
    }
  }
}

/** Wavy tapered zebra stripes marching along x. Caller clips. */
export function zebra(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, seed: number, gap = 4.6, color = '#0b0a0d'): void {
  const r = rng(seed);
  const ym = (y0 + y1) / 2;
  ctx.fillStyle = color;
  for (let x = x0; x < x1; x += gap) {
    const w = gap * (0.36 + r() * 0.16);
    const lean = (r() - 0.5) * 6;
    const bend = (r() - 0.5) * 7;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + bend, ym, x + lean, y1);
    ctx.lineTo(x + lean + w * 0.35, y1);
    ctx.quadraticCurveTo(x + bend + w * 1.5, ym, x + w, y0);
    ctx.closePath();
    ctx.fill();
  }
}

/** Diagonal hazard stripes over a rect. Caller clips. */
export function hazard(ctx: Ctx, x: number, y: number, w: number, h: number, step: number, a: string, b = '#0d0d0d'): void {
  ctx.fillStyle = a;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = b;
  for (let i = x - h; i < x + w; i += step * 2) {
    ctx.beginPath();
    ctx.moveTo(i, y + h);
    ctx.lineTo(i + step, y + h);
    ctx.lineTo(i + step + h, y);
    ctx.lineTo(i + h, y);
    ctx.closePath();
    ctx.fill();
  }
}

/** Shoulders / bust silhouette for portraits (head-local units). */
export function bustPath(ctx: Ctx, shW: number, bt: number, bottom: number): void {
  blob(ctx, [-shW, bottom, -shW * 0.95, bt + 12, -shW * 0.55, bt + 2, 0, bt + 4, shW * 0.55, bt + 1.5, shW * 0.98, bt + 11, shW, bottom]);
}

/** Short dashes along a segment (stitching, chain links). */
export function dashes(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, lw: number, on: number, off: number): void {
  ctx.save();
  ctx.setLineDash([on, off]);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

/** Ink-outlined rod (stand shafts, poles, wrench handles). */
export function rod(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, lw: number): void {
  line(ctx, x1, y1, x2, y2, PAL.ink, lw + 1.4);
  line(ctx, x1, y1, x2, y2, color, lw);
}
