/**
 * WINTERSTORM ASH — heavy-metal Santa. Ice spikes down the back of the hat, a
 * beard frozen white at the ends, fur-trimmed red leather with the sleeves
 * torn off, and a candy-cane explorer strung with fairy lights whose neck ends
 * in the crook of the cane.
 */
import { BUILDS, drawArm, drawFace, drawLeg, type Build, type Pose } from '../../characters';
import { PAL, blob, circle, fillStroke, halftone, line, linGrad, poly, stroke, withAlpha, withGlow, type Ctx } from '../../paint';
import { CX, bustPath, cuff, elbowOf, fxOf, hand, hazard, stance, stud, type Pt, type ThemedLook } from '../kit';
import { CANDY, GOLD, GOLD_DARK, SNOW, blizzard, bulb, candy, drift, frostBurst, fur, furCuff, icicle, shard, snowflake } from './frost';

const fx = fxOf('rhythm', 'winterstorm');
const RED = '#b51226';
const RED_DK = '#6d0a18';
const LEATHER = '#17100f';
const HAIR = '#3a2114';

const build = (): Build => ({ ...BUILDS.rhythm, jacket: RED, pants: '#241517', boots: '#120d0c' });

// ------------------------------------------------------------------- head

function hairBack(ctx: Ctx, k: number): void {
  blob(ctx, [-9, -7, 0, -11, 9, -8, 12, 4, 13, 16, 7.5, 24, -3, 24, -12, 17, -12, 3]);
  fillStroke(ctx, linGrad(ctx, 0, 0, 0, 23, [[0, HAIR], [0.5, '#5b3b28'], [0.8, '#b9cad8'], [1, SNOW]]), 1.6 * k);
  for (let i = -9; i <= 10; i += 3) line(ctx, i, 3, i + 0.8, 20, withAlpha('#1d0f08', 0.55), 0.6);
}

