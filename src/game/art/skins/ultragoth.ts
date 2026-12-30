/**
 * ULTRAGOTH VEX — cathedral shoulders (spired lancet pauldrons), torn velvet
 * coat tails, pale stage makeup and a lancet-window guitar with stained-glass
 * panes and a rose window behind the bridge.
 */
import { BUILDS, drawArm, drawFace, drawHairBack, drawHairFront, drawLeg, type Build, type Pose } from '../characters';
import { PAL, blob, circle, ellipse, fillStroke, halftone, line, poly, shade, stroke, withAlpha, withGlow, type Ctx } from '../paint';
import { CX, bustPath, fxOf, hand, outside, stance, stud, type Pt, type ThemedLook } from './kit';

const fx = fxOf('lead', 'ultragoth');
const VELVET = '#22123a';
const VELVET_LIT = '#3d1f63';
const IRON = '#191522';
const GLASS_DEEP = '#4a2bc0';
const GLASS_WARM = '#c46bff';

const build = (): Build => ({ ...BUILDS.lead, skin: '#f4eff8', skinShade: '#b3a6c9', jacket: VELVET, pants: '#18141f', boots: '#0c0a10' });

// ------------------------------------------------------------------- head

function head(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  drawHairBack(ctx, 'lead', k);
  drawFace(ctx, 'lead', b, k, detail, strum, {
    glow: fx.p,
    makeup: () => {
      // smoked eye sockets + running tear lines
      ctx.fillStyle = withAlpha('#1a0b2e', 0.8);
      blob(ctx, [-4.4, -1.8, -0.6, -2.8, 2, -0.6, 0.6, 1.9, -3.2, 1.7]);
      ctx.fill();
      blob(ctx, [2.5, -2.1, 6.2, -2.6, 8, -0.4, 6.8, 1.9, 3.1, 1.5]);
      ctx.fill();
      line(ctx, -1.3, 1.5, -1.7, 4.8, withAlpha('#1a0b2e', 0.9), 0.5 * k + 0.25);
      line(ctx, 5.3, 1.5, 5.7, 5.6, withAlpha('#1a0b2e', 0.9), 0.5 * k + 0.25);
    },
  });
  if (strum <= 0.5) {
    // black lips
    ellipse(ctx, 1.8, 6.3, 2.2, 0.85);
    ctx.fillStyle = '#170a24';
    ctx.fill();
  }
  drawHairFront(ctx, 'lead', k, detail);
  // silver streak through the bangs
  poly(ctx, [-2.5, -9.6, 3.2, -6.2, 5, -1], false);
  stroke(ctx, withAlpha(fx.s, 0.85), 0.8 * k);
}

// ----------------------------------------------------------------- guitar

function bodyPath(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(9.5, 0); // apex of the lancet, toward the neck
  ctx.quadraticCurveTo(5, -9.8, -5, -10.6);
  ctx.lineTo(-18.5, -10.6);
  ctx.lineTo(-26, -14.5); // pinnacle
  ctx.lineTo(-22.2, -6.6);
  ctx.lineTo(-24, -3.6);
  ctx.lineTo(-20.5, 0); // sill notch
  ctx.lineTo(-24, 3.6);
  ctx.lineTo(-22.2, 6.6);
  ctx.lineTo(-26, 14.5);
  ctx.lineTo(-18.5, 10.6);
  ctx.lineTo(-5, 10.6);
  ctx.quadraticCurveTo(5, 9.8, 9.5, 0);
  ctx.closePath();
}

