/**
 * JUNKYARD RIOT — salvaged street armour (a big hazard-striped plate bolted
 * over one shoulder, a tyre-tread pad on the other, a sprayed chest plate),
 * a dented oil drum on chains instead of the marching snare, a bitten scrap
 * cymbal on a pole behind him, and open-end wrenches for sticks.
 */
import { BUILDS, drawArm, drawFace, drawHairFront, drawLeg, type Build, type Pose } from '../characters';
import { PAL, circle, distress, ellipse, fillStroke, halftone, line, linGrad, poly, rng, shade, stroke, withAlpha, withGlow, type Ctx } from '../paint';
import { CX, bustPath, cuff, dashes, elbowOf, fxOf, hand, hazard, legPoint, outside, rod, stance, stud, type Pt, type ThemedLook } from './kit';

const fx = fxOf('drums', 'junkyard');
const STEEL = '#7d878e';
const STEEL_DK = '#474f55';
const TREAD = '#1b1e21';
const RUST = '#8a4a1c';

const build = (): Build => ({ ...BUILDS.drums, pants: '#2b302e', boots: '#17191b' });

// ------------------------------------------------------------------- head

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  drawFace(ctx, 'drums', b, k, detail, strum, { glow: fx.p });
  // engine-oil smudges
  line(ctx, 4.6, 3.6, 7, 4.8, withAlpha('#0b0d0f', 0.6), 1.1 * k + 0.2);
  line(ctx, -4.6, 4.4, -3, 5.4, withAlpha('#0b0d0f', 0.5), 0.9 * k + 0.2);
  drawHairFront(ctx, 'drums', k, detail);
}

// ------------------------------------------------------------------ props

function scrapCymbal(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot: number, k = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const r = rng(31);
  const n = 24;
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let f = 0.93 + r() * 0.09;
    if (i === 5) f = 0.5; // the bite
    if (i === 4 || i === 6) f = 0.74;
    if (i === 15) f = 0.78;
    pts.push(Math.cos(a) * rx * f, Math.sin(a) * ry * f);
  }
  withGlow(ctx, fx.s, 3, () => {
    poly(ctx, pts);
    fillStroke(ctx, linGrad(ctx, -rx, 0, rx, 0, [[0, '#6a4a18'], [0.55, '#c9992f'], [1, '#8a6420']]), 1.3 * k);
  });
  ellipse(ctx, 0, 0, rx * 0.62, ry * 0.62);
  stroke(ctx, withAlpha(PAL.ink, 0.45), 0.5 * k);
  ctx.save();
  poly(ctx, pts);
  ctx.clip();
  distress(ctx, -rx, -ry, rx * 2, ry * 2, 12, 14, withAlpha(RUST, 0.85));
  ctx.restore();
  ellipse(ctx, 0, -ry * 0.2, rx * 0.22, ry * 0.5);
  fillStroke(ctx, '#dcb650', 0.7 * k);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.95, ry * 0.95, 0, -1.25, 0.45);
  stroke(ctx, withAlpha(fx.p, 0.9), 0.8 * k);
  ctx.restore();
}

function sparks(ctx: Ctx, x: number, y: number): void {
  withGlow(ctx, fx.s, 5, () => {
    for (const [a, len] of [[-2.5, 5.5], [-1.5, 6.5], [-0.5, 5], [0.6, 3.6], [2.8, 4]]) {
      line(ctx, x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6, x + Math.cos(a) * len, y + Math.sin(a) * len, fx.s, 0.8);
    }
    circle(ctx, x, y, 1.1);
    ctx.fillStyle = '#fff3d0';
    ctx.fill();
  });
}

function wrench(ctx: Ctx, h: Pt, ang: number, len = 14): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const ex = h[0] + c * len;
  const ey = h[1] + s * len;
  rod(ctx, h[0] - c * 2.5, h[1] - s * 2.5, ex, ey, '#b9c2c9', 1.6);
  // open-end jaws
  withGlow(ctx, fx.p, 5, () => {
    for (const sg of [-1, 1]) {
      rod(ctx, ex - s * sg * 1.2, ey + c * sg * 1.2, ex + c * 3.2 - s * sg * 1.7, ey + s * 3.2 + c * sg * 1.7, '#d3dae0', 1.2);
    }
  });
  circle(ctx, ex, ey, 2.1);
  fillStroke(ctx, '#c9d1d7', 0.9);
}

