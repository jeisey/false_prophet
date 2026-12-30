/**
 * WINTERSTORM kit — the shared vocabulary of the holiday set. Five winter
 * legends, one band: every member gets the same white fur trim, icicles where
 * metal spikes would normally go, snow settled on whatever is flat enough to
 * hold it, and the six-point snowflake sigil somewhere on the costume.
 *
 * `k` scales ink widths (1 for sprites, ~0.5 for portraits), as elsewhere.
 */
import { PAL, blob, circle, ellipse, fillStroke, line, linGrad, poly, rng, stroke, withAlpha, withGlow, type Ctx } from '../../paint';
import type { Pt } from '../kit';

export const SNOW = '#f4fbff';
export const SNOW_SHADE = '#9fbcd8';
export const ICE = '#a4e2ff';
export const ICE_DEEP = '#3f86cc';
export const GOLD = '#eab63c';
export const GOLD_DARK = '#8a5a14';
export const CANDY = '#d3142b';
export const PINE = '#1c6b3a';
export const BERRY = '#ff2f45';

/** Point at distance `t` (0..1) between two points. */
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ------------------------------------------------------------------- sigil

/** The set's six-point snowflake. Small ones drop their inner barbs. */
export function snowflake(ctx: Ctx, x: number, y: number, r: number, color: string, lw: number, rot = 0, ink = 1.1): void {
  const arms = () => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / 3;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ctx.moveTo(x, y);
      ctx.lineTo(x + c * r, y + s * r);
      if (r < 2) continue;
      for (const [t, len] of r >= 4.5 ? [[0.42, 0.26], [0.7, 0.34]] : [[0.6, 0.38]]) {
        for (const side of [-1, 1]) {
          const b = a + side * 0.95;
          ctx.moveTo(x + c * r * t, y + s * r * t);
          ctx.lineTo(x + c * r * t + Math.cos(b) * r * len, y + s * r * t + Math.sin(b) * r * len);
        }
      }
    }
  };
  if (ink > 0) {
    arms();
    stroke(ctx, PAL.ink, lw + ink);
  }
  arms();
  stroke(ctx, color, lw);
}

/** Attack-frame flourish: a flaring sigil with loose flakes thrown off it. */
export function frostBurst(ctx: Ctx, x: number, y: number, r: number, glow: string, seed = 5): void {
  const rand = rng(seed);
  withGlow(ctx, glow, 6, () => {
    snowflake(ctx, x, y, r, SNOW, 0.9, 0.2, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rand();
      const d = r * (1.15 + rand() * 0.6);
      circle(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.45 + rand() * 0.55);
      ctx.fillStyle = SNOW;
      ctx.fill();
    }
  });
}

// --------------------------------------------------------------- fur + snow

/** Fluffy trim of width `w` along a polyline. */
export function fur(ctx: Ctx, pts: number[], w: number, k = 1, seed = 3, lit = SNOW, dark = SNOW_SHADE): void {
  const rand = rng(seed);
  const tufts: [number, number, number][] = [];
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const len = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
    const n = Math.max(1, Math.round(len / (w * 0.46)));
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = j / n;
      tufts.push([mix(pts[i], pts[i + 2], t) + (rand() - 0.5) * w * 0.18, mix(pts[i + 1], pts[i + 3], t) + (rand() - 0.5) * w * 0.18, (w / 2) * (0.84 + rand() * 0.34)]);
    }
  }
  const pass = (color: string, grow: number, scale: number, dx: number, dy: number) => {
    ctx.beginPath();
    for (const [x, y, r] of tufts) {
      const rr = Math.max(0.2, r * scale + grow);
      ctx.moveTo(x + dx + rr, y + dy);
      ctx.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
    }
    ctx.fillStyle = color;
    ctx.fill();
  };
  pass(PAL.ink, 0.95 * k, 1, 0, 0);
  pass(dark, 0, 1, 0, 0);
  pass(lit, 0, 0.76, w * 0.05, -w * 0.11);
  // a few combed hairs so big trims do not read as cotton balls
  if (w >= 4) {
    for (let i = 0; i < tufts.length; i += 2) {
      const [x, y, r] = tufts[i];
      line(ctx, x - r * 0.2, y + r * 0.1, x + r * 0.15, y + r * 0.62, withAlpha(dark, 0.85), 0.35 * k + 0.15);
    }
  }
}