function cathedralGuitar(ctx: Ctx, x: number, y: number, angle: number): { neckAt: (d: number) => Pt } {
  const L = 34;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // ebony neck
  withGlow(ctx, fx.p, 6, () => {
    poly(ctx, [4, -1.8, L, -1.4, L, 1.4, 4, 1.8]);
    fillStroke(ctx, '#14101b', 1.4);
  });
  for (let d = 12; d < L; d += 4) line(ctx, d, -1.3, d, 1.3, withAlpha(fx.s, 0.45), 0.5);
  // spire headstock
  poly(ctx, [L, -2.2, L + 3, -4.6, L + 5.2, -2.3, L + 14, 0, L + 5.2, 2.3, L + 3, 4.6, L, 2.2]);
  fillStroke(ctx, IRON, 1.4);
  line(ctx, L + 5, -1.6, L + 12.5, 0, withAlpha(fx.s, 0.9), 0.7);
  stud(ctx, L + 3, -3, 0.7, fx.s);
  stud(ctx, L + 3, 3, 0.7, fx.s);
  // iron window frame
  withGlow(ctx, fx.p, 10, () => {
    bodyPath(ctx);
    fillStroke(ctx, IRON, 1.8);
  });
  // stained-glass lights either side of the string bed
  const pane = (pts: number[], c: string) => {
    poly(ctx, pts);
    ctx.fillStyle = c;
    ctx.fill();
  };
  withGlow(ctx, fx.p, 3, () => {
    for (const m of [-1, 1]) {
      pane([-12.4, -8.7 * m, -8.1, -8.7 * m, -8.1, -2.9 * m, -12.4, -2.9 * m], m < 0 ? fx.p : GLASS_DEEP);
      pane([-7.1, -8.7 * m, -2.3, -8.7 * m, -2.3, -2.9 * m, -7.1, -2.9 * m], m < 0 ? fx.s : fx.p);
      ctx.beginPath();
      ctx.moveTo(-1.3, -8.7 * m);
      ctx.quadraticCurveTo(3.8, -7.6 * m, 6.2, -2.9 * m);
      ctx.lineTo(-1.3, -2.9 * m);
      ctx.closePath();
      ctx.fillStyle = m < 0 ? GLASS_WARM : fx.s;
      ctx.fill();
      pane([-13.4, -8.7 * m, -18.2, -8.7 * m, -20.6, -6.4 * m, -17.2, -5.4 * m, -13.4, -5.8 * m], m < 0 ? GLASS_DEEP : GLASS_WARM);
    }
  });
  // rose window behind the bridge
  withGlow(ctx, fx.s, 4, () => {
    circle(ctx, -16.9, 0, 4.2);
    fillStroke(ctx, fx.s, 0.8);
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    ctx.beginPath();
    ctx.moveTo(-16.9, 0);
    ctx.arc(-16.9, 0, 3.8, a, a + Math.PI / 6);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? fx.p : GLASS_DEEP;
    ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    line(ctx, -16.9, 0, -16.9 + Math.cos(a) * 4, Math.sin(a) * 4, PAL.ink, 0.5);
  }
  circle(ctx, -16.9, 0, 1.1);
  fillStroke(ctx, IRON, 0.4);
  // silver edge light along the lit arch
  ctx.beginPath();
  ctx.moveTo(9.5, 0);
  ctx.quadraticCurveTo(5, -9.8, -5, -10.6);
  ctx.lineTo(-18.5, -10.6);
  ctx.lineTo(-26, -14.5);
  ctx.save();
  ctx.globalAlpha = 0.9;
  stroke(ctx, fx.s, 1.1);
  ctx.restore();
  // pickups + bridge
  ctx.fillStyle = '#060508';
  ctx.fillRect(-8.6, -2.3, 2.6, 4.6);
  ctx.fillRect(-3.4, -2.3, 2.6, 4.6);
  ctx.fillStyle = PAL.chrome;
  ctx.fillRect(-12, -2.3, 1.2, 4.6);
  // strings
  withGlow(ctx, fx.p, 4, () => {
    for (let s = -1; s <= 1; s += 1) line(ctx, -11.4, s * 0.8, L + 2, s * 0.6, withAlpha('#ffffff', 0.8), 0.35);
  });
  ctx.restore();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { neckAt: (d: number) => [x + cos * d, y + sin * d] };
}

// ----------------------------------------------------------------- sprite

function pauldronPts(px: number, sy: number): number[] {
  return [px - 5, sy + 4.5, px - 5, sy - 3, px - 3.2, sy - 7.5, px, sy - 13.5, px + 3.2, sy - 7.5, px + 5, sy - 3, px + 5, sy + 4.5];
}

function drawPauldron(ctx: Ctx, px: number, sy: number, lit: boolean): void {
  // finial
  line(ctx, px, sy - 12, px, sy - 16.5, PAL.ink, 2);
  line(ctx, px, sy - 12, px, sy - 16.2, fx.s, 0.8);
  withGlow(ctx, fx.p, 4, () => {
    poly(ctx, pauldronPts(px, sy));
    fillStroke(ctx, lit ? '#2a2038' : IRON, 1.6);
  });
  // lancet light
  withGlow(ctx, fx.p, 5, () => {
    poly(ctx, [px - 1.7, sy + 2, px - 1.7, sy - 3.5, px, sy - 7.5, px + 1.7, sy - 3.5, px + 1.7, sy + 2]);
    ctx.fillStyle = lit ? fx.p : shade(fx.p, -0.3);
    ctx.fill();
  });
  line(ctx, px, sy + 2, px, sy - 6.5, PAL.ink, 0.5);
  // silver edge
  poly(ctx, [px, sy - 13.5, px + 3.2, sy - 7.5, px + 5, sy - 3, px + 5, sy + 4.5], false);
  stroke(ctx, withAlpha(fx.s, lit ? 0.95 : 0.5), 0.9);
}

function sprite(ctx: Ctx, pose: Pose): void {
  const b = build();
  const cx = CX;
  const sy = b.shoulderY + pose.bob;
  const hy = b.hipY + pose.bob;
  const hdY = b.headY + pose.bob;
  const atk = pose.strum > 0.5;
  const { front, back } = stance(pose);
  const { sw, hw } = b;

  // torn velvet tails, behind the legs
  const sway = pose.run ? -Math.sin(pose.phase) * 2.5 : 0;
  for (const side of [-1, 1]) {
    const o = sway + side * (atk ? 3 : 0);
    poly(ctx, [
      cx + side * 1.5, hy - 1, cx + side * (hw / 2 + 1.5), hy - 2, cx + side * 11.5 + o, 66,
      cx + side * 14 + o, 80, cx + side * 10.8 + o, 74.5, cx + side * 8.8 + o, 80.5,
      cx + side * 6.2 + o * 0.6, 73.5, cx + side * 4.2 + o * 0.5, 78, cx + side * 1.5, 67,
    ]);
    fillStroke(ctx, side < 0 ? shade(VELVET, -0.3) : VELVET, 1.5);
    line(ctx, cx + side * (hw / 2 + 1.5), hy + 1, cx + side * 12 + o, 73, withAlpha(side > 0 ? fx.p : VELVET_LIT, side > 0 ? 0.85 : 0.7), 0.9);
  }

  drawLeg(ctx, cx - hw / 4, hy, back[0], back[1], b.legW, shade(b.pants, -0.25), b.boots, fx.p);
  drawLeg(ctx, cx + hw / 4, hy, front[0], front[1], b.legW, b.pants, b.boots, fx.p);
  for (const f of [back, front]) line(ctx, f[0] - 2.4, f[1] - 3.7, f[0] + 2.6, f[1] - 4, withAlpha(fx.s, 0.8), 0.7);

  // fitted coat body
  poly(ctx, [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2]);
  fillStroke(ctx, VELVET, 1.8);
  ctx.save();
  poly(ctx, [cx - sw / 2, sy + 1, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2]);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#000000', 0.45), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.p, 0.9), 1.1);
  // laced shirt front with silver clasps
  poly(ctx, [cx - 2, sy, cx + 4, sy, cx + 2.6, hy + 1, cx - 1, hy + 1]);
  fillStroke(ctx, '#0d0a12', 0.8);
  for (let yy = sy + 7; yy < hy - 1; yy += 3.6) line(ctx, cx - 1, yy, cx + 2.8, yy, withAlpha(fx.s, 0.75), 0.7);
  // rose-window brooch
  withGlow(ctx, fx.p, 4, () => {
    circle(ctx, cx + 1, sy + 3.4, 2.1);
    fillStroke(ctx, fx.s, 0.7);
  });
  line(ctx, cx - 0.6, sy + 3.4, cx + 2.6, sy + 3.4, PAL.ink, 0.5);
  line(ctx, cx + 1, sy + 1.8, cx + 1, sy + 5, PAL.ink, 0.5);
  // chain belt
  ctx.beginPath();
  ctx.moveTo(cx - hw / 2, hy);
  ctx.quadraticCurveTo(cx + 1, hy + 5, cx + hw / 2, hy);
  stroke(ctx, fx.s, 0.9);

  // standing collar
  for (const side of [-1, 1]) {
    poly(ctx, [cx + 1 + side * 2.5, sy + 0.5, cx + 1 + side * 8, sy - 0.5, cx + 1 + side * 10, sy - 10.5, cx + 1 + side * 5.5, sy - 4.5]);
    fillStroke(ctx, VELVET_LIT, 1.2);
  }
  line(ctx, cx + 9, sy - 0.5, cx + 11, sy - 10.5, withAlpha(fx.s, 0.8), 0.7);

  // neck
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);

  // cathedral shoulders
  const pL = pauldronPts(cx - 12.5, sy);
  const pR = pauldronPts(cx + 13.5, sy);
  drawPauldron(ctx, cx - 12.5, sy, false);
  drawPauldron(ctx, cx + 13.5, sy, true);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  ctx.rotate(atk ? 0.12 : 0);
  head(ctx, b, 1, false, pose.strum);
  ctx.restore();

  let angle = -0.55;
  const gx = cx - 3;
  let gy = hy - 3;
  if (atk) {
    angle -= 0.45;
    gy -= 3;
  }
  const gtr = cathedralGuitar(ctx, gx, gy, angle);
  const fret = gtr.neckAt(22);
  const strumHand: Pt = [gx + 1, gy - 1 + (atk ? 3 : 0)];
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 2];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 2];
  outside(ctx, [pL, pR], () => {
    drawArm(ctx, shR[0], shR[1], fret[0], fret[1], 4, VELVET, VELVET, b.skin, 1);
    drawArm(ctx, shL[0], shL[1], strumHand[0], strumHand[1], 4, shade(VELVET, -0.2), shade(VELVET, -0.15), b.skin, -1);
  });
  hand(ctx, fret[0], fret[1], 4, b.skin);
  hand(ctx, strumHand[0], strumHand[1], 4, b.skin);
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 19;
  // standing collar behind the jaw
  for (const side of [-1, 1]) {
    poly(ctx, [side * 3, bt + 3, side * 10.5, bt + 3, side * 12.5, bt - 9, side * 6.5, bt - 2]);
    fillStroke(ctx, VELVET_LIT, 0.9);
  }
  line(ctx, 10.5, bt + 3, 12.5, bt - 9, withAlpha(fx.s, 0.85), 0.5);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, VELVET, 1.1);
  ctx.save();
  bustPath(ctx, shW, bt, bottom);
  ctx.clip();
  halftone(ctx, -24, bt, 48, bottom - bt, withAlpha('#000000', 0.5), 1.15, (px) => -px / shW + 0.2);
  ctx.beginPath();
  ctx.moveTo(shW * 0.55, bt + 2);
  ctx.quadraticCurveTo(shW * 0.95, bt + 6, shW, bottom);
  stroke(ctx, withAlpha(fx.p, 0.9), 0.7);
  poly(ctx, [-2, bt + 4, 3, bt + 4, 1.6, bottom, -1.2, bottom]);
  ctx.fillStyle = '#0d0a12';
  ctx.fill();
  for (let yy = bt + 11; yy < bottom; yy += 2.6) line(ctx, -1.4, yy, 2.2, yy, withAlpha(fx.s, 0.75), 0.4);
  ctx.restore();
  // rose-window brooch
  withGlow(ctx, fx.p, 6, () => {
    circle(ctx, 0.5, bt + 7.2, 2.4);
    fillStroke(ctx, fx.s, 0.6);
  });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    line(ctx, 0.5 - Math.cos(a) * 2.3, bt + 7.2 - Math.sin(a) * 2.3, 0.5 + Math.cos(a) * 2.3, bt + 7.2 + Math.sin(a) * 2.3, PAL.ink, 0.35);
  }
  // cathedral shoulders: spired lancet arches with a lit window each
  for (const side of [-1, 1]) {
    const px = side * 15.6;
    const lit = side > 0;
    line(ctx, px, bt - 13, px, bt - 18.5, PAL.ink, 1.3);
    line(ctx, px, bt - 13, px, bt - 18.2, fx.s, 0.5);
    withGlow(ctx, fx.p, 6, () => {
      poly(ctx, [px - 6, bt + 8, px - 6, bt - 3.5, px - 3.6, bt - 9.5, px, bt - 15.5, px + 3.6, bt - 9.5, px + 6, bt - 3.5, px + 6, bt + 8]);
      fillStroke(ctx, lit ? '#2a2038' : IRON, 1);
    });
    withGlow(ctx, fx.p, 6, () => {
      poly(ctx, [px - 2.8, bt + 5, px - 2.8, bt - 3, px, bt - 9, px + 2.8, bt - 3, px + 2.8, bt + 5]);
      ctx.fillStyle = lit ? fx.p : shade(fx.p, -0.35);
      ctx.fill();
    });
    // tracery
    line(ctx, px, bt + 5, px, bt - 3.6, PAL.ink, 0.45);
    circle(ctx, px, bt - 4.6, 1.3);
    fillStroke(ctx, lit ? fx.s : GLASS_DEEP, 0.4);
    line(ctx, px - 2.8, bt + 1, px + 2.8, bt + 1, PAL.ink, 0.35);
    poly(ctx, [px, bt - 15.5, px + 3.6, bt - 9.5, px + 6, bt - 3.5, px + 6, bt + 8], false);
    stroke(ctx, withAlpha(fx.s, lit ? 0.95 : 0.45), 0.55);
  }
  head(ctx, b, 0.5, true, 0);
}

export const ultragoth: ThemedLook = { member: 'lead', skin: 'ultragoth', sprite, frame: { div: 42, y: 0.49 }, portrait };
