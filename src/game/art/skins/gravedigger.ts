/**
 * GRAVEDIGGER GRAVE — battered undertaker's hat (tall crooked crown, bent
 * brim), a long mud-hemmed work coat with a ragged shoulder cape and rope
 * belt, earth-caked boots, and a shovel bass: spade-blade body with pickups
 * and bridge, the shaft as the neck, a D-handle headstock with four tuners.
 */
import { BUILDS, drawArm, drawFace, drawHairBack, drawLeg, type Build, type Pose } from '../characters';
import { PAL, blob, circle, distress, ellipse, fillStroke, halftone, line, linGrad, poly, shade, stroke, withAlpha, withGlow, type Ctx } from '../paint';
import { CX, bustPath, dashes, fxOf, hand, outside, stance, stud, type Pt, type ThemedLook } from './kit';

const fx = fxOf('bass', 'gravedigger');
const COAT = '#302d21';
const COAT_DK = '#1c1b14';
const CAPE = '#3f3b2b';
const EARTH = '#6a5134';
const HAT = '#19181c';
const ROPE = '#b89b63';
const WOOD = '#7a5530';

const build = (): Build => ({ ...BUILDS.bass, jacket: COAT, pants: '#121212', boots: '#3b2c1e' });

// ------------------------------------------------------------------- head

function hat(ctx: Ctx, k: number): void {
  ctx.save();
  ctx.rotate(-0.07);
  // tall, dented crown
  poly(ctx, [-7.6, -6, -8.8, -13.4, -7.2, -15.4, -9.4, -22.6, -3, -24.4, 3.4, -23.4, 8.8, -24.8, 8.3, -15, 9, -7]);
  fillStroke(ctx, HAT, 1.6 * k);
  line(ctx, -7.2, -15.4, -1.5, -14.2, withAlpha('#000000', 0.7), 0.6 * k + 0.1);
  line(ctx, -6.4, -16.4, -1, -15.2, withAlpha('#6b6873', 0.6), 0.4 * k + 0.1);
  // stitched patch
  poly(ctx, [1.2, -20.4, 6, -20.9, 6.3, -16.2, 1.5, -15.8]);
  fillStroke(ctx, '#33322a', 0.6 * k);
  dashes(ctx, 1.9, -19.6, 5.4, -20, withAlpha(fx.s, 0.8), 0.4 * k + 0.1, 0.7, 0.7);
  dashes(ctx, 2.1, -16.6, 5.6, -16.9, withAlpha(fx.s, 0.8), 0.4 * k + 0.1, 0.7, 0.7);
  // hatband
  poly(ctx, [-8.1, -9.8, 8.7, -10.6, 9, -7, -7.6, -6]);
  fillStroke(ctx, '#3d4a38', 0.9 * k);
  line(ctx, -7.6, -9.4, 8.4, -10.2, withAlpha(fx.s, 0.75), 0.5 * k + 0.1);
  // lit edge of the crown
  poly(ctx, [8.8, -24.8, 8.3, -15, 9, -7], false);
  stroke(ctx, withAlpha(fx.p, 0.85), 1 * k);
  // bent brim
  blob(ctx, [-16, -2.6, -10, -7.8, 0, -6.9, 10, -8.8, 17, -8.4, 16, -4.6, 8, -4.5, 0, -3, -9, -3.2]);
  fillStroke(ctx, '#131216', 1.5 * k);
  ctx.beginPath();
  ctx.moveTo(1, -6.1);
  ctx.quadraticCurveTo(10, -8, 15.6, -7.4);
  stroke(ctx, withAlpha(fx.p, 0.7), 0.6 * k + 0.1);
  ctx.restore();
}

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  drawFace(ctx, 'bass', b, k, detail, strum, { glow: fx.p });
  // beard (unchanged)
  blob(ctx, [-6, 5, -1, 8, 4, 8.5, 8.5, 5, 7, 13, 2, 17, -3, 14]);
  fillStroke(ctx, '#171b10', 1.3 * k);
  hat(ctx, k);
}

