/**
 * HAIRMETAL ASH — a teased mane twice the width of his shoulders, a studded
 * sleeveless leather vest with leopard lapels over a bare chest, a leopard
 * headband and hip scarf, and a hot-pink zebra-striped star guitar with a
 * pointed headstock and whammy bar.
 */
import { BUILDS, drawArm, drawFace, drawLeg, type Build, type Pose } from '../characters';
import { PAL, blob, circle, ellipse, fillStroke, halftone, line, poly, shade, stroke, withAlpha, withGlow, type Ctx } from '../paint';
import { CX, bustPath, cuff, elbowOf, fxOf, leopard, stance, stud, zebra, type Pt, type ThemedLook } from './kit';

const fx = fxOf('rhythm', 'hairmetal');
const HAIR = '#3b2113';
const HAIR_HI = '#96622e';
const LEATHER = '#17121a';
const GOLD = '#dba531';

const build = (): Build => ({ ...BUILDS.rhythm, jacket: LEATHER, pants: '#17131c', boots: '#e3d8be' });

// ------------------------------------------------------------------- head

const MANE = [
  -11, 23, -17, 18, -14, 14, -20, 9, -16, 5, -21, -1, -16.5, -5, -21, -11, -15, -12, -17, -19, -10, -17, -9.5, -24.5, -4, -19.5, 0, -26,
  4, -19.5, 10, -24, 10.5, -17, 17.5, -19, 15.5, -12, 21.5, -10, 17, -5, 21.5, 0, 17, 5, 20, 10, 15, 14, 17.5, 19, 11, 23, 4, 25, -4, 25,
];

function mane(ctx: Ctx, k: number): void {
  poly(ctx, MANE);
  fillStroke(ctx, HAIR, 1.6 * k);
  // teased strands fanning out from the crown
  for (let a = -2.75; a <= -0.4; a += 0.26) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    line(ctx, c * 9, s * 9 - 3, c * 16.5, s * 19 - 3, withAlpha(HAIR_HI, 0.75), 0.5 * k + 0.2);
  }
  for (const x of [-15, -11.5, 12, 15.5]) line(ctx, x, 3, x * 0.95, 18, withAlpha(HAIR_HI, 0.6), 0.5 * k + 0.2);
  // lit edge
  poly(ctx, [10, -24, 10.5, -17, 17.5, -19, 15.5, -12, 21.5, -10, 17, -5, 21.5, 0, 17, 5, 20, 10], false);
  stroke(ctx, withAlpha(fx.p, 0.85), 0.9 * k);
}

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  drawFace(ctx, 'rhythm', b, k, detail, strum, { glow: fx.p });
  // teased fringe erupting over the headband
  poly(ctx, [-9, -3, -12.5, -9, -8.5, -9.5, -10, -16, -4.5, -12, -2, -18.5, 1.5, -12.5, 6, -17.5, 6.5, -11.5, 12, -12.5, 9.5, -6.5, 10, -1, 7, -5.5, 3, -7.2, -2, -7.2, -6, -3.5]);
  fillStroke(ctx, HAIR, 1.4 * k);
  for (const [x1, y1, x2, y2] of [[-7, -9, -8.5, -14], [-2.5, -11, -2, -16.5], [2.5, -11, 5.2, -15.5], [7.5, -10, 10, -11.5]]) {
    line(ctx, x1, y1, x2, y2, withAlpha(HAIR_HI, 0.8), 0.5 * k + 0.2);
  }
  poly(ctx, [6, -17.5, 6.5, -11.5, 12, -12.5, 9.5, -6.5], false);
  stroke(ctx, withAlpha(fx.p, 0.8), 0.8 * k);
  // strands framing the face
  poly(ctx, [-8.5, -4, -6, -3, -7.5, 12, -10, 12]);
  fillStroke(ctx, HAIR, 1.2 * k);
  // leopard headband
  ctx.save();
  poly(ctx, [-8.9, -6.5, 9.7, -7.7, 9.9, -4.8, -8.7, -3.6]);
  fillStroke(ctx, GOLD, 1 * k);
  ctx.clip();
  leopard(ctx, -9, -8, 20, 5, 7, 2.3);
  ctx.restore();
  // beard (unchanged: it is Ash)
  blob(ctx, [-6.5, 3, -2, 5, 2, 8, 6, 5, 8.6, 2.5, 8.2, 9, 4, 15, -1, 15, -6, 10]);
  fillStroke(ctx, '#23140c', 1.3 * k);
  line(ctx, -0.5, 6.4, 4, 6.1, '#0d0806', 0.9 * k);
  if (detail) for (let i = -4; i <= 6; i += 2) line(ctx, i, 9, i + 0.5, 14, withAlpha('#5b3a22', 0.6), 0.4);
}