/** Santa hat. `flop` swings the pom, + = further back. */
function hat(ctx: Ctx, k: number, flop: number): void {
  const px = -17 - flop;
  const py = -5 + Math.abs(flop) * 0.4;
  // ice spikes along the ridge, frozen through from the inside
  for (const [bx, by, tx, ty] of [[-12.5, -17.5, -18.5, -22.5], [-6, -20.5, -8.5, -28], [0.8, -19.8, 3, -27], [6, -15.2, 12, -20.5]]) {
    shard(ctx, bx, by, tx, ty, 3.8, fx.p, k);
  }
  const cone = () => {
    ctx.beginPath();
    ctx.moveTo(10, -6.5);
    ctx.bezierCurveTo(9.6, -15, 5, -21.8, -3, -21.8);
    ctx.bezierCurveTo(-11, -21.8, -17.5 - flop * 0.6, -16, px - 1.4, py - 1);
    ctx.lineTo(px + 3, py);
    ctx.bezierCurveTo(-13 - flop * 0.4, -12, -10.6, -13.6, -9.2, -11.4);
    ctx.lineTo(-9.2, -5.5);
    ctx.closePath();
  };
  cone();
  fillStroke(ctx, linGrad(ctx, -16, 0, 10, 0, [[0, RED_DK], [0.55, RED], [1, '#e8283c']]), 1.6 * k);
  ctx.save();
  cone();
  ctx.clip();
  for (const [x1, y1, cxx, cyy, x2, y2] of [[-9, -12, -4, -17.5, 4, -17], [-3, -9, 2, -13, 8, -12.6]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cxx, cyy, x2, y2);
    stroke(ctx, withAlpha('#2a0208', 0.6), 0.9 * k);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(9.6, -8);
  ctx.bezierCurveTo(9.2, -15, 4.6, -21, -3, -21);
  stroke(ctx, withAlpha('#ffb0a0', 0.75), 0.7 * k);
  fur(ctx, [px, py, px + 0.4, py + 1.4], 6.6, k, 3);
  // headband
  fur(ctx, [-9.4, -5, -3, -6.6, 3.5, -7.1, 10.4, -6], 5, k, 12);
  withGlow(ctx, fx.p, 3, () => snowflake(ctx, 4.6, -7, 3.4, GOLD, 0.55 * k + 0.2, 0, 0.8 * k + 0.2));
}

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number, flop: number): void {
  drawFace(ctx, 'rhythm', b, k, detail, strum, { glow: fx.p });
  // windburn
  for (const [x, y] of [[-3.6, 3], [6.9, 2.8]]) {
    circle(ctx, x, y, 1.5);
    ctx.fillStyle = withAlpha('#d8402c', 0.4);
    ctx.fill();
  }
  // strands framing the face
  poly(ctx, [-8.8, -4, -6, -3, -7.2, 13, -10.6, 14]);
  fillStroke(ctx, linGrad(ctx, 0, -3, 0, 14, [[0, HAIR], [0.6, '#6d4c37'], [1, SNOW]]), 1.2 * k);
  // the beard, frozen from the tip up
  for (const [x, y, len] of [[-4.4, 12.6, 5.4], [6, 12.6, 5.6]] as const) icicle(ctx, x, y, len, 2.4, k);
  // forked into two braids, each through a gold bead
  for (const [c, len] of [[-1.7, 7.6], [3.6, 8.4]]) {
    const y = 13.6;
    poly(ctx, [c - 2.3, y, c + 2.3, y, c + 1.7, y + len * 0.5, c + 0.3 * Math.sign(c), y + len, c - 1.7, y + len * 0.5]);
    fillStroke(ctx, linGrad(ctx, 0, y, 0, y + len, [[0, '#b9c8d4'], [1, '#ffffff']]), 1.2 * k);
    poly(ctx, [c - 2, y + 2.8, c + 2, y + 2.8, c + 1.7, y + 4.7, c - 1.7, y + 4.7]);
    fillStroke(ctx, linGrad(ctx, c - 2, 0, c + 2, 0, [[0, GOLD_DARK], [0.55, GOLD], [1, '#ffe9a6']]), 0.9 * k);
  }
  const beard = () => poly(ctx, [-7.8, 2.6, -2.6, 4.6, 2, 6.6, 6, 4.6, 9.2, 2.4, 9.8, 7, 8.6, 10.6, 9.2, 13, 6.6, 13.4, 5, 15.8, 2.8, 14.8, 1, 13.6, -0.8, 14.8, -3.2, 15.8, -5, 13.4, -8, 13, -7.2, 10.4, -8.4, 7]);
  beard();
  fillStroke(ctx, linGrad(ctx, 0, 3, 0, 15.5, [[0, '#2b180d'], [0.38, '#54392a'], [0.72, '#a9b7c2'], [1, '#ffffff']]), 1.3 * k);
  // three heavy locks, not a comb
  for (const [x0, xc, x1] of [[-3.6, -4.6, -1.2], [1.6, 1, 0.8], [6, 6.8, 2.8]]) {
    ctx.beginPath();
    ctx.moveTo(x0, 8.4);
    ctx.quadraticCurveTo(xc, 12, x1, 15);
    stroke(ctx, withAlpha('#24344a', 0.55), 0.6 * k + 0.1);
  }
  line(ctx, -0.5, 7, 4, 6.7, '#0d0806', 0.9 * k);
  // frosted moustache + brows
  for (const pts of [[1.9, 4.2, -1.6, 4, -6.4, 7.6, -2.8, 7.6, 1.6, 6.3], [2, 4.2, 5, 3.9, 9.2, 6.6, 6, 7.2, 2.2, 6.3]]) {
    blob(ctx, pts);
    fillStroke(ctx, '#e3eef7', 0.9 * k);
  }
  line(ctx, -3.6, -3.3, 0.9, -2.2, '#e3eef7', 0.8 * k + 0.2);
  line(ctx, 3.1, -2.4, 7.4, -3.4, '#e3eef7', 0.8 * k + 0.2);
  hat(ctx, k, flop);
}

// ----------------------------------------------------------------- guitar

const BODY = [8, -3.2, -1, -13, -19, -14.5, -22, -5.5, -12.5, -2, -18, 10.5, -2, 12.5, 8, 4];
const LIGHTS: [number, number, string][] = [
  [-8, -13.4, '#ffd24a'], [-15.6, -14, '#5cff8a'], [-20.8, -9.6, '#ff8a2b'], [-16.2, -3.4, '#8fe0ff'],
  [-14.8, 4, '#ffd24a'], [-13.6, 10.9, '#5cff8a'], [-6, 11.9, '#ff8a2b'], [2, 9, '#8fe0ff'],
];