/** Fur band across a limb at fraction `t` of the segment a -> b. */
export function furCuff(ctx: Ctx, a: Pt, b: Pt, t: number, span: number, w: number, seed = 7): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / len) * (span / 2);
  const ny = ((b[0] - a[0]) / len) * (span / 2);
  const x = mix(a[0], b[0], t);
  const y = mix(a[1], b[1], t);
  fur(ctx, [x - nx, y - ny, x + nx, y + ny], w, 0.9, seed);
}

/** Snow settled along an edge: lumpy on top, sagging a little underneath. */
export function snowCap(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, h: number, k = 1, seed = 11): void {
  const rand = rng(seed);
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (h * 1.7)));
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= n; i++) {
    const m = (i - 0.5) / n;
    const t = i / n;
    ctx.quadraticCurveTo(mix(x0, x1, m), mix(y0, y1, m) - h * (1.35 + rand() * 0.6), mix(x0, x1, t), mix(y0, y1, t) - (i === n ? 0 : h * 0.62));
  }
  for (let i = n; i >= 1; i--) {
    const m = (i - 0.5) / n;
    const t = (i - 1) / n;
    ctx.quadraticCurveTo(mix(x0, x1, m), mix(y0, y1, m) + h * (0.35 + rand() * 0.95), mix(x0, x1, t), mix(y0, y1, t));
  }
  ctx.closePath();
  fillStroke(ctx, linGrad(ctx, 0, Math.min(y0, y1) - h, 0, Math.max(y0, y1) + h * 0.8, [[0, '#ffffff'], [0.55, SNOW], [1, SNOW_SHADE]]), 0.95 * k);
}

// --------------------------------------------------------------------- ice

/** One icicle hanging from (x, y) along `dir` (default straight down). */
export function icicle(ctx: Ctx, x: number, y: number, len: number, w: number, k = 1, dir: Pt = [0, 1]): void {
  const nx = -dir[1] * (w / 2);
  const ny = dir[0] * (w / 2);
  const tx = x + dir[0] * len;
  const ty = y + dir[1] * len;
  ctx.beginPath();
  ctx.moveTo(x - nx, y - ny);
  ctx.quadraticCurveTo(x + dir[0] * len * 0.45 - nx * 0.75, y + dir[1] * len * 0.45 - ny * 0.75, tx, ty);
  ctx.quadraticCurveTo(x + dir[0] * len * 0.45 + nx * 0.75, y + dir[1] * len * 0.45 + ny * 0.75, x + nx, y + ny);
  ctx.closePath();
  fillStroke(ctx, linGrad(ctx, x, y, tx, ty, [[0, SNOW], [0.5, ICE], [1, '#e8faff']]), 0.8 * k);
  line(ctx, x + dir[0] * len * 0.1, y + dir[1] * len * 0.1, x + dir[0] * len * 0.62, y + dir[1] * len * 0.62, withAlpha('#ffffff', 0.9), Math.min(0.5, w * 0.18));
}

/** A row of `n` uneven icicles hanging from an edge. */
export function icicleRow(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, n: number, len: number, k = 1, seed = 17): void {
  const rand = rng(seed);
  const w = (Math.hypot(x1 - x0, y1 - y0) / n) * 0.94;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    icicle(ctx, mix(x0, x1, t), mix(y0, y1, t), len * (0.55 + rand() * 0.6), w, k);
  }
}

/**
 * Faceted ice shard from a base centre to its tip: a lit face, a shadow face
 * and a bright ridge. `root` tints the base (the member's accent).
 */