function oilDrum(ctx: Ctx, dx: number, T: number): void {
  const H = 14;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(dx - 11, T);
    ctx.lineTo(dx - 11, T + 4.5);
    ctx.lineTo(dx - 9, T + 7.4); // dent
    ctx.lineTo(dx - 11, T + 10.5);
    ctx.lineTo(dx - 11, T + H);
    ctx.quadraticCurveTo(dx, T + H + 5, dx + 11, T + H);
    ctx.lineTo(dx + 11, T);
    ctx.closePath();
  };
  withGlow(ctx, fx.p, 4, () => {
    body();
    fillStroke(ctx, linGrad(ctx, dx - 11, 0, dx + 11, 0, [[0, '#12303a'], [0.6, '#2c6273'], [1, '#17404c']]), 1.6);
  });
  ctx.save();
  body();
  ctx.clip();
  // hazard band between the ribs
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dx - 12, T + 5);
  ctx.quadraticCurveTo(dx, T + 9, dx + 12, T + 5);
  ctx.lineTo(dx + 12, T + 9.6);
  ctx.quadraticCurveTo(dx, T + 13.6, dx - 12, T + 9.6);
  ctx.closePath();
  ctx.clip();
  hazard(ctx, dx - 12, T + 4, 24, 11, 2.6, fx.s);
  ctx.restore();
  // rolled ribs
  for (const ry of [3.7, 10.1]) {
    for (const [c, lw] of [[PAL.ink, 2], ['#4f93a6', 0.8]] as const) {
      ctx.beginPath();
      ctx.moveTo(dx - 12, T + ry);
      ctx.quadraticCurveTo(dx, T + ry + 4.2, dx + 12, T + ry);
      stroke(ctx, c, lw);
    }
  }
  ctx.fillStyle = linGrad(ctx, dx - 11, 0, dx + 11, 0, [[0, 'rgba(0,0,0,0.5)'], [0.4, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.18)']]);
  ctx.fillRect(dx - 12, T - 2, 24, H + 10);
  distress(ctx, dx - 11, T + 1, 22, H + 4, 77, 22, withAlpha(RUST, 0.85));
  // oil drip
  poly(ctx, [dx + 4.6, T + 2, dx + 7.6, T + 2, dx + 7.2, T + 7.6, dx + 6.1, T + 9.4, dx + 5.2, T + 6]);
  ctx.fillStyle = '#050607';
  ctx.fill();
  ctx.restore();
  body();
  stroke(ctx, PAL.ink, 1.6);
  // lid with a glowing rim and a bung
  withGlow(ctx, fx.p, 6, () => {
    ellipse(ctx, dx, T, 11, 4);
    fillStroke(ctx, '#5b6d74', 1.4);
  });
  ellipse(ctx, dx, T, 11, 4);
  stroke(ctx, fx.p, 1);
  ellipse(ctx, dx, T, 7.6, 2.5);
  stroke(ctx, withAlpha(PAL.ink, 0.5), 0.5);
  ellipse(ctx, dx - 5.5, T - 0.4, 1.7, 0.8);
  fillStroke(ctx, '#1f272b', 0.5);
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

  // scrap cymbal on a pole strapped to his back
  const cym: Pt = [cx - 18.5, sy - 19];
  rod(ctx, cx - 5, hy - 5, cym[0] + 1.5, cym[1] + 1.5, STEEL_DK, 1.3);
  scrapCymbal(ctx, cym[0], cym[1], 10, 3.4, atk ? -0.42 : -0.2);
  stud(ctx, cym[0] + 0.4, cym[1] - 1.4, 0.9);

  const hipB: Pt = [cx - hw / 4, hy];
  const hipF: Pt = [cx + hw / 4, hy];
  drawLeg(ctx, hipB[0], hipB[1], back[0], back[1], b.legW, shade(b.pants, -0.25), b.boots, fx.p);
  drawLeg(ctx, hipF[0], hipF[1], front[0], front[1], b.legW, b.pants, b.boots, fx.p);
  // hazard tape round the back shin
  {
    const p0 = legPoint(hipB[0], hipB[1], back[0], back[1], 0.68);
    const p1 = legPoint(hipB[0], hipB[1], back[0], back[1], 0.86);
    cuff(ctx, p0, p1, b.legW, fx.s, 0, 1);
    line(ctx, (p0[0] + p1[0]) / 2 - 2.6, (p0[1] + p1[1]) / 2 + 0.8, (p0[0] + p1[0]) / 2 + 2.6, (p0[1] + p1[1]) / 2 - 0.8, '#0d0d0d', 1.1);
  }
  // bolted shin guard on the front leg
  {
    const p = legPoint(hipF[0], hipF[1], front[0], front[1], 0.78);
    poly(ctx, [p[0] - 2.2, p[1] - 3.4, p[0] + 3.6, p[1] - 3, p[0] + 3.2, p[1] + 2.6, p[0] - 2.4, p[1] + 2.2]);
    fillStroke(ctx, STEEL, 1.1);
    stud(ctx, p[0] + 0.6, p[1] - 0.4, 0.7, '#dfe5ea');
  }
  // steel toe caps
  for (const f of [back, front]) {
    ellipse(ctx, f[0] + 4.3, f[1] - 1.4, 2.4, 1.6);
    fillStroke(ctx, STEEL, 0.6);
  }

  // tank top
  const torso = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2];
  poly(ctx, torso);
  fillStroke(ctx, b.jacket, 1.8);
  ctx.save();
  poly(ctx, torso);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#000000', 0.45), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.p, 0.9), 1.1);
  // salvaged chest plate with a sprayed X
  poly(ctx, [cx - 5.2, sy + 3.6, cx + 6.6, sy + 2.6, cx + 7.2, sy + 11, cx - 4.6, sy + 12]);
  fillStroke(ctx, STEEL_DK, 1.2);
  for (const [bx, by] of [[cx - 3.8, sy + 4.8], [cx + 5.4, sy + 4], [cx + 5.8, sy + 9.8], [cx - 3.4, sy + 10.6]]) stud(ctx, bx, by, 0.6, '#dfe5ea');
  withGlow(ctx, fx.p, 3, () => {
    line(ctx, cx - 1.6, sy + 5.2, cx + 3.8, sy + 9.8, fx.p, 1.2);
    line(ctx, cx + 3.6, sy + 5, cx - 1.4, sy + 10, fx.p, 1.2);
  });

  // neck
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);

  // mismatched shoulders: hazard plate (lit side) + tyre-tread pad
  const plate = [cx + 2.5, sy - 0.5, cx + 7.5, sy - 5.5, cx + 11, sy - 9, cx + 12.5, sy - 4.8, cx + 16, sy - 3.6, cx + 18.6, sy + 3, cx + 15.2, sy + 9.4, cx + 8, sy + 7.6, cx + 4, sy + 4.6];
  const pad = [cx - 12.6, sy + 0.6, cx - 9, sy - 3.6, cx - 2.4, sy - 2.6, cx - 3.4, sy + 3.6, cx - 11.6, sy + 5.8];
  poly(ctx, pad);
  fillStroke(ctx, TREAD, 1.4);
  for (let i = 0; i < 4; i++) line(ctx, cx - 11 + i * 2.2, sy - 0.6 - i * 0.5, cx - 10.2 + i * 2.2, sy + 4.4 - i * 0.5, withAlpha('#8b949b', 0.6), 0.7);
  withGlow(ctx, fx.p, 3, () => {
    poly(ctx, plate);
    fillStroke(ctx, linGrad(ctx, cx + 3, sy - 6, cx + 16, sy + 9, [[0, '#9aa5ad'], [1, '#596269']]), 1.6);
  });
  ctx.save();
  poly(ctx, [cx + 16, sy - 3.6, cx + 18.6, sy + 3, cx + 15.2, sy + 9.4, cx + 8, sy + 7.6, cx + 8.8, sy + 4.4, cx + 13.4, sy + 5.6, cx + 15.2, sy + 2.4, cx + 13.2, sy - 3]);
  ctx.clip();
  hazard(ctx, cx + 6, sy - 5, 14, 16, 2.2, fx.s);
  ctx.restore();
  poly(ctx, plate);
  stroke(ctx, PAL.ink, 1.6);
  for (const [bx, by] of [[cx + 6.4, sy - 1], [cx + 10.6, sy - 5], [cx + 9.6, sy + 2.6]]) stud(ctx, bx, by, 0.8, '#e6ecf0');
  poly(ctx, [cx + 7.5, sy - 5.5, cx + 11, sy - 9, cx + 12.5, sy - 4.8, cx + 16, sy - 3.6], false);
  stroke(ctx, withAlpha(fx.p, 0.9), 0.9);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  headFront(ctx, b, 1, false, pose.strum);
  ctx.restore();

  // oil drum slung on chains
  const dx = cx + 1;
  const T = hy - 2;
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 2];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 2];
  for (const [x1, y1, x2, y2] of [[shL[0], shL[1] + 2, dx - 8.5, T - 0.5], [cx + 6.5, sy + 8, dx + 8.5, T - 0.5]]) {
    line(ctx, x1, y1, x2, y2, '#0b0d0f', 1.8);
    dashes(ctx, x1, y1, x2, y2, PAL.chrome, 0.9, 1.3, 1.3);
  }
  oilDrum(ctx, dx, T);

  // wrenches for sticks
  const hL: Pt = atk ? [cx - 9, sy - 9] : [cx - 5, hy - 4 - (pose.run ? 1 : 0)];
  const hR: Pt = atk ? [cx + 11, sy - 11] : [cx + 7, hy - 5 + (pose.bob > 0 ? 1 : 0)];
  wrench(ctx, hL, atk ? -2.2 : 0.35);
  wrench(ctx, hR, atk ? -1.0 : 2.7);
  outside(ctx, [plate, pad], () => {
    drawArm(ctx, shL[0], shL[1], hL[0], hL[1], 4, b.skin, b.skin, b.skin, -1);
    drawArm(ctx, shR[0], shR[1], hR[0], hR[1], 4, b.skin, b.skin, b.skin, 1);
  });
  // tyre-tread bracer + grip tape
  const eR = elbowOf(shR[0], shR[1], hR[0], hR[1], 1);
  const eL = elbowOf(shL[0], shL[1], hL[0], hL[1], -1);
  cuff(ctx, eR, hR, 3.6, TREAD, 0.2, 0.7);
  cuff(ctx, eL, hL, 3.6, PAL.bone, 0.45, 0.72);
  hand(ctx, hL[0], hL[1], 4, b.skin);
  hand(ctx, hR[0], hR[1], 4, b.skin);
  if (atk) sparks(ctx, hL[0] + Math.cos(-2.2) * 15, hL[1] + Math.sin(-2.2) * 15);
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 19;
  // scrap cymbal behind the shadow-side shoulder
  rod(ctx, -13.5, bt + 8, -15, -15.5, STEEL_DK, 0.9);
  scrapCymbal(ctx, -15, -17, 9.5, 3.2, -0.2, 0.6);
  stud(ctx, -14.8, -18.2, 0.7);

  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, b.jacket, 1.1);
  ctx.save();
  bustPath(ctx, shW, bt, bottom);
  ctx.clip();
  halftone(ctx, -24, bt, 48, bottom - bt, withAlpha('#000000', 0.5), 1.15, (px) => -px / shW + 0.2);
  // bare shadow-side arm
  poly(ctx, [-shW * 0.97, bottom, -shW * 0.97, bt + 12, -shW * 0.74, bt + 5, -shW * 0.6, bottom]);
  ctx.fillStyle = shade(b.skin, -0.25);
  ctx.fill();
  ctx.restore();
  // chest plate
  poly(ctx, [-6.5, bt + 9, 8, bt + 8, 8.6, bottom + 1, -6, bottom + 1]);
  fillStroke(ctx, STEEL_DK, 0.8);
  stud(ctx, -4.8, bt + 10.6, 0.6, '#dfe5ea');
  stud(ctx, 6.6, bt + 9.8, 0.6, '#dfe5ea');
  withGlow(ctx, fx.p, 4, () => {
    line(ctx, -2, bt + 11, 4.4, bt + 16.5, fx.p, 1);
    line(ctx, 4.2, bt + 10.8, -1.8, bt + 16.7, fx.p, 1);
  });
  // tyre-tread pad
  poly(ctx, [-20, bt + 8, -15, bt + 1, -6.5, bt + 2.5, -7.5, bt + 8.5, -18.5, bt + 13]);
  fillStroke(ctx, TREAD, 0.9);
  for (let i = 0; i < 5; i++) line(ctx, -17.6 + i * 2.3, bt + 4.6 - i * 0.5, -16.6 + i * 2.3, bt + 10.8 - i * 0.9, withAlpha('#8b949b', 0.6), 0.5);
  // hazard shoulder plate
  const plate = [4.5, bt + 2.5, 10, bt - 4.5, 14, bt - 9.5, 16, bt - 4, 21.5, bt - 2, 25, bt + 8, 21, bt + 17, 11.5, bt + 14, 6.5, bt + 9];
  withGlow(ctx, fx.p, 5, () => {
    poly(ctx, plate);
    fillStroke(ctx, linGrad(ctx, 5, bt - 6, 22, bt + 16, [[0, '#9aa5ad'], [1, '#596269']]), 1);
  });
  ctx.save();
  poly(ctx, [21.5, bt - 2, 25, bt + 8, 21, bt + 17, 11.5, bt + 14, 12.4, bt + 10, 18.6, bt + 12, 20.6, bt + 7, 18, bt - 1.6]);
  ctx.clip();
  hazard(ctx, 9, bt - 4, 18, 22, 2.4, fx.s);
  ctx.restore();
  poly(ctx, plate);
  stroke(ctx, PAL.ink, 1);
  line(ctx, 9, bt + 1.5, 15.5, bt + 5.5, withAlpha('#000000', 0.35), 0.4);
  for (const [bx, by] of [[8.6, bt + 3], [13.6, bt - 4.6], [12.4, bt + 6.6], [18.4, bt + 3]]) stud(ctx, bx, by, 0.8, '#e6ecf0');
  poly(ctx, [10, bt - 4.5, 14, bt - 9.5, 16, bt - 4, 21.5, bt - 2], false);
  stroke(ctx, withAlpha(fx.p, 0.9), 0.6);
  headFront(ctx, b, 0.5, true, 0);
}

export const junkyard: ThemedLook = { member: 'drums', skin: 'junkyard', sprite, frame: { div: 43, y: 0.5 }, portrait };