function candyExplorer(ctx: Ctx, x: number, y: number, angle: number): { neckAt: (d: number) => Pt } {
  const L = 34;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // the crook of the cane is the headstock
  withGlow(ctx, fx.p, 5, () => {
    candy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(L - 2, 0);
      ctx.lineTo(L + 5.5, 0);
      ctx.arc(L + 5.5, -5.2, 5.2, Math.PI / 2, -Math.PI / 2 - 0.5, true);
    }, 4.2, 2.5);
  });
  for (const d of [1, 4.4]) stud(ctx, L + d, 3.4, 1, GOLD);
  withGlow(ctx, fx.p, 6, () => {
    poly(ctx, [4, -1.9, L, -1.6, L, 1.6, 4, 1.9]);
    fillStroke(ctx, '#2a1712', 1.4);
  });
  for (let d = 12; d < L; d += 4) line(ctx, d, -1.4, d, 1.4, withAlpha(GOLD, 0.75), 0.5);
  withGlow(ctx, fx.p, 10, () => {
    poly(ctx, BODY);
    fillStroke(ctx, SNOW, 1.8);
  });
  ctx.save();
  poly(ctx, BODY);
  ctx.clip();
  hazard(ctx, -26, -17, 40, 32, 3.6, SNOW, CANDY);
  ctx.fillStyle = linGrad(ctx, 0, -14, 0, 13, [[0, withAlpha('#ffffff', 0.28)], [0.4, withAlpha('#ffffff', 0)], [1, withAlpha('#30020a', 0.45)]]);
  ctx.fillRect(-26, -17, 40, 32);
  ctx.restore();
  poly(ctx, BODY);
  stroke(ctx, PAL.ink, 1.6);
  // black guard, gold hardware
  poly(ctx, [7, -3, -3, -4.6, -13, -3.4, -14.4, 3.4, -3, 4.8, 6.6, 3.4]);
  fillStroke(ctx, '#140b0b', 0.9);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-8.8, -2.8, 2.6, 5.6);
  ctx.fillRect(-2.8, -2.8, 2.6, 5.6);
  ctx.fillRect(-12.6, -2.4, 1.3, 4.8);
  withGlow(ctx, fx.p, 4, () => {
    for (let s = -1; s <= 1; s += 1) line(ctx, -12, s * 0.9, L + 2, s * 0.6, withAlpha('#ffffff', 0.9), 0.35);
  });
  // fairy lights stapled round the edge
  poly(ctx, LIGHTS.flatMap(([lx, ly]) => [lx, ly]), false);
  stroke(ctx, '#0f2a18', 0.7);
  for (const [lx, ly, c] of LIGHTS) bulb(ctx, lx, ly, 1.35, c);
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
  const sway = pose.run ? -Math.sin(pose.phase) * 1.8 : 0;

  drawLeg(ctx, cx - hw / 4, hy, back[0], back[1], b.legW, '#190e10', b.boots, fx.p);
  drawLeg(ctx, cx + hw / 4, hy, front[0], front[1], b.legW, b.pants, b.boots, fx.p);
  for (const f of [back, front]) {
    poly(ctx, [f[0] - 3.4, f[1] - 9, f[0] + 3.6, f[1] - 9.4, f[0] + 3.2, f[1] - 3, f[0] - 3.2, f[1] - 3]);
    fillStroke(ctx, b.boots, 1.2);
    line(ctx, f[0] - 2.4, f[1] - 4, f[0] + 3, f[1] - 4.2, GOLD, 1);
    fur(ctx, [f[0] - 3.6, f[1] - 9.6, f[0] + 3.8, f[1] - 10], 4.2, 0.9, 5);
  }

  ctx.save();
  ctx.translate(cx + 1, hdY);
  hairBack(ctx, 1);
  ctx.restore();

  // coat skirt under the belt, fur hem
  poly(ctx, [cx - hw / 2 - 1, hy - 1, cx + hw / 2 + 1, hy - 1, cx + hw / 2 + 4 + sway, hy + 8.5, cx - hw / 2 - 4 + sway, hy + 8.5]);
  fillStroke(ctx, linGrad(ctx, cx - 12, 0, cx + 12, 0, [[0, RED_DK], [1, RED]]), 1.5);
  line(ctx, cx + 1, hy + 1, cx + 1.4 + sway * 0.7, hy + 8, withAlpha('#2a0208', 0.8), 0.9);
  fur(ctx, [cx - hw / 2 - 4 + sway, hy + 9, cx + 1 + sway, hy + 10, cx + hw / 2 + 4 + sway, hy + 9], 4.6, 1, 14);

  // red leather, sleeves torn off
  const torso = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2];
  poly(ctx, torso);
  fillStroke(ctx, RED, 1.8);
  ctx.save();
  poly(ctx, torso);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#1c0207', 0.6), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.p, 0.95), 1.1);
  fur(ctx, [cx + 1, sy + 2, cx + 1, hy - 1], 4, 0.9, 15);
  // belt
  poly(ctx, [cx - hw / 2 - 1.6, hy - 2.4, cx + hw / 2 + 1.6, hy - 2.4, cx + hw / 2 + 1.8, hy + 2.6, cx - hw / 2 - 1.8, hy + 2.6]);
  fillStroke(ctx, LEATHER, 1.2);
  for (const dx of [-7.4, 9]) stud(ctx, cx + dx, hy + 0.1, 0.8, GOLD);
  poly(ctx, [cx - 3, hy - 3.4, cx + 5, hy - 3.4, cx + 5, hy + 3.6, cx - 3, hy + 3.6]);
  fillStroke(ctx, linGrad(ctx, cx - 3, hy - 3, cx + 5, hy + 3, [[0, '#ffe08a'], [0.5, GOLD], [1, GOLD_DARK]]), 1);

  // neck
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);

  // shoulders: ice spikes through ragged fur
  for (const [bx, tx, ty] of [[-9.6, -13.6, -9.5], [-12, -20, -4], [10.4, 14.6, -10], [13, 21.6, -4]]) shard(ctx, cx + bx, sy, cx + tx, sy + ty, 4.2, fx.p);
  fur(ctx, [cx - sw / 2 + 5, sy - 1.6, cx - sw / 2 - 0.4, sy + 0.6, cx - sw / 2 - 0.4, sy + 5], 5.2, 1, 18);
  fur(ctx, [cx + sw / 2 - 5, sy - 1.6, cx + sw / 2 + 0.6, sy + 0.6, cx + sw / 2 + 0.6, sy + 5], 5.2, 1, 19);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  headFront(ctx, b, 1, false, pose.strum, pose.run ? 1.6 + Math.cos(pose.phase * 2) * 1.4 : atk ? 3 : pose.bob * 0.8);
  ctx.restore();

  let angle = -0.38;
  const gx = cx - 3;
  let gy = hy - 3;
  if (atk) {
    angle += 0.18;
    gy += 2;
  }
  const gtr = candyExplorer(ctx, gx, gy, angle);
  const fret = gtr.neckAt(22);
  const strumHand: Pt = [gx + 1, gy - 1 + (atk ? 3 : 0)];
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 4.5];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 4.5];
  drawArm(ctx, shR[0], shR[1], fret[0], fret[1], 5, b.skin, b.skin, b.skin, 1);
  drawArm(ctx, shL[0], shL[1], strumHand[0], strumHand[1], 5, '#a1795c', '#ab8161', b.skin, -1);
  // black gauntlets with fur at the wrist
  const eR = elbowOf(shR[0], shR[1], fret[0], fret[1], 1);
  const eL = elbowOf(shL[0], shL[1], strumHand[0], strumHand[1], -1);
  cuff(ctx, eR, fret, 4.6, LEATHER, 0.3, 0.85);
  cuff(ctx, eL, strumHand, 4.6, LEATHER, 0.3, 0.85);
  furCuff(ctx, eR, fret, 0.36, 5, 3.4);
  furCuff(ctx, eL, strumHand, 0.36, 5, 3.4);
  hand(ctx, fret[0], fret[1], 5, LEATHER);
  hand(ctx, strumHand[0], strumHand[1], 5, LEATHER);
  if (atk) {
    const p = gtr.neckAt(47);
    frostBurst(ctx, p[0] - 2, p[1] - 12, 5, fx.p, 8);
  }
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 21.5;
  hairBack(ctx, 0.5);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, RED, 1.1);
  ctx.save();
  bustPath(ctx, shW, bt, bottom);
  ctx.clip();
  halftone(ctx, -24, bt, 48, bottom - bt, withAlpha('#1c0207', 0.6), 1.15, (px) => -px / shW + 0.2);
  // bare arms past the torn-off sleeves
  for (const side of [-1, 1]) {
    blob(ctx, [side * shW * 1.02, bottom + 4, side * shW * 1.02, bt + 10, side * shW * 0.8, bt + 9, side * shW * 0.76, bottom + 4]);
    ctx.fillStyle = side < 0 ? '#a1795c' : b.skin;
    ctx.fill();
  }
  ctx.restore();
  for (const [bx, tx, ty] of [[-12, -15.5, -7], [-16.5, -22.5, -1.5], [13, 16.5, -7.5], [17.5, 24, -1.5]]) shard(ctx, bx, bt + 5, tx, bt + ty, 4.8, fx.p, 0.7);
  fur(ctx, [-10, bt + 4, -16.5, bt + 6.5, -18, bt + 13, -17, bottom], 6.4, 0.6, 18);
  fur(ctx, [10.5, bt + 4, 17, bt + 6.5, 18.6, bt + 13, 17.6, bottom], 6.4, 0.6, 19);
  fur(ctx, [0.6, bt + 6, 0.6, bottom], 5.4, 0.6, 15);
  headFront(ctx, b, 0.5, true, 0, 0.6);
}

export const winterAsh: ThemedLook = { member: 'rhythm', skin: 'winterstorm', sprite, frame: { div: 47, y: 0.56 }, portrait, backdrop: blizzard, overlay: drift };