export function shard(ctx: Ctx, bx: number, by: number, tx: number, ty: number, w: number, root: string, k = 1): void {
  const len = Math.hypot(tx - bx, ty - by) || 1;
  const nx = (-(ty - by) / len) * (w / 2);
  const ny = ((tx - bx) / len) * (w / 2);
  const sx = mix(bx, tx, 0.62);
  const sy = mix(by, ty, 0.62);
  const outline = [bx - nx, by - ny, sx - nx * 0.8, sy - ny * 0.8, tx, ty, sx + nx * 0.8, sy + ny * 0.8, bx + nx, by + ny];
  poly(ctx, outline);
  fillStroke(ctx, linGrad(ctx, bx, by, tx, ty, [[0, root], [0.4, ICE], [1, '#ffffff']]), 1.2 * k);
  // shadow face: whichever long side points left / down
  const s = nx - ny * 0.3 < 0 ? 1 : -1;
  poly(ctx, [bx, by, sx, sy, tx, ty, sx + s * nx * 0.8, sy + s * ny * 0.8, bx + s * nx, by + s * ny]);
  ctx.fillStyle = withAlpha('#1c3f8f', 0.34);
  ctx.fill();
  line(ctx, bx, by, mix(bx, tx, 0.94), mix(by, ty, 0.94), withAlpha('#ffffff', 0.85), 0.45 * k + 0.1);
}

// --------------------------------------------------------- holiday hardware

/** Candy-cane rod: strokes whatever path `trace` lays down. */
export function candy(ctx: Ctx, trace: () => void, lw: number, stripe: number, k = 1): void {
  ctx.save();
  trace();
  stroke(ctx, PAL.ink, lw + 1.5 * k);
  trace();
  stroke(ctx, SNOW, lw);
  ctx.setLineDash([stripe, stripe]);
  trace();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = CANDY;
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.restore();
}

/** Glowing fairy light. */
export function bulb(ctx: Ctx, x: number, y: number, r: number, color: string, k = 1): void {
  withGlow(ctx, color, 5, () => {
    circle(ctx, x, y, r);
    fillStroke(ctx, color, 0.6 * k);
  });
  circle(ctx, x + r * 0.25, y - r * 0.3, r * 0.38);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

/** Sleigh bell. */
export function bell(ctx: Ctx, x: number, y: number, r: number, k = 1): void {
  circle(ctx, x, y, r);
  fillStroke(ctx, linGrad(ctx, x - r, y - r, x + r, y + r, [[0, '#ffe9a6'], [0.45, GOLD], [1, GOLD_DARK]]), 0.9 * k);
  line(ctx, x - r * 0.62, y + r * 0.22, x + r * 0.62, y + r * 0.22, PAL.ink, 0.45 * k + 0.1);
  line(ctx, x, y + r * 0.22, x, y + r * 0.72, PAL.ink, 0.4 * k + 0.1);
}

const LEAF = [0, 0, 1.3, -1.7, 2.3, -1, 3.6, -2.2, 4.5, -1.1, 6.8, -0.6, 4.7, 0.7, 3.7, 1.9, 2.4, 0.8, 1.2, 1.4];

/** Holly sprig: two leaves and three berries, `s` = leaf length / 6.8. */
export function holly(ctx: Ctx, x: number, y: number, s: number, k = 1, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  for (const [a, c] of [[Math.PI + 0.35, '#14532d'], [-0.35, PINE]] as const) {
    ctx.save();
    ctx.rotate(a);
    poly(ctx, LEAF);
    fillStroke(ctx, c, (0.8 * k) / s);
    line(ctx, 0.6, 0, 5.4, -0.4, withAlpha('#b8f5c8', 0.7), 0.35);
    ctx.restore();
  }
  for (const [bx, by] of [[-1.1, -0.7], [1.1, -0.8], [0, 0.9]]) {
    circle(ctx, bx, by, 1.15);
    fillStroke(ctx, BERRY, (0.6 * k) / s);
    circle(ctx, bx + 0.3, by - 0.35, 0.35);
    ctx.fillStyle = '#ffd9de';
    ctx.fill();
  }
  ctx.restore();
}

/** Five-point star path centred on (x, y). */
export function starPts(x: number, y: number, R: number, r: number, rot = 0): number[] {
  const pts: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5;
    const d = i % 2 ? r : R;
    pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  return pts;
}

/**
 * Wind-whipped ribbon (scarf tails): starts at (x, y), runs `len` along
 * `angle`, rippling with `phase`. Alternate bands take the two colors.
 */
export function ribbon(ctx: Ctx, x: number, y: number, len: number, angle: number, w: number, phase: number, a: string, b: string, k = 1): void {
  const N = 9;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const up: Pt[] = [];
  const lo: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const wave = Math.sin(t * 5.2 + phase) * 2.6 * t;
    const px = x + c * len * t - s * wave;
    const py = y + s * len * t + c * wave;
    const half = (w / 2) * (0.75 + t * 0.45);
    up.push([px + s * half, py - c * half]);
    lo.push([px - s * half, py + c * half]);
  }
  // fringe
  for (let i = 0; i < 4; i++) {
    const f = (i + 0.5) / 4;
    const fx = mix(up[N][0], lo[N][0], f);
    const fy = mix(up[N][1], lo[N][1], f);
    line(ctx, fx, fy, fx + c * 3, fy + s * 3, PAL.ink, 1.5 * k);
    line(ctx, fx, fy, fx + c * 2.8, fy + s * 2.8, b, 0.7 * k);
  }
  poly(ctx, [...up.flat(), ...lo.reverse().flat()]);
  fillStroke(ctx, a, 1.5 * k);
  lo.reverse();
  ctx.fillStyle = b;
  for (let i = 2; i < N; i += 3) {
    poly(ctx, [...up[i], ...up[i + 1], ...lo[i + 1], ...lo[i]]);
    ctx.fill();
  }
}

