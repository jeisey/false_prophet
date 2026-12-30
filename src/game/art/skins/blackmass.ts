/**
 * BLACK MASS NYX — layered ceremonial robe (pointed hem, overskirt, tabard,
 * shoulder mantle, standing collar, bell sleeves), a spiked iron halo behind
 * the head, and a crozier microphone stand whose mic head is a glowing censer
 * swinging on chains.
 */
import { BUILDS, drawArm, drawFace, drawHairBack, drawHairFront, drawLeg, type Build, type Pose } from '../characters';
import { PAL, blob, circle, fillStroke, halftone, line, poly, shade, stroke, withAlpha, withGlow, type Ctx } from '../paint';
import { CX, GROUND, bustPath, elbowOf, fxOf, rod, stance, type Pt, type ThemedLook } from './kit';

const fx = fxOf('vocals', 'blackmass');
const ROBE = '#130a15';
const SKIRT = '#1d0e21';
const TABARD = '#2a1230';
const MANTLE = '#241027';
const METAL = '#bdb7cf';
const IRON = '#948da8';

const build = (): Build => ({ ...BUILDS.vocals, jacket: ROBE, pants: ROBE });

// ------------------------------------------------------------------- head

function halo(ctx: Ctx, k: number): void {
  const hx = 0.5;
  const hy = -4;
  const R = 12.2;
  withGlow(ctx, fx.p, 6, () => {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.36;
      const len = i % 2 === 1 ? 6.4 : 3.6;
      const c = Math.cos(a);
      const s = Math.sin(a);
      poly(ctx, [hx + c * (R + 0.2) - s * 1.4, hy + s * (R + 0.2) + c * 1.4, hx + c * (R + len), hy + s * (R + len), hx + c * (R + 0.2) + s * 1.4, hy + s * (R + 0.2) - c * 1.4]);
      fillStroke(ctx, METAL, 0.9 * k + 0.2);
    }
    circle(ctx, hx, hy, R);
    stroke(ctx, PAL.ink, 2.6 * k + 1);
  });
  circle(ctx, hx, hy, R);
  stroke(ctx, METAL, 1.5 * k + 0.3);
  ctx.beginPath();
  ctx.arc(hx, hy, R, -1.35, 0.35);
  stroke(ctx, fx.s, 0.6 * k + 0.2);
}

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  drawFace(ctx, 'vocals', b, k, detail, strum, { glow: fx.p });
  drawHairFront(ctx, 'vocals', k, detail);
  // circlet with a drop gem over the bangs
  line(ctx, -8, -6.4, 9.2, -7, withAlpha(METAL, 0.9), 0.5 * k + 0.2);
  withGlow(ctx, fx.p, 3, () => {
    poly(ctx, [1, -7.6, 2.1, -6, 1, -3.9, -0.1, -6]);
    fillStroke(ctx, fx.s, 0.4 * k);
  });
}

// ---------------------------------------------------------- crozier censer

/**
 * Stand from `base` up to `top`, curling into a crook from which the censer
 * mic hangs. `swing` is the censer's angle from straight down (+ = outward).
 */
