/**
 * WINTERSTORM RIOT — the Nutcracker, wound too tight. A tall plumed shako with
 * the goggles strapped round it and the white spikes bursting out underneath,
 * a frogged parade coat with icicle-fringed epaulettes, candy-cane sticks, a
 * rope-tension snare, and a brass key turning in the middle of the back.
 */
import { BUILDS, drawArm, drawFace, drawLeg, type Build, type Pose } from '../../characters';
import { PAL, blob, circle, ellipse, fillStroke, halftone, line, linGrad, poly, stroke, withAlpha, withGlow, type Ctx } from '../../paint';
import { CX, bustPath, cuff, elbowOf, fxOf, hand, legPoint, stance, stud, type Pt, type ThemedLook } from '../kit';
import { GOLD, GOLD_DARK, ICE, SNOW, blizzard, candy, drift, frostBurst, fur, furCuff, icicle, icicleRow, snowCap, snowflake } from './frost';

const fx = fxOf('drums', 'winterstorm');
const COAT = '#1c5fa8';
const COAT_DK = '#123c70';
const SHAKO = '#132a52';
const BREECHES = '#dfeaf4';

const build = (): Build => ({ ...BUILDS.drums, jacket: COAT, pants: BREECHES, boots: '#14161c' });

// ------------------------------------------------------------------- head

function plume(ctx: Ctx, k: number, lean: number, top: number): void {
  const tip = -21 - top;
  withGlow(ctx, fx.p, 5, () => {
    // ostrich feather, tip curling back over itself
    blob(ctx, [-0.6, -20, -3.6, -23.4, -3.6, tip + 7, -6.6 + lean, tip + 1.4, -2.6 + lean, tip - 2.6, 3.4 + lean * 0.6, tip + 0.4, 5.4, tip + 7, 4.4, -23.6, 2.4, -20]);
    fillStroke(ctx, linGrad(ctx, 0, -20, 0, tip, [[0, fx.p], [0.45, ICE], [1, '#ffffff']]), 1.4 * k);
  });
  ctx.beginPath();
  ctx.moveTo(0.8, -21);
  ctx.quadraticCurveTo(1.6, tip + 4, -2.6 + lean, tip + 1);
  stroke(ctx, withAlpha('#2a6fb0', 0.75), 0.6 * k + 0.1);
  for (const [y, x1, x2] of [[-23.6, -2.2, 3.6], [tip + 7.6, -2.2, 4.2]]) {
    line(ctx, 0.9, y, x1, y - 2, withAlpha('#2a6fb0', 0.5), 0.45 * k + 0.1);
    line(ctx, 1.1, y, x2, y - 2.4, withAlpha('#2a6fb0', 0.5), 0.45 * k + 0.1);
  }
}

function shako(ctx: Ctx, k: number, lean: number, top = 14): void {
  plume(ctx, k, lean, top);
  // crown, flaring to the top
  const crown = [-8.8, -5.6, -10.4, -20.4, 11.6, -21.4, 10, -6.4];
  poly(ctx, crown);
  fillStroke(ctx, linGrad(ctx, -10, 0, 11, 0, [[0, '#0b1a36'], [0.6, SHAKO], [1, '#2a5796']]), 1.6 * k);
  line(ctx, 11.2, -20.4, 9.8, -7.4, withAlpha(fx.p, 0.95), 0.9 * k);
  // gold bands and swagged cord
  for (const [y0, y1, w] of [[-19.6, -20.6, 2], [-6.8, -7.6, 1.8]]) {
    const s = y0 < -15 ? 10.2 : 9;
    line(ctx, -s, y0, s + 1.2, y1, PAL.ink, w + 1.2 * k);
    line(ctx, -s, y0, s + 1.2, y1, GOLD, w);
    line(ctx, -s, y0 - 0.4, s + 1.2, y1 - 0.4, withAlpha('#fff2bd', 0.85), 0.5 * k);
  }
  // sigil badge
  withGlow(ctx, fx.p, 4, () => snowflake(ctx, 0.8, -15, 3.9, SNOW, 0.8 * k + 0.2, 0, 1 * k + 0.2));
  snowCap(ctx, -10.8, -20.8, 12, -21.8, 2.3, 0.85 * k, 38);
  // visor
  blob(ctx, [-9.4, -6.6, 0, -6.4, 10.6, -7.4, 12.6, -4.6, 3, -3.4, -9.4, -3.6]);
  fillStroke(ctx, '#0a0d14', 1.2 * k);
  line(ctx, 1, -5.4, 10.6, -6, withAlpha(ICE, 0.7), 0.5 * k + 0.1);
}