// --------------------------------------------------------------- portraits

/** Behind the bust: drifting sigils and snow blowing across the stage light. */
export function blizzard(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  for (const [x, y, r, rot, a] of [[0.13, 0.27, 0.12, 0.2, 0.42], [0.9, 0.16, 0.1, 0.5, 0.36], [0.94, 0.5, 0.075, 0.1, 0.32], [0.05, 0.5, 0.06, 0.4, 0.28]]) {
    snowflake(ctx, w * x, h * y, w * r, withAlpha(SNOW, a), w * 0.013, rot, 0);
  }
  const rand = rng(97);
  for (let i = 0; i < 46; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.5 + rand() * 1.1;
    line(ctx, x, y, x - r * 2.2, y + r * 1.5, withAlpha(SNOW, 0.25 + rand() * 0.45), r);
  }
  ctx.restore();
}

/** In front of the bust: a few near flakes and a drift along the bottom edge. */
export function drift(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  for (const [x, y, r, a] of [[0.05, 0.12, 2.4, 0.8], [0.9, 0.32, 2, 0.75], [0.09, 0.62, 1.9, 0.7], [0.95, 0.64, 2.6, 0.8], [0.76, 0.06, 1.6, 0.7], [0.26, 0.07, 1.6, 0.65]]) {
    ellipse(ctx, x * w, y * h, r * 1.15, r, -0.5);
    ctx.fillStyle = withAlpha(SNOW, a);
    ctx.fill();
  }
  blob(ctx, [-8, h + 14, -8, h - 6, w * 0.14, h - 7, w * 0.34, h + 1, w * 0.56, h - 2, w * 0.76, h + 1, w * 0.92, h - 7, w + 8, h - 6, w + 8, h + 14]);
  fillStroke(ctx, linGrad(ctx, 0, h - 8, 0, h, [[0, '#ffffff'], [1, SNOW_SHADE]]), 1.6);
  ctx.restore();
}