// ----------------------------------------------------------------- guitar

const STAR = [8, -3.2, 13.5, -16.5, 1, -8.5, -17.5, -15.5, -11.5, -2, -24.5, 8.5, -7, 8, 1.5, 16, 5.5, 4];

function starGuitar(ctx: Ctx, x: number, y: number, angle: number): { neckAt: (d: number) => Pt } {
  const L = 34;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // maple neck
  withGlow(ctx, fx.p, 6, () => {
    poly(ctx, [4, -1.8, L, -1.4, L, 1.4, 4, 1.8]);
    fillStroke(ctx, '#dcc592', 1.4);
  });
  for (let d = 12; d < L; d += 4) line(ctx, d, -1.3, d, 1.3, withAlpha(PAL.ink, 0.55), 0.5);
  // pointed headstock, black tip
  poly(ctx, [L, -2, L + 4, -2.8, L + 14, -6, L + 11, -0.4, L + 6, 2.8, L, 2]);
  fillStroke(ctx, fx.s, 1.4);
  poly(ctx, [L + 14, -6, L + 11, -0.4, L + 8.6, -1.2, L + 9.6, -4.4]);
  ctx.fillStyle = PAL.ink;
  ctx.fill();
  for (const d of [3, 5.5, 8]) stud(ctx, L + d, 1.2 - d * 0.1, 0.6);
  // star body
  withGlow(ctx, fx.p, 10, () => {
    poly(ctx, STAR);
    fillStroke(ctx, fx.s, 1.8);
  });
  ctx.save();
  poly(ctx, STAR);
  ctx.clip();
  zebra(ctx, -27, 15, -19, 18, 23, 4.8);
  ctx.fillStyle = withAlpha('#ffffff', 0.16);
  ctx.fillRect(-27, -18, 44, 7);
  ctx.restore();
  poly(ctx, STAR);
  stroke(ctx, PAL.ink, 1.6);
  // gold edge light
  poly(ctx, [8, -3.2, 13.5, -16.5, 1, -8.5, -17.5, -15.5], false);
  ctx.save();
  ctx.globalAlpha = 0.9;
  stroke(ctx, '#ffe7b0', 1.1);
  ctx.restore();
  // pickups, bridge, whammy bar
  for (const px of [-9, -3]) {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(px, -3, 3, 6);
    ctx.fillStyle = PAL.chrome;
    ctx.fillRect(px, -3, 3, 0.7);
  }
  ctx.fillStyle = PAL.chrome;
  ctx.fillRect(-13.2, -2.7, 1.5, 5.4);
  line(ctx, -12.4, 2.7, -6.5, 6.8, PAL.ink, 1.5);
  line(ctx, -12.4, 2.7, -6.5, 6.8, PAL.chrome, 0.7);
  // strings
  withGlow(ctx, fx.p, 4, () => {
    for (let s = -1; s <= 1; s += 1) line(ctx, -12, s * 0.8, L + 2, s * 0.6, withAlpha('#ffffff', 0.85), 0.35);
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
  const { front, back } = stance(pose, atk);
  const { sw, hw } = b;

  drawLeg(ctx, cx - hw / 4, hy, back[0], back[1], b.legW, shade(b.pants, -0.25), b.boots, fx.p);
  drawLeg(ctx, cx + hw / 4, hy, front[0], front[1], b.legW, b.pants, b.boots, fx.p);
  // gold boot tips
  for (const f of [back, front]) {
    ellipse(ctx, f[0] + 4.6, f[1] - 1, 1.7, 1.3);
    ctx.fillStyle = GOLD;
    ctx.fill();
  }

  // the mane, behind the body
  ctx.save();
  ctx.translate(cx + 1, hdY);
  mane(ctx, 1);
  ctx.restore();

  // bare chest
  const torso = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2];
  poly(ctx, torso);
  fillStroke(ctx, b.skin, 1.8);
  line(ctx, cx + 1, sy + 9, cx + 1, hy - 2, withAlpha(b.skinShade, 0.9), 0.7);
  line(ctx, cx - 2.5, sy + 9.5, cx + 4.5, sy + 9.5, withAlpha(b.skinShade, 0.9), 0.7);
  // open leather vest
  const vL = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx - 4.5, sy - 1.5, cx - 2.6, hy - 6, cx - 4, hy + 2, cx - hw / 2 - 1, hy + 2];
  const vR = [cx + sw / 2, sy + 1, cx + sw / 2 - 3, sy - 1.5, cx + 6.5, sy - 1.5, cx + 4.6, hy - 6, cx + 6, hy + 2, cx + hw / 2 + 1, hy + 2];
  for (const v of [vL, vR]) {
    poly(ctx, v);
    fillStroke(ctx, LEATHER, 1.2);
  }
  // leopard lapels
  for (const lap of [
    [cx - 4.5, sy - 1.5, cx - 8.4, sy - 1.5, cx - 5.4, hy - 6.5, cx - 2.6, hy - 6],
    [cx + 6.5, sy - 1.5, cx + 10.4, sy - 1.5, cx + 7.4, hy - 6.5, cx + 4.6, hy - 6],
  ]) {
    ctx.save();
    poly(ctx, lap);
    fillStroke(ctx, GOLD, 0.8);
    ctx.clip();
    leopard(ctx, cx - 10, sy - 3, 22, 22, 11, 2.2);
    ctx.restore();
  }
  ctx.save();
  poly(ctx, torso);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#000000', 0.4), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.p, 0.9), 1.1);
  // shoulder spikes + studs
  for (const x of [cx - sw / 2 + 1.8, cx - sw / 2 + 5.4, cx + sw / 2 - 5.4, cx + sw / 2 - 1.8]) {
    poly(ctx, [x - 1.6, sy - 0.6, x, sy - 5.6, x + 1.6, sy - 0.6]);
    fillStroke(ctx, PAL.chrome, 0.9);
  }
  for (const x of [cx - 9.5, cx - 7, cx + 9.5, cx + 12]) stud(ctx, x - 1.2, sy + 5, 0.8);
  // studded belt with a gold buckle
  poly(ctx, [cx - hw / 2 - 1, hy - 0.6, cx + hw / 2 + 1, hy - 0.6, cx + hw / 2 + 1, hy + 2.6, cx - hw / 2 - 1, hy + 2.6]);
  fillStroke(ctx, '#0e0b10', 1);
  for (let x = cx - 6; x <= cx + 8; x += 2.8) stud(ctx, x, hy + 1, 0.65);
  ellipse(ctx, cx + 1, hy + 1, 2.6, 2);
  fillStroke(ctx, GOLD, 0.8);
  // leopard scarf knotted at the hip
  const sc = pose.run ? -Math.sin(pose.phase) * 3 : atk ? 2.5 : 0;
  ctx.save();
  poly(ctx, [cx + 5.5, hy + 1, cx + 9.5, hy + 0.5, cx + 10.5 + sc * 0.4, hy + 8, cx + 13.5 + sc, hy + 17.5, cx + 10.5 + sc, hy + 13.5, cx + 8 + sc, hy + 18.5, cx + 6.5 + sc * 0.4, hy + 9]);
  fillStroke(ctx, GOLD, 1.2);
  ctx.clip();
  leopard(ctx, cx + 2, hy, 16, 20, 5, 2.5);
  ctx.restore();

  // neck + gold chain
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  headFront(ctx, b, 1, false, pose.strum);
  ctx.restore();

  let angle = -0.38;
  const gx = cx - 3;
  let gy = hy - 3;
  if (atk) {
    angle += 0.18;
    gy += 2;
  }
  const gtr = starGuitar(ctx, gx, gy, angle);
  const fret = gtr.neckAt(22);
  const strumHand: Pt = [gx + 1, gy - 1 + (atk ? 3 : 0)];
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 2];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 2];
  drawArm(ctx, shR[0], shR[1], fret[0], fret[1], 5, b.skin, b.skin, b.skin, 1);
  drawArm(ctx, shL[0], shL[1], strumHand[0], strumHand[1], 5, shade(b.skin, -0.2), shade(b.skin, -0.15), b.skin, -1);
  // studded cuff (fretting arm) + leopard wristband (picking arm)
  const eR = elbowOf(shR[0], shR[1], fret[0], fret[1], 1);
  const eL = elbowOf(shL[0], shL[1], strumHand[0], strumHand[1], -1);
  cuff(ctx, eR, fret, 4.4, LEATHER, 0.35, 0.72);
  stud(ctx, eR[0] + (fret[0] - eR[0]) * 0.54, eR[1] + (fret[1] - eR[1]) * 0.54, 0.8);
  cuff(ctx, eL, strumHand, 4.4, GOLD, 0.45, 0.76);
  circle(ctx, eL[0] + (strumHand[0] - eL[0]) * 0.6, eL[1] + (strumHand[1] - eL[1]) * 0.6, 0.8);
  ctx.fillStyle = '#1a0e08';
  ctx.fill();
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 21.5;
  mane(ctx, 0.5);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, b.skin, 1.1);
  ctx.save();
  bustPath(ctx, shW, bt, bottom);
  ctx.clip();
  // vest halves leave a bare V
  for (const side of [-1, 1]) {
    poly(ctx, [side * (shW + 3), bottom, side * (shW + 3), bt - 2, side * 9, bt - 1, side * 5.2, bt + 3.5, side * 3.4, bottom]);
    fillStroke(ctx, LEATHER, 0.8);
    ctx.save();
    poly(ctx, [side * 9.6, bt + 1, side * 5.2, bt + 3.5, side * 3.4, bottom, side * 7.2, bottom]);
    fillStroke(ctx, GOLD, 0.6);
    ctx.clip();
    leopard(ctx, -11, bt, 22, bottom - bt, 13, 2.3);
    ctx.restore();
    // bare arm past the vest's cut-off shoulder
    blob(ctx, [side * shW * 0.97, bottom, side * shW * 0.97, bt + 12, side * shW * 0.78, bt + 7, side * shW * 0.72, bottom]);
    ctx.fillStyle = b.skin;
    ctx.fill();
  }
  halftone(ctx, -24, bt, 48, bottom - bt, withAlpha('#000000', 0.45), 1.15, (px) => -px / shW + 0.2);
  ctx.beginPath();
  ctx.moveTo(shW * 0.55, bt + 2);
  ctx.quadraticCurveTo(shW * 0.95, bt + 6, shW, bottom);
  stroke(ctx, withAlpha(fx.p, 0.9), 0.7);
  ctx.restore();
  // shoulder spikes
  for (const x of [-15.5, -11.5, 11.5, 15.5]) {
    const yy = bt + 2 + (Math.abs(x) - 11.5) * 0.9;
    poly(ctx, [x - 1.8, yy + 1, x, yy - 5, x + 1.8, yy + 1]);
    fillStroke(ctx, PAL.chrome, 0.6);
  }
  headFront(ctx, b, 0.5, true, 0);
}

export const hairmetal: ThemedLook = { member: 'rhythm', skin: 'hairmetal', sprite, frame: { div: 47, y: 0.54 }, portrait };