function crozier(ctx: Ctx, base: Pt, top: Pt, swing: number, k = 1, smoke = 1): void {
  const len = Math.hypot(top[0] - base[0], top[1] - base[1]) || 1;
  const u: Pt = [(top[0] - base[0]) / len, (top[1] - base[1]) / len];
  const n: Pt = [-u[1], u[0]];
  // spiked foot
  poly(ctx, [base[0] - n[0] * 3.6, base[1] - n[1] * 3.6, base[0] + u[0] * 4.5, base[1] + u[1] * 4.5, base[0] + n[0] * 3.6, base[1] + n[1] * 3.6]);
  fillStroke(ctx, IRON, 1.1 * k);
  rod(ctx, base[0], base[1], top[0], top[1], IRON, 1.3 * k + 0.1);
  for (const t of [0.4, 0.68]) {
    circle(ctx, base[0] + (top[0] - base[0]) * t, base[1] + (top[1] - base[1]) * t, 1.5);
    fillStroke(ctx, METAL, 0.8 * k);
  }
  // crook
  const r = 4.6;
  const C: Pt = [top[0] + n[0] * r, top[1] + n[1] * r];
  const a0 = Math.atan2(-n[1], -n[0]);
  const a1 = a0 + Math.PI + 0.9;
  for (const da of [0.75, 1.55, 2.35]) {
    const c = Math.cos(a0 + da);
    const s = Math.sin(a0 + da);
    rod(ctx, C[0] + c * r, C[1] + s * r, C[0] + c * (r + 2.8), C[1] + s * (r + 2.8), METAL, 0.7 * k);
  }
  for (const [c, lw] of [[PAL.ink, 1.3 * k + 1.5], [IRON, 1.3 * k + 0.1]] as const) {
    ctx.beginPath();
    ctx.arc(C[0], C[1], r, a0, a1);
    stroke(ctx, c, lw);
  }
  const E: Pt = [C[0] + Math.cos(a1) * r, C[1] + Math.sin(a1) * r];
  // censer on three chains
  const d: Pt = [Math.sin(swing), Math.cos(swing)];
  const p: Pt = [d[1], -d[0]];
  const P: Pt = [E[0] + d[0] * 8, E[1] + d[1] * 8];
  for (const off of [-2.3, 0, 2.3]) {
    line(ctx, E[0], E[1], P[0] - d[0] * 2.6 + p[0] * off, P[1] - d[1] * 2.6 + p[1] * off, withAlpha(PAL.chrome, 0.95), 0.5 * k + 0.1);
  }
  circle(ctx, E[0], E[1], 1);
  fillStroke(ctx, METAL, 0.6 * k);
  // incense smoke
  if (smoke > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [dxs, a] of [[0, 0.55], [2.2, 0.32]] as const) {
      ctx.beginPath();
      ctx.moveTo(P[0] + dxs, P[1] - 5);
      ctx.bezierCurveTo(P[0] + dxs - 4, P[1] - 9, P[0] + dxs + 4, P[1] - 12, P[0] + dxs - 1, P[1] - 12 - 6 * smoke);
      ctx.strokeStyle = withAlpha(fx.s, a);
      ctx.lineWidth = 0.9 * k;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(P[0], P[1]);
  ctx.rotate(-swing);
  withGlow(ctx, fx.p, 8, () => {
    blob(ctx, [-3.3, -0.6, -2.1, -3.2, 2.1, -3.2, 3.3, -0.6, 2.3, 2.6, 0, 3.9, -2.3, 2.6]);
    fillStroke(ctx, '#2c2533', 1.1 * k);
  });
  poly(ctx, [-2.2, -2.7, 0, -6, 2.2, -2.7]);
  fillStroke(ctx, IRON, 0.9 * k);
  withGlow(ctx, fx.p, 4, () => {
    ctx.fillStyle = fx.p;
    for (const x of [-1.7, 0, 1.7]) ctx.fillRect(x - 0.5, -1.4, 1, 2.8);
  });
  ctx.fillStyle = fx.s;
  ctx.fillRect(-0.3, -0.9, 0.6, 1.6);
  line(ctx, -2.8, -2, 2.8, -2, METAL, 0.5 * k + 0.1);
  circle(ctx, 0, 4.6, 0.9);
  fillStroke(ctx, METAL, 0.5 * k);
  ctx.restore();
}

// ----------------------------------------------------------------- sprite

function sprite(ctx: Ctx, pose: Pose): void {
  const b = build();
  const cx = CX;
  const sy = b.shoulderY + pose.bob;
  const hy = b.hipY + pose.bob;
  const hdY = b.headY + pose.bob;
  const atk = pose.strum > 0.5;
  const { front, back } = stance(pose);
  const { sw, hw } = b;
  const sway = pose.run ? Math.sin(pose.phase) * 1.6 : 0;
  const tilt = atk ? -0.25 : 0;

  drawLeg(ctx, cx - hw / 4, hy, back[0], back[1], b.legW, shade(b.pants, -0.25), b.boots, fx.p);
  drawLeg(ctx, cx + hw / 4, hy, front[0], front[1], b.legW, b.pants, b.boots, fx.p);

  // iron halo, then the long hair over it
  ctx.save();
  ctx.translate(cx + 1, hdY);
  ctx.save();
  ctx.rotate(tilt);
  halo(ctx, 1);
  ctx.restore();
  drawHairBack(ctx, 'vocals', 1);
  ctx.restore();

  // under-robe to the floor with a pointed hem
  const robe = [cx - sw / 2, sy, cx + sw / 2, sy, cx + hw / 2, hy, cx + 17.5 + sway, 80.5, cx + 11 + sway, 78.5, cx + 6 + sway, 82, cx + 0.5 + sway, 78.5, cx - 5.5 + sway, 82, cx - 11 + sway, 78.5, cx - 17.5 + sway, 80.5, cx - hw / 2, hy];
  poly(ctx, robe);
  fillStroke(ctx, ROBE, 1.8);
  ctx.save();
  poly(ctx, robe);
  ctx.clip();
  for (let i = 0; i < 7; i++) line(ctx, cx - 12 + i * 4.2, hy, cx - 17 + i * 5.8 + sway, 82, withAlpha(fx.p, 0.2), 1);
  ctx.restore();
  for (const [x1, y1, x2, y2] of [[cx + 17.5, 80.5, cx + 11, 78.5], [cx + 11, 78.5, cx + 6, 82], [cx + 6, 82, cx + 0.5, 78.5]]) {
    line(ctx, x1 + sway, y1 - 0.9, x2 + sway, y2 - 0.9, withAlpha(fx.s, 0.55), 0.6);
  }
  // overskirt with a handkerchief hem
  const skirt = [cx - hw / 2 - 1, hy - 1, cx + hw / 2 + 1, hy - 1, cx + 12.5 + sway * 0.6, hy + 12, cx + 8.5 + sway * 0.6, hy + 9.5, cx + 6 + sway * 0.6, hy + 15, cx - 5 + sway * 0.6, hy + 15, cx - 7.5 + sway * 0.6, hy + 9.5, cx - 11.5 + sway * 0.6, hy + 12];
  poly(ctx, skirt);
  fillStroke(ctx, SKIRT, 1.4);
  poly(ctx, [cx + hw / 2 + 1, hy - 1, cx + 12.5 + sway * 0.6, hy + 12, cx + 8.5 + sway * 0.6, hy + 9.5, cx + 6 + sway * 0.6, hy + 15], false);
  stroke(ctx, withAlpha(fx.p, 0.75), 0.8);
  // tabard with a sigil chain
  poly(ctx, [cx - 4.5, sy + 1, cx + 5.5, sy + 1, cx + 6, hy + 13, cx + 0.5 + sway * 0.4, hy + 20, cx - 5, hy + 13]);
  fillStroke(ctx, TABARD, 1.3);
  poly(ctx, [cx + 5.5, sy + 1, cx + 6, hy + 13, cx + 0.5 + sway * 0.4, hy + 20], false);
  stroke(ctx, withAlpha(fx.s, 0.6), 0.6);
  withGlow(ctx, fx.p, 3, () => {
    for (const yy of [sy + 13, hy - 1, hy + 8]) {
      poly(ctx, [cx + 0.5, yy - 2.6, cx + 2.2, yy, cx + 0.5, yy + 2.6, cx - 1.2, yy]);
      ctx.fillStyle = fx.p;
      ctx.fill();
    }
  });
  line(ctx, cx + 0.5, sy + 13, cx + 0.5, hy + 12, withAlpha(fx.p, 0.6), 0.5);
  // chain girdle
  ctx.beginPath();
  ctx.moveTo(cx - hw / 2, hy - 1);
  ctx.quadraticCurveTo(cx, hy + 4, cx + hw / 2 + 1, hy - 2);
  stroke(ctx, METAL, 0.9);

  // standing collar wings (over the hair, behind the face)
  for (const side of [-1, 1]) {
    poly(ctx, [cx + 1 + side * 3, sy + 0.5, cx + 1 + side * 9.5, sy - 2, cx + 1 + side * 11.5, sy - 13, cx + 1 + side * 6, sy - 5.5]);
    fillStroke(ctx, TABARD, 1.2);
  }
  line(ctx, cx + 10.5, sy - 2, cx + 12.5, sy - 13, withAlpha(fx.s, 0.8), 0.7);

  // neck + choker
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);
  line(ctx, cx - 3, sy - 2.5, cx + 4, sy - 2.5, fx.p, 1.3);

  // pointed shoulder mantle
  const mantle = [cx - 3.5, sy - 2, cx - sw / 2 - 4, sy + 0.5, cx - sw / 2 - 6.5, sy + 9.5, cx - sw / 2 - 1, sy + 7, cx - 4, sy + 10.5, cx + 0.5, sy + 6, cx + 5, sy + 10.5, cx + sw / 2 + 1, sy + 7, cx + sw / 2 + 6.5, sy + 9.5, cx + sw / 2 + 4, sy + 0.5, cx + 4.5, sy - 2, cx + 0.5, sy + 1];
  poly(ctx, mantle);
  fillStroke(ctx, MANTLE, 1.5);
  ctx.save();
  poly(ctx, mantle);
  ctx.clip();
  halftone(ctx, cx - sw / 2 - 7, sy - 2, sw / 2 + 7, 14, withAlpha('#000000', 0.45), 1.8, (px) => (cx - px) / (sw / 2 + 4));
  ctx.restore();
  poly(ctx, [cx + 0.5, sy + 6, cx + 5, sy + 10.5, cx + sw / 2 + 1, sy + 7, cx + sw / 2 + 6.5, sy + 9.5, cx + sw / 2 + 4, sy + 0.5], false);
  stroke(ctx, withAlpha(fx.s, 0.85), 0.8);
  poly(ctx, [cx - sw / 2 - 6.5, sy + 9.5, cx - sw / 2 - 1, sy + 7, cx - 4, sy + 10.5, cx + 0.5, sy + 6], false);
  stroke(ctx, withAlpha(fx.s, 0.4), 0.7);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  ctx.rotate(tilt);
  headFront(ctx, b, 1, false, pose.strum);
  ctx.restore();

  // crozier stand, held like a staff
  const top: Pt = atk ? [cx + 12.5, hdY + 5] : [cx + 10, hdY + 3];
  const base: Pt = atk ? [cx + 25, GROUND - 4] : [cx + 16, GROUND];
  const swing = atk ? 0.95 : pose.run ? Math.sin(pose.phase) * 0.4 : pose.bob > 0 ? 0.08 : -0.05;
  crozier(ctx, base, top, swing, 1, atk ? 1.4 : 1);
  const along = (dist: number): Pt => {
    const len = Math.hypot(top[0] - base[0], top[1] - base[1]);
    return [top[0] + ((base[0] - top[0]) / len) * dist, top[1] + ((base[1] - top[1]) / len) * dist];
  };
  const hFront: Pt = atk ? along(9) : along(sy + 10 - top[1]);
  const hBack: Pt = atk ? [cx - 7, sy - 4] : along(4.5);
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 2];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 2];
  // bell sleeves hang from the forearms
  const sleeve = (sh: Pt, h: Pt, bend: number, drop: number, lit: boolean) => {
    const e = elbowOf(sh[0], sh[1], h[0], h[1], bend);
    const mx = (sh[0] + e[0]) / 2;
    const my = (sh[1] + e[1]) / 2;
    const tipX = (e[0] + h[0]) / 2 + bend * 1.5;
    const tipY = Math.max(e[1], h[1]) + drop;
    poly(ctx, [mx, my, e[0], e[1] - 1, h[0], h[1], h[0] + 0.5, h[1] + 3, tipX, tipY, mx - bend, my + 4]);
    fillStroke(ctx, lit ? TABARD : shade(TABARD, -0.3), 1.3);
    line(ctx, h[0] + 0.5, h[1] + 3, tipX, tipY, withAlpha(fx.s, lit ? 0.75 : 0.4), 0.7);
  };
  sleeve(shL, hBack, -1, atk ? 9 : 11, false);
  drawArm(ctx, shL[0], shL[1], hBack[0], hBack[1], 4, shade(TABARD, -0.3), shade(TABARD, -0.2), b.skin, -1);
  sleeve(shR, hFront, 1, 11, true);
  drawArm(ctx, shR[0], shR[1], hFront[0], hFront[1], 4, TABARD, TABARD, b.skin, 1);
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 19.5;
  halo(ctx, 0.5);
  drawHairBack(ctx, 'vocals', 0.5);
  // standing collar wings
  for (const side of [-1, 1]) {
    poly(ctx, [side * 3, bt + 3, side * 12, bt + 1, side * 14.5, bt - 13, side * 7, bt - 3]);
    fillStroke(ctx, TABARD, 0.9);
  }
  line(ctx, 12, bt + 1, 14.5, bt - 13, withAlpha(fx.s, 0.85), 0.5);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, ROBE, 1.1);
  // mantle
  const mantle = [-4, bt + 1, -13, bt + 1.5, -21, bt + 6, -25, bt + 19, -17, bt + 14.5, -11.5, bt + 20, -5.5, bt + 14, 0.5, bt + 19.5, 6.5, bt + 14, 12.5, bt + 20, 18, bt + 14.5, 25, bt + 19, 21, bt + 6, 13, bt + 1.5, 5, bt + 1, 0.5, bt + 5];
  poly(ctx, mantle);
  fillStroke(ctx, MANTLE, 1);
  ctx.save();
  poly(ctx, mantle);
  ctx.clip();
  halftone(ctx, -26, bt, 52, 22, withAlpha('#000000', 0.5), 1.15, (px) => -px / shW + 0.2);
  ctx.restore();
  poly(ctx, [0.5, bt + 19.5, 6.5, bt + 14, 12.5, bt + 20, 18, bt + 14.5, 25, bt + 19, 21, bt + 6, 13, bt + 1.5], false);
  stroke(ctx, withAlpha(fx.s, 0.85), 0.55);
  poly(ctx, [-25, bt + 19, -17, bt + 14.5, -11.5, bt + 20, -5.5, bt + 14, 0.5, bt + 19.5], false);
  stroke(ctx, withAlpha(fx.s, 0.4), 0.5);
  withGlow(ctx, fx.p, 4, () => {
    poly(ctx, [0.5, bt + 7.5, 2.6, bt + 10.5, 0.5, bt + 13.5, -1.6, bt + 10.5]);
    ctx.fillStyle = fx.p;
    ctx.fill();
  });
  // choker
  line(ctx, -4, 9, 4.5, 9, fx.p, 1);
  headFront(ctx, b, 0.5, true, 0);
  // censer swinging from the crozier on the shadow side
  crozier(ctx, [-21.5, bottom + 4], [-21.5, 2.5], 0.12, 0.6, 0.8);
}

export const blackmass: ThemedLook = { member: 'vocals', skin: 'blackmass', sprite, frame: { div: 45, y: 0.52 }, portrait };