function goggles(ctx: Ctx, k: number): void {
  poly(ctx, [-9.2, -11.4, 10.4, -12.4, 10.2, -9.6, -9.1, -8.6]);
  fillStroke(ctx, '#1a1f22', 1 * k);
  withGlow(ctx, fx.p, 6, () => {
    for (const [x, y] of [[-3, -10], [5, -10.5]]) {
      ellipse(ctx, x, y, 3.3, 2.7);
      fillStroke(ctx, fx.p, 1.1 * k);
      ellipse(ctx, x, y, 3.3, 2.7);
      stroke(ctx, GOLD, 0.6 * k);
    }
  });
  for (const [x, y] of [[-3.9, -11], [4.1, -11.5]]) {
    ellipse(ctx, x, y, 1, 0.65);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number, lean: number, top?: number): void {
  // the white crown has nowhere to go but sideways
  withGlow(ctx, fx.p, 4, () => {
    for (const pts of [
      [-7, 3, -13, 5.4, -10, 0.6, -16.4, -1, -10.4, -4, -15, -8.6, -7.4, -7.4],
      [8, 2.4, 13.6, 4.4, 11, 0, 16.8, -2, 11.2, -4.8, 15, -9, 8.4, -8],
    ]) {
      poly(ctx, pts);
      fillStroke(ctx, '#eefcff', 1.5 * k);
    }
  });
  drawFace(ctx, 'drums', b, k, detail, strum, {
    glow: fx.p,
    makeup: () => {
      // rouged doll cheeks
      for (const [x, y] of [[-3.7, 3.4], [6.4, 3.2]]) {
        circle(ctx, x, y, 1.75);
        ctx.fillStyle = withAlpha('#e8364a', 0.72);
        ctx.fill();
      }
    },
  });
  // the hinged jaw
  for (const x of [-1.5, 5]) line(ctx, x, 5.8, x + (x < 0 ? 0.2 : -0.5), 8.6, PAL.ink, 0.6 * k + 0.25);
  // spiky fringe squeezed out under the visor
  poly(ctx, [-8.6, -6, -7.6, -0.4, -5.6, -4, -3.6, -1.4, -1.8, -4.2, 0.6, -2.2, 2.4, -4.4, 5, -2, 6.4, -4.6, 8.8, -0.8, 9.6, -6.4]);
  fillStroke(ctx, '#eefcff', 1.1 * k);
  shako(ctx, k, lean, top);
  goggles(ctx, k);
}

// ------------------------------------------------------------------ props

/** Brass wind-up key; `turn` spins it about its shaft (seen side-on). */
function windKey(ctx: Ctx, x: number, y: number, turn: number, s = 1, k = 1): void {
  const c = Math.cos(turn);
  const spread = 4.8 * s * c;
  const thick = (1.7 + 1.5 * Math.abs(c)) * s;
  line(ctx, x + 11 * s, y + 0.6 * s, x, y, PAL.ink, 3.4 * s * (0.6 + 0.4 * k));
  line(ctx, x + 11 * s, y + 0.6 * s, x, y, GOLD_DARK, 1.9 * s);
  withGlow(ctx, '#ffcf5a', 3, () => {
    for (const m of [-1, 1]) {
      ellipse(ctx, x - 1.2 * s, y + spread * m, 3.4 * s, Math.max(1.5 * s, thick * 1.15));
      fillStroke(ctx, linGrad(ctx, x - 4 * s, y - 7 * s, x + 3 * s, y + 7 * s, [[0, '#ffeaa0'], [0.5, GOLD], [1, GOLD_DARK]]), 1.3 * k);
    }
  });
  if (Math.abs(c) > 0.35) {
    for (const m of [-1, 1]) {
      ellipse(ctx, x - 1.2 * s, y + spread * m, 1.3 * s, 1.2 * s * Math.abs(c));
      ctx.fillStyle = '#1a1206';
      ctx.fill();
    }
  }
  circle(ctx, x, y, 1.7 * s);
  fillStroke(ctx, GOLD, 0.9 * k);
}

/** Epaulette: brass board with a fringe of icicles. */
function epaulette(ctx: Ctx, x: number, y: number, side: number, s = 1, k = 1): void {
  for (let i = 0; i < 5; i++) icicle(ctx, x + side * (-3 + i * 1.9) * s, y + (0.6 + i * 0.45) * s, (5.6 - Math.abs(i - 2.5) * 0.5) * s, 2.1 * s, 0.9 * k);
  ellipse(ctx, x, y, 5.6 * s, 2.5 * s, side * 0.24);
  fillStroke(ctx, linGrad(ctx, x - 5 * s, y - 2 * s, x + 5 * s, y + 2 * s, [[0, '#ffe79a'], [0.5, GOLD], [1, GOLD_DARK]]), 1.2 * k);
  ellipse(ctx, x, y - 0.3 * s, 3.4 * s, 1.2 * s, side * 0.24);
  stroke(ctx, withAlpha(PAL.ink, 0.55), 0.5 * k);
}

function snare(ctx: Ctx, dx: number, T: number): void {
  const H = 9.5;
  const W = 12.4;
  icicleRow(ctx, dx - W + 1, T + H + 1.4, dx + W - 1, T + H + 1.4, 8, 5.4, 0.9, 33);
  const shell = () => {
    ctx.beginPath();
    ctx.moveTo(dx - W, T);
    ctx.lineTo(dx - W, T + H);
    ctx.quadraticCurveTo(dx, T + H + 4.6, dx + W, T + H);
    ctx.lineTo(dx + W, T);
    ctx.closePath();
  };
  withGlow(ctx, fx.p, 5, () => {
    shell();
    fillStroke(ctx, linGrad(ctx, dx - W, 0, dx + W, 0, [[0, '#5c0913'], [0.62, '#c8162c'], [1, '#8f0e1f']]), 1.6);
  });
  ctx.save();
  shell();
  ctx.clip();
  // tension ropes
  const sag = (v: number) => (1 - (v / W) ** 2) * 2.2;
  for (let v = -W - 1; v < W; v += 6.4) {
    for (const [a, z] of [[v, v + 3.2], [v + 6.4, v + 3.2]]) line(ctx, dx + a, T + 1.6 + sag(a), dx + z, T + H + sag(z), SNOW, 0.95);
  }
  ctx.restore();
  // brass hoops
  for (const [y, w] of [[T + H, 2.4], [T + 0.8, 2.2]]) {
    for (const [c, lw] of [[PAL.ink, w + 1.2], [GOLD, w]] as const) {
      ctx.beginPath();
      ctx.moveTo(dx - W, y);
      ctx.quadraticCurveTo(dx, y + 4.6, dx + W, y);
      stroke(ctx, c, lw);
    }
  }
  withGlow(ctx, fx.p, 6, () => {
    ellipse(ctx, dx, T, W, 4.2);
    fillStroke(ctx, SNOW, 1.4);
  });
  ellipse(ctx, dx, T, W, 4.2);
  stroke(ctx, fx.p, 1);
  ctx.save();
  ctx.translate(dx, T);
  ctx.scale(1, 0.36);
  snowflake(ctx, 0, 0, 8, withAlpha(fx.p, 0.6), 0.9, 0.3, 0);
  ctx.restore();
}

function caneStick(ctx: Ctx, h: Pt, ang: number, len = 13): Pt {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const flip = c < 0 ? 1 : -1; // the crook always curls upward
  const ex = h[0] + c * len;
  const ey = h[1] + s * len;
  const r = 2.7;
  withGlow(ctx, fx.p, 4, () => {
    candy(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(h[0] - c * 2.5, h[1] - s * 2.5);
      ctx.lineTo(ex, ey);
      const mx = ex - s * r * flip;
      const my = ey + c * r * flip;
      const a0 = Math.atan2(ey - my, ex - mx);
      ctx.arc(mx, my, r, a0, a0 + flip * 3.5, flip < 0);
    }, 2.1, 1.7);
  });
  return [ex, ey];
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

  // the key winds down in time with whatever he is doing
  const turn = pose.run ? pose.phase / 2 + 0.2 : atk ? 1.25 : pose.bob * 0.55;
  windKey(ctx, cx - 17.5, sy + 8.5, turn);

  // coat tails
  const sway = pose.run ? -Math.sin(pose.phase) * 2 : 0;
  for (const side of [-1, 1]) {
    poly(ctx, [cx + side * 1.5, hy - 1, cx + side * (hw / 2 + 2), hy - 1, cx + side * 10 + sway, hy + 14, cx + side * 6 + sway, hy + 17, cx + side * 2.5, hy + 8]);
    fillStroke(ctx, side < 0 ? COAT_DK : COAT, 1.4);
    line(ctx, cx + side * (hw / 2 + 2), hy, cx + side * 10 + sway, hy + 14, GOLD, 0.9);
  }

  // white breeches, tall boots
  [[cx - hw / 4, back, '#a3b7cb'], [cx + hw / 4, front, BREECHES]].forEach(([hx, f, c]) => {
    const [fxx, fy] = f as Pt;
    drawLeg(ctx, hx as number, hy, fxx, fy, b.legW, c as string, b.boots, fx.p);
    const p0 = legPoint(hx as number, hy, fxx, fy, 0.82);
    const p1 = legPoint(hx as number, hy, fxx, fy, 1);
    cuff(ctx, p0, p1, b.legW + 0.8, b.boots, 0, 1);
    cuff(ctx, p0, p1, b.legW + 1.4, GOLD, 0, 0.3);
  });

  // parade coat
  const torso = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2];
  poly(ctx, torso);
  fillStroke(ctx, COAT, 1.8);
  ctx.save();
  poly(ctx, torso);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#04122a', 0.55), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.p, 0.95), 1.1);
  // crossbelt + frogging
  line(ctx, cx - 6, sy, cx + 7, hy - 2, PAL.ink, 3.4);
  line(ctx, cx - 6, sy, cx + 7, hy - 2, SNOW, 2.1);
  for (const dy of [5, 8.6, 12.2]) {
    line(ctx, cx - 3.6, sy + dy + 0.6, cx + 5.4, sy + dy, PAL.ink, 1.9);
    line(ctx, cx - 3.6, sy + dy + 0.6, cx + 5.4, sy + dy, GOLD, 1);
    stud(ctx, cx - 3.6, sy + dy + 0.6, 0.8, GOLD);
    stud(ctx, cx + 5.4, sy + dy, 0.8, GOLD);
  }

  // stiff collar
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);
  poly(ctx, [cx - 5, sy - 4, cx + 7, sy - 4.4, cx + 7.4, sy + 0.6, cx - 5.4, sy + 0.8]);
  fillStroke(ctx, COAT_DK, 1.2);
  line(ctx, cx - 4.8, sy - 3.6, cx + 6.8, sy - 4, GOLD, 0.9);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  headFront(ctx, b, 1, false, pose.strum, pose.run ? -1.6 - Math.sin(pose.phase * 2) * 0.8 : atk ? 1.6 : -pose.bob * 0.7);
  ctx.restore();

  const dx = cx + 1;
  const T = hy - 1;
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 2];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 2];
  snare(ctx, dx, T);

  const hL: Pt = atk ? [cx - 10, sy - 8] : [cx - 6, T - 3 - (pose.run ? 1 : 0)];
  const hR: Pt = atk ? [cx + 12, sy - 9] : [cx + 8, T - 4 + (pose.bob > 0 ? 1 : 0)];
  const tipL = caneStick(ctx, hL, atk ? -2.3 : 0.3);
  caneStick(ctx, hR, atk ? -0.85 : 2.8);
  drawArm(ctx, shL[0], shL[1], hL[0], hL[1], 4.2, COAT_DK, COAT_DK, SNOW, -1);
  drawArm(ctx, shR[0], shR[1], hR[0], hR[1], 4.2, COAT, COAT, SNOW, 1);
  furCuff(ctx, elbowOf(shL[0], shL[1], hL[0], hL[1], -1), hL, 0.55, 4, 3.2);
  furCuff(ctx, elbowOf(shR[0], shR[1], hR[0], hR[1], 1), hR, 0.55, 4, 3.2);
  hand(ctx, hL[0], hL[1], 4, SNOW);
  hand(ctx, hR[0], hR[1], 4, SNOW);
  epaulette(ctx, cx - sw / 2 + 0.4, sy + 0.2, -1);
  epaulette(ctx, cx + sw / 2 + 0.2, sy + 0.2, 1);
  if (atk) frostBurst(ctx, tipL[0] - 1, tipL[1] - 1, 5, fx.p, 13);
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 19;
  windKey(ctx, -20.5, bt + 3, 0.1, 1.05, 0.6);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, COAT, 1.1);
  ctx.save();
  bustPath(ctx, shW, bt, bottom);
  ctx.clip();
  halftone(ctx, -24, bt, 48, bottom - bt, withAlpha('#04122a', 0.6), 1.15, (px) => -px / shW + 0.2);
  line(ctx, -13, bt + 4, 10, bottom + 3, PAL.ink, 5.4);
  line(ctx, -13, bt + 4, 10, bottom + 3, SNOW, 4);
  ctx.restore();
  for (const dy of [9, 13.4, 17.8]) {
    line(ctx, -6.4, bt + dy + 0.5, 7.6, bt + dy, PAL.ink, 2.2);
    line(ctx, -6.4, bt + dy + 0.5, 7.6, bt + dy, GOLD, 1.3);
    stud(ctx, -6.4, bt + dy + 0.5, 1.2, GOLD);
    stud(ctx, 7.6, bt + dy, 1.2, GOLD);
  }
  // collar
  poly(ctx, [-6.6, bt - 1.6, 7.4, bt - 1.6, 9, bt + 6, -8.2, bt + 6]);
  fillStroke(ctx, COAT_DK, 0.9);
  line(ctx, -6.2, bt - 0.8, 7, bt - 0.8, GOLD, 0.9);
  snowflake(ctx, 0.4, bt + 3, 1.9, SNOW, 0.45, 0, 0.6);
  fur(ctx, [-9.4, bt + 6.4, 0.4, bt + 7.6, 10.2, bt + 6.4], 3.4, 0.6, 31);
  epaulette(ctx, -15.6, bt + 5, -1, 1.45, 0.6);
  epaulette(ctx, 16.4, bt + 5, 1, 1.45, 0.6);
  headFront(ctx, b, 0.5, true, 0, 0, 10.5);
}

export const winterRiot: ThemedLook = { member: 'drums', skin: 'winterstorm', sprite, frame: { div: 49, y: 0.6 }, portrait, backdrop: blizzard, overlay: drift };