// ------------------------------------------------------------- shovel bass

function bladePath(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(4, -3.2);
  ctx.lineTo(2, -10.8); // rolled step
  ctx.lineTo(-9, -11.8);
  ctx.quadraticCurveTo(-20, -10.6, -28, 0); // spade point
  ctx.quadraticCurveTo(-20, 10.6, -9, 11.8);
  ctx.lineTo(2, 10.8);
  ctx.lineTo(4, 3.2);
  ctx.closePath();
}

function shovelBass(ctx: Ctx, x: number, y: number, angle: number): { neckAt: (d: number) => Pt } {
  const L = 44;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // shaft = neck
  withGlow(ctx, fx.p, 6, () => {
    poly(ctx, [4, -2, L, -1.6, L, 1.6, 4, 2]);
    fillStroke(ctx, WOOD, 1.4);
  });
  for (let d = 13; d < L - 2; d += 4.5) line(ctx, d, -1.5, d, 1.5, withAlpha(PAL.bone, 0.45), 0.5);
  // D-handle headstock
  const dPts = [L + 0.5, 0, L + 7.5, -5.6, L + 12.5, -5.6, L + 12.5, 5.6, L + 7.5, 5.6];
  poly(ctx, dPts);
  stroke(ctx, PAL.ink, 4.4);
  poly(ctx, dPts);
  stroke(ctx, WOOD, 2.2);
  line(ctx, L + 12.5, -4.6, L + 12.5, 4.6, '#241a10', 2.4);
  line(ctx, L + 12.5, -1, L + 12.5, 1, withAlpha(fx.s, 0.85), 2.4);
  for (const [tx, ty] of [[L + 3.4, -4.9], [L + 6.6, -7.6], [L + 3.4, 4.9], [L + 6.6, 7.6]]) stud(ctx, tx, ty, 1.05);
  // steel socket
  poly(ctx, [9, -2.8, 2.5, -3.6, 2.5, 3.6, 9, 2.8]);
  fillStroke(ctx, '#3d444b', 1.1);
  // spade blade = body
  withGlow(ctx, fx.p, 10, () => {
    bladePath(ctx);
    fillStroke(ctx, linGrad(ctx, 0, -12, 0, 12, [[0, '#98a2aa'], [0.5, '#6c757d'], [1, '#42484e']]), 1.8);
  });
  ctx.save();
  bladePath(ctx);
  ctx.clip();
  // grave dirt caked on the point
  ctx.fillStyle = linGrad(ctx, -28, 0, -11, 0, [[0, withAlpha('#3a2a18', 0.95)], [0.55, withAlpha(EARTH, 0.7)], [1, withAlpha(EARTH, 0)]]);
  ctx.fillRect(-29, -13, 19, 26);
  distress(ctx, -28, -12, 22, 24, 41, 34, withAlpha('#2a1d10', 0.7));
  // scratches
  line(ctx, -6, -9.5, 0, -5.5, withAlpha('#ffffff', 0.25), 0.4);
  line(ctx, -8, 6, -2, 9.5, withAlpha('#000000', 0.3), 0.4);
  ctx.restore();
  // centre rib (string bed)
  poly(ctx, [3, -2.5, -22, -1.1, -22, 1.1, 3, 2.5]);
  ctx.fillStyle = '#343a40';
  ctx.fill();
  // spectral edge light
  ctx.beginPath();
  ctx.moveTo(2, -10.8);
  ctx.lineTo(-9, -11.8);
  ctx.quadraticCurveTo(-20, -10.6, -28, 0);
  ctx.save();
  ctx.globalAlpha = 0.9;
  stroke(ctx, fx.s, 1.1);
  ctx.restore();
  line(ctx, 2.2, -10, 3.6, -4, withAlpha('#ffffff', 0.55), 0.7);
  // pickups + bridge
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(-9, -3.3, 3, 6.6);
  ctx.fillRect(-15, -3.1, 3, 6.2);
  ctx.fillStyle = PAL.chrome;
  ctx.fillRect(-20, -2.6, 1.5, 5.2);
  // four strings
  withGlow(ctx, fx.p, 4, () => {
    for (let s = -1.5; s <= 1.5; s += 1) line(ctx, -19, s * 1.1, L + 1, s * 0.7, withAlpha('#ffffff', 0.8), 0.35);
  });
  ctx.restore();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { neckAt: (d: number) => [x + cos * d, y + sin * d] };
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
  const sway = pose.run ? -Math.sin(pose.phase) * 2 : 0;

  // back of the long coat, behind the legs
  poly(ctx, [cx - hw / 2 - 1, hy - 1, cx + hw / 2 + 1, hy - 1, cx + hw / 2 + 6.5 + sway, 77.5, cx + 9 + sway, 80, cx + 4.5 + sway, 77, cx + 0.5 + sway, 79.5, cx - 4 + sway, 76.5, cx - 8.5 + sway, 80, cx - hw / 2 - 6.5 + sway, 77.5]);
  fillStroke(ctx, COAT_DK, 1.5);

  drawLeg(ctx, cx - hw / 4, hy, back[0], back[1], b.legW, shade(b.pants, -0.25), b.boots, fx.p);
  drawLeg(ctx, cx + hw / 4, hy, front[0], front[1], b.legW, b.pants, b.boots, fx.p);
  // earth-worn boots: heavy sole, scuffed toe, mud
  [back, front].forEach((f, i) => {
    poly(ctx, [f[0] - 4, f[1] + 0.3, f[0] + 7.2, f[1] + 0.3, f[0] + 7.2, f[1] + 2.2, f[0] - 4, f[1] + 2.2]);
    ctx.fillStyle = PAL.ink;
    ctx.fill();
    ellipse(ctx, f[0] + 4.2, f[1] - 1.7, 2.1, 1.2);
    ctx.fillStyle = withAlpha('#8a6c47', 0.95);
    ctx.fill();
    distress(ctx, f[0] - 3, f[1] - 5, 9, 6, 60 + i, 9, withAlpha(EARTH, 0.95));
  });

  // dreadlocks, behind the body
  ctx.save();
  ctx.translate(cx + 1, hdY);
  drawHairBack(ctx, 'bass', 1);
  ctx.restore();

  // coat body
  const torso = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2];
  poly(ctx, torso);
  fillStroke(ctx, COAT, 1.8);
  ctx.save();
  poly(ctx, torso);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#000000', 0.45), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.p, 0.9), 1.1);
  // long front skirts over the legs, hems caked in grave dirt
  const flapL = [cx - hw / 2 - 1, hy, cx - hw / 2 - 5.5 + sway * 0.6, 78.5, cx - 10 + sway * 0.6, 76.5, cx - 7 + sway * 0.6, 79.5, cx - 4.5, 75.5, cx - 2.5, hy + 1];
  const flapR = [cx + hw / 2 + 1, hy, cx + hw / 2 + 6 + sway * 0.6, 78.5, cx + 11 + sway * 0.6, 76, cx + 8 + sway * 0.6, 79.5, cx + 5.5, 75.5, cx + 3.5, hy + 1];
  [flapL, flapR].forEach((flap, i) => {
    ctx.save();
    poly(ctx, flap);
    fillStroke(ctx, COAT, 1.5);
    ctx.clip();
    ctx.fillStyle = linGrad(ctx, 0, 66, 0, 80, [[0, withAlpha(EARTH, 0)], [1, withAlpha(EARTH, 0.85)]]);
    ctx.fillRect(cx - 22, 66, 44, 15);
    distress(ctx, cx - 22, 68, 44, 12, 90 + i, 26, withAlpha('#2a1d10', 0.8));
    ctx.restore();
  });
  // front seam stitches, buttons, pocket
  dashes(ctx, cx + 0.5, sy + 9, cx + 0.5, hy + 1, withAlpha(fx.s, 0.7), 0.6, 1.2, 1.2);
  for (let yy = sy + 12; yy < hy - 1; yy += 4.5) stud(ctx, cx + 3.6, yy, 1, '#a58a3c');
  poly(ctx, [cx + 5.5, hy - 9, cx + 10, hy - 9.4, cx + 9.6, hy - 5.4, cx + 5.8, hy - 5]);
  fillStroke(ctx, shade(COAT, -0.2), 0.7);
  // rope belt with a hanging end
  ctx.beginPath();
  ctx.moveTo(cx - hw / 2 - 1, hy - 2.5);
  ctx.quadraticCurveTo(cx, hy + 1, cx + hw / 2 + 1, hy - 3);
  stroke(ctx, PAL.ink, 2.8);
  ctx.beginPath();
  ctx.moveTo(cx - hw / 2 - 1, hy - 2.5);
  ctx.quadraticCurveTo(cx, hy + 1, cx + hw / 2 + 1, hy - 3);
  stroke(ctx, ROPE, 1.4);
  line(ctx, cx + 6, hy - 1.6, cx + 7.5 + sway * 0.4, hy + 6.5, PAL.ink, 2.6);
  line(ctx, cx + 6, hy - 1.6, cx + 7.5 + sway * 0.4, hy + 6.5, ROPE, 1.3);
  circle(ctx, cx + 6, hy - 1.6, 1.5);
  fillStroke(ctx, ROPE, 0.7);

  // upturned collar
  for (const side of [-1, 1]) {
    poly(ctx, [cx + 1 + side * 3, sy - 0.5, cx + 1 + side * 8.5, sy - 6.5, cx + 1 + side * 9.5, sy + 1.5]);
    fillStroke(ctx, COAT_DK, 1.1);
  }

  // neck
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);

  // ragged shoulder cape (two halves)
  const capeR = [cx + 3.5, sy - 2.5, cx + sw / 2 - 1, sy - 2.2, cx + sw / 2 + 3.5, sy + 3, cx + sw / 2 + 4.2, sy + 9.5, cx + sw / 2 + 1, sy + 7.5, cx + sw / 2 - 2, sy + 11, cx + sw / 2 - 5.5, sy + 8, cx + 4.6, sy + 10.4, cx + 2.6, sy + 4];
  const capeL = [cx - 2.5, sy - 2.5, cx - sw / 2 + 1, sy - 2.2, cx - sw / 2 - 3.5, sy + 3, cx - sw / 2 - 4.2, sy + 9.5, cx - sw / 2 - 1, sy + 7.5, cx - sw / 2 + 2, sy + 11, cx - sw / 2 + 5.5, sy + 8, cx - 3.6, sy + 10.4, cx - 1.6, sy + 4];
  poly(ctx, capeL);
  fillStroke(ctx, shade(CAPE, -0.25), 1.4);
  poly(ctx, capeR);
  fillStroke(ctx, CAPE, 1.4);
  poly(ctx, [cx + sw / 2 - 1, sy - 2.2, cx + sw / 2 + 3.5, sy + 3, cx + sw / 2 + 4.2, sy + 9.5], false);
  stroke(ctx, withAlpha(fx.p, 0.85), 0.9);
  dashes(ctx, cx + 5.5, sy + 7.4, cx + sw / 2 + 1.5, sy + 5.4, withAlpha(fx.s, 0.7), 0.5, 1, 1);
  dashes(ctx, cx - 4.5, sy + 7.4, cx - sw / 2 - 1.5, sy + 5.4, withAlpha(fx.s, 0.45), 0.5, 1, 1);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  headFront(ctx, b, 1, false, pose.strum);
  ctx.restore();

  let angle = -0.7;
  const gx = cx - 3;
  let gy = hy - 3;
  if (atk) {
    angle -= 0.45;
    gy -= 3;
  }
  const bass = shovelBass(ctx, gx, gy, angle);
  const fret = bass.neckAt(30);
  const strumHand: Pt = [gx + 1, gy - 1 + (atk ? 3 : 0)];
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 2];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 2];
  outside(ctx, [capeL, capeR], () => {
    drawArm(ctx, shR[0], shR[1], fret[0], fret[1], 5.2, COAT, COAT, b.skin, 1);
    drawArm(ctx, shL[0], shL[1], strumHand[0], strumHand[1], 5.2, shade(COAT, -0.2), shade(COAT, -0.15), b.skin, -1);
  });
  hand(ctx, fret[0], fret[1], 5.2, b.skin);
  hand(ctx, strumHand[0], strumHand[1], 5.2, b.skin);
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 23;
  // the shovel's D-handle rising behind the lit shoulder
  ctx.save();
  ctx.translate(20.5, bt + 4);
  ctx.rotate(-1.42);
  poly(ctx, [-10, -1.5, 12, -1.3, 12, 1.3, -10, 1.5]);
  fillStroke(ctx, WOOD, 0.9);
  const dPts = [12.5, 0, 18.5, -4.8, 23, -4.8, 23, 4.8, 18.5, 4.8];
  poly(ctx, dPts);
  stroke(ctx, PAL.ink, 3.4);
  poly(ctx, dPts);
  stroke(ctx, WOOD, 1.8);
  line(ctx, 23, -3.6, 23, 3.6, '#241a10', 2);
  line(ctx, 23, -0.8, 23, 0.8, withAlpha(fx.s, 0.85), 2);
  for (const [tx, ty] of [[14.8, -4.2], [17.6, -6.6], [14.8, 4.2], [17.6, 6.6]]) stud(ctx, tx, ty, 0.9);
  ctx.restore();

  drawHairBack(ctx, 'bass', 0.5);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, COAT, 1.1);
  ctx.save();
  bustPath(ctx, shW, bt, bottom);
  ctx.clip();
  halftone(ctx, -26, bt, 52, bottom - bt, withAlpha('#000000', 0.5), 1.15, (px) => -px / shW + 0.2);
  dashes(ctx, 0.5, bt + 14, 0.5, bottom, withAlpha(fx.s, 0.7), 0.4, 1, 1);
  ctx.restore();
  // ragged shoulder cape
  const capeHalf = (side: number): number[] => [
    side * 2.5, bt + 1.5, side * 12, bt + 0.5, side * 20.5, bt + 5, side * 24.5, bt + 15, side * 20, bt + 12.5,
    side * 17, bt + 17, side * 13, bt + 12.5, side * 9.5, bt + 16.5, side * 5.5, bt + 12, side * 3, bt + 14.5, side * 1.6, bt + 6,
  ];
  poly(ctx, capeHalf(-1));
  fillStroke(ctx, shade(CAPE, -0.25), 0.9);
  poly(ctx, capeHalf(1));
  fillStroke(ctx, CAPE, 0.9);
  poly(ctx, [12, bt + 0.5, 20.5, bt + 5, 24.5, bt + 15], false);
  stroke(ctx, withAlpha(fx.p, 0.9), 0.6);
  dashes(ctx, 4, bt + 9.5, 20, bt + 9.5, withAlpha(fx.s, 0.7), 0.35, 0.9, 0.9);
  dashes(ctx, -4, bt + 9.5, -20, bt + 9.5, withAlpha(fx.s, 0.4), 0.35, 0.9, 0.9);
  // upturned collar
  for (const side of [-1, 1]) {
    poly(ctx, [side * 3, bt + 2.5, side * 10.5, bt - 5.5, side * 11.5, bt + 4]);
    fillStroke(ctx, COAT_DK, 0.8);
  }
  headFront(ctx, b, 0.5, true, 0);
}

export const gravedigger: ThemedLook = { member: 'bass', skin: 'gravedigger', sprite, frame: { div: 46, y: 0.54 }, portrait };
