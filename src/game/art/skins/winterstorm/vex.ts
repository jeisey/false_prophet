/**
 * WINTERSTORM VEX — Jack Frost. The swept crown has frozen into icicles, ice
 * shards erupt through the fur on his shoulders, a striped scarf never stops
 * blowing, and the V is two blades of clear ice with an aurora trapped inside.
 */
import { BUILDS, drawArm, drawFace, drawLeg, type Build, type Pose } from '../../characters';
import { PAL, blob, circle, ellipse, fillStroke, halftone, line, linGrad, poly, stroke, withAlpha, withGlow, type Ctx } from '../../paint';
import { CX, bustPath, elbowOf, fxOf, hand, stance, type Pt, type ThemedLook } from '../kit';
import { ICE, SNOW, blizzard, drift, frostBurst, fur, furCuff, icicle, ribbon, shard, snowflake } from './frost';

const fx = fxOf('lead', 'winterstorm');
const COAT = '#24215a';
const COAT_DK = '#17153d';
const SCARF = '#6a3fe0';
const SHIRT = '#0d0c1e';

const build = (): Build => ({ ...BUILDS.lead, skin: '#dfeaff', skinShade: '#87a0dc', jacket: COAT, pants: '#1a1a30', boots: '#12111f' });

// ------------------------------------------------------------------- head

/** Icicle crown: base, tip, base, tip ... (every odd point is a tip). */
const CROWN = [-8, 3.5, -14.5, -2.5, -9, -5.5, -17, -13, -8.4, -10.6, -11.5, -21, -3.8, -13.4, -2.6, -25.5, 2.6, -13.8, 9, -24, 8.4, -12.2, 16.5, -16.5, 10.6, -8, 15.5, -4, 9, -1.2];

function hairBack(ctx: Ctx, k: number): void {
  const g = ctx.createRadialGradient(1, -3, 5, 1, -3, 23);
  g.addColorStop(0, '#1d1650');
  g.addColorStop(0.34, '#5147cf');
  g.addColorStop(0.68, ICE);
  g.addColorStop(1, '#ffffff');
  withGlow(ctx, fx.p, 5, () => {
    poly(ctx, CROWN);
    fillStroke(ctx, g, 1.6 * k);
  });
  // each spike is a cut crystal: shadow face + bright ridge
  for (let i = 1; i < CROWN.length / 2 - 1; i += 2) {
    const [ax, ay, tx, ty, bx, by] = CROWN.slice((i - 1) * 2, (i + 2) * 2);
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    poly(ctx, [ax, ay, tx, ty, mx, my]);
    ctx.fillStyle = withAlpha('#120e45', 0.38);
    ctx.fill();
    line(ctx, mx, my, mx + (tx - mx) * 0.92, my + (ty - my) * 0.92, withAlpha('#ffffff', 0.85), 0.5 * k + 0.1);
  }
}

function head(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  hairBack(ctx, k);
  drawFace(ctx, 'lead', b, k, detail, strum, {
    glow: fx.s,
    makeup: () => {
      // indigo sockets
      ctx.fillStyle = withAlpha('#2a2478', 0.72);
      blob(ctx, [-4.2, -1.8, -0.6, -2.8, 2, -0.6, 0.6, 1.7, -3.2, 1.5]);
      ctx.fill();
      blob(ctx, [2.5, -2.1, 6.2, -2.6, 8, -0.4, 6.8, 1.7, 3.1, 1.3]);
      ctx.fill();
      // one flake that never melted
      if (detail) snowflake(ctx, 5.7, 3.7, 1.9, '#ffffff', 0.4, 0.3, 0);
    },
  });
  if (strum <= 0.5) {
    ellipse(ctx, 1.8, 6.3, 2.1, 0.8);
    ctx.fillStyle = '#4b52b8';
    ctx.fill();
  }
  // frozen bangs, one long icicle over the right eye
  withGlow(ctx, fx.p, 3, () => {
    poly(ctx, [-8.2, -3.5, -6.4, -10, 2, -11.6, 9.2, -8, 10.6, -1, 8.4, 4.8, 6.2, -2.2, 4, 2.4, 2, -3.2, -1, -0.2, -3, -5.2, -6, 0]);
    fillStroke(ctx, linGrad(ctx, 0, -11, 0, 4, [[0, '#2c2480'], [0.45, '#6d63ea'], [1, '#e2f8ff']]), 1.4 * k);
  });
  poly(ctx, [-4.5, -9.4, 3, -8.8, 6.6, -4.4, 8.3, 3], false);
  stroke(ctx, withAlpha('#ffffff', 0.8), 0.6 * k + 0.1);
}

// ----------------------------------------------------------------- guitar

const UPPER = [9, -3, -3, -10.5, -22, -18.5, -16, -10.5, -19, -8.5, -4.5, 0];
const LOWER = [9, 3, -3, 10.5, -21, 18, -15.5, 10, -18.5, 8, -4.5, 0];

function auroraV(ctx: Ctx, x: number, y: number, angle: number): { neckAt: (d: number) => Pt } {
  const L = 34;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const at = (lx: number, ly: number): Pt => [x + lx * cos - ly * sin, y + lx * sin + ly * cos];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // black-ice neck with frost-lit frets
  withGlow(ctx, fx.p, 6, () => {
    poly(ctx, [4, -1.8, L, -1.4, L, 1.4, 4, 1.8]);
    fillStroke(ctx, '#15163a', 1.4);
  });
  for (let d = 12; d < L; d += 4) line(ctx, d, -1.3, d, 1.3, withAlpha(ICE, 0.75), 0.5);
  // headstock: a cluster of shards
  shard(ctx, L + 1, -1, L + 6, -7, 3, fx.p);
  shard(ctx, L + 1, 1, L + 7, 5, 2.8, fx.p);
  shard(ctx, L - 0.5, 0, L + 13.5, -1, 4.4, fx.p);
  // the two blades
  const aurora = linGrad(ctx, -22, -14, 9, 8, [[0, '#f0fdff'], [0.26, '#7ff0e2'], [0.52, '#58a8ff'], [0.78, '#8b5cff'], [1, '#e08bff']]);
  withGlow(ctx, fx.p, 10, () => {
    for (const blade of [LOWER, UPPER]) {
      poly(ctx, blade);
      fillStroke(ctx, aurora, 1.8);
    }
  });
  // facets
  for (const [pts, c, a] of [
    [[9, 3, -3, 10.5, -8, 4.4, -4.5, 0], '#141a6e', 0.34],
    [[-3, 10.5, -21, 18, -8, 4.4], '#ffffff', 0.24],
    [[-21, 18, -15.5, 10, -18.5, 8, -8, 4.4], '#141a6e', 0.42],
    [[9, -3, -3, -10.5, -8, -4.8, -4.5, 0], '#ffffff', 0.2],
    [[-3, -10.5, -22, -18.5, -8, -4.8], '#ffffff', 0.42],
    [[-22, -18.5, -16, -10.5, -19, -8.5, -8, -4.8], '#141a6e', 0.3],
  ] as [number[], string, number][]) {
    poly(ctx, pts);
    ctx.fillStyle = withAlpha(c, a);
    ctx.fill();
  }
  for (const m of [-1, 1]) {
    line(ctx, -8, 4.6 * m, -3, 10.5 * m, withAlpha('#ffffff', 0.6), 0.45);
    line(ctx, -8, 4.6 * m, m < 0 ? -22 : -21, 18.2 * m, withAlpha('#ffffff', 0.7), 0.5);
    line(ctx, -8, 4.6 * m, 6, 1.4 * m, withAlpha('#ffffff', 0.4), 0.4);
  }
  poly(ctx, [9, -3, -3, -10.5, -22, -18.5], false);
  stroke(ctx, '#ffffff', 1.1);
  // string bed
  poly(ctx, [8, -2.4, -4, -2.8, -13.5, -2, -13.5, 2, -4, 2.8, 8, 2.4]);
  fillStroke(ctx, SHIRT, 0.7);
  ctx.fillStyle = ICE;
  ctx.fillRect(-8.6, -2.1, 2, 4.2);
  ctx.fillRect(-2.6, -2.1, 2, 4.2);
  ctx.fillStyle = PAL.chrome;
  ctx.fillRect(-12.4, -2, 1.2, 4);
  withGlow(ctx, fx.s, 4, () => {
    for (let s = -1; s <= 1; s += 1) line(ctx, -11.8, s * 0.8, L + 2, s * 0.6, withAlpha('#ffffff', 0.9), 0.35);
  });
  ctx.restore();
  // icicles hang off the upper blade whichever way the guitar points
  for (const [lx, ly, len] of [[-20.2, -15.2, 4.6], [-17.2, -9.4, 7], [-13.6, -5.4, 4.8]]) {
    const p = at(lx, ly);
    icicle(ctx, p[0], p[1], len, 2.5, 0.85);
  }
  return { neckAt: (d: number) => at(d, 0) };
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

  // scarf tails: always caught in the storm, streaming flat at a run
  const ph = pose.run ? pose.phase * 2 : pose.bob * 1.1 + (atk ? 2 : 0);
  const lift = pose.run ? -0.02 : atk ? -0.3 : 0.3;
  ribbon(ctx, cx - 3, sy + 1.5, 24, Math.PI - lift - 0.34, 4.6, ph + 1.4, '#3d2496', ICE);
  ribbon(ctx, cx - 3, sy - 0.5, 31, Math.PI - lift, 5.6, ph, SCARF, SNOW);

  // swallow tails freezing solid at the points
  const sway = pose.run ? -Math.sin(pose.phase) * 2.5 : 0;
  for (const side of [-1, 1]) {
    const o = sway + side * (atk ? 3 : 0);
    poly(ctx, [
      cx + side * 1.5, hy - 1, cx + side * (hw / 2 + 1.5), hy - 2, cx + side * 12 + o, 65,
      cx + side * 15 + o, 81, cx + side * 11.2 + o, 73, cx + side * 9 + o, 82,
      cx + side * 6.4 + o * 0.6, 72, cx + side * 4.2 + o * 0.5, 79, cx + side * 1.5, 66,
    ]);
    fillStroke(ctx, linGrad(ctx, 0, hy, 0, 82, [[0, side < 0 ? COAT_DK : COAT], [0.45, side < 0 ? '#2a2676' : '#4038a8'], [0.75, '#86bff5'], [1, '#ffffff']]), 1.5);
    line(ctx, cx + side * (hw / 2 + 1.5), hy + 1, cx + side * 12.6 + o, 71, withAlpha(side > 0 ? fx.s : fx.p, side > 0 ? 0.9 : 0.5), 0.8);
  }

  drawLeg(ctx, cx - hw / 4, hy, back[0], back[1], b.legW, '#121224', b.boots, fx.p);
  drawLeg(ctx, cx + hw / 4, hy, front[0], front[1], b.legW, b.pants, b.boots, fx.p);
  for (const f of [back, front]) fur(ctx, [f[0] - 3, f[1] - 6.2, f[0] + 2.8, f[1] - 6.6], 3.4, 0.9, 5);

  // fitted coat
  const torso = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2];
  poly(ctx, torso);
  fillStroke(ctx, COAT, 1.8);
  ctx.save();
  poly(ctx, torso);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#000000', 0.45), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.s, 0.9), 1.1);
  poly(ctx, [cx - 2, sy, cx + 4, sy, cx + 2.6, hy + 1, cx - 1, hy + 1]);
  fillStroke(ctx, SHIRT, 0.8);
  for (let yy = sy + 10; yy < hy - 1; yy += 3.4) line(ctx, cx - 1.2, yy, cx + 3, yy, withAlpha(fx.s, 0.85), 0.8);
  // belt of ice links
  ctx.beginPath();
  ctx.moveTo(cx - hw / 2, hy);
  ctx.quadraticCurveTo(cx + 1, hy + 4, cx + hw / 2, hy);
  stroke(ctx, fx.s, 1);

  // neck
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);

  // ice erupting through the shoulders
  shard(ctx, cx - 9, sy + 1, cx - 19, sy - 3, 4, fx.p);
  shard(ctx, cx - 8, sy + 0.5, cx - 15.5, sy - 11, 4.6, fx.p);
  withGlow(ctx, fx.p, 4, () => {
    shard(ctx, cx + 9.5, sy + 1.5, cx + 23, sy - 2.5, 4.6, fx.p);
    shard(ctx, cx + 7.5, sy, cx + 13.5, sy - 19, 5, fx.p);
    shard(ctx, cx + 9, sy + 0.5, cx + 20, sy - 12, 5.4, fx.p);
  });
  // fur mantle
  fur(ctx, [cx - 11.5, sy + 4, cx - 8, sy, cx - 2.5, sy + 2.2, cx + 1, sy + 5.6, cx + 5, sy + 2.2, cx + 10, sy, cx + 13.5, sy + 4], 5.6, 1, 9);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  ctx.rotate(atk ? 0.12 : 0);
  head(ctx, b, 1, false, pose.strum);
  ctx.restore();
  // scarf wrapped at the throat
  blob(ctx, [cx - 6.5, sy - 4, cx + 1, sy - 2.4, cx + 8, sy - 4.4, cx + 8.6, sy - 0.4, cx + 1, sy + 2, cx - 7, sy + 0.2]);
  fillStroke(ctx, SCARF, 1.3);
  line(ctx, cx - 2.6, sy - 2.4, cx - 3.2, sy + 0.4, SNOW, 1.5);
  line(ctx, cx + 3.8, sy - 2.4, cx + 4.2, sy + 0.4, SNOW, 1.5);
  snowflake(ctx, cx + 1, sy + 6.4, 2.9, SNOW, 0.7);

  let angle = -0.55;
  const gx = cx - 3;
  let gy = hy - 3;
  if (atk) {
    angle -= 0.45;
    gy -= 3;
  }
  const gtr = auroraV(ctx, gx, gy, angle);
  const fret = gtr.neckAt(22);
  const strumHand: Pt = [gx + 1, gy - 1 + (atk ? 3 : 0)];
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 4];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 4];
  drawArm(ctx, shR[0], shR[1], fret[0], fret[1], 4, COAT, COAT, b.skin, 1);
  drawArm(ctx, shL[0], shL[1], strumHand[0], strumHand[1], 4, COAT_DK, COAT_DK, b.skin, -1);
  furCuff(ctx, elbowOf(shR[0], shR[1], fret[0], fret[1], 1), fret, 0.62, 4, 3.2);
  furCuff(ctx, elbowOf(shL[0], shL[1], strumHand[0], strumHand[1], -1), strumHand, 0.62, 4, 3.2);
  hand(ctx, fret[0], fret[1], 4, b.skin);
  hand(ctx, strumHand[0], strumHand[1], 4, b.skin);
  if (atk) {
    const p = gtr.neckAt(43);
    frostBurst(ctx, p[0], p[1], 6, fx.p);
  }
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 19;
  ribbon(ctx, -6, bt + 2, 24, Math.PI + 0.22, 6, 0.6, SCARF, SNOW, 0.6);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, COAT, 1.1);
  ctx.save();
  bustPath(ctx, shW, bt, bottom);
  ctx.clip();
  halftone(ctx, -24, bt, 48, bottom - bt, withAlpha('#000000', 0.5), 1.15, (px) => -px / shW + 0.2);
  poly(ctx, [-2.4, bt + 4, 3.4, bt + 4, 2, bottom, -1.4, bottom]);
  ctx.fillStyle = SHIRT;
  ctx.fill();
  ctx.restore();
  // shoulder ice
  shard(ctx, -13, bt + 6, -23.5, bt + 1, 5, fx.p, 0.7);
  shard(ctx, -11.5, bt + 5, -18.5, bt - 11, 5.4, fx.p, 0.7);
  withGlow(ctx, fx.p, 6, () => {
    shard(ctx, 14, bt + 7, 25, bt + 2, 5.4, fx.p, 0.7);
    shard(ctx, 10.5, bt + 5, 14.8, bt - 19, 5.6, fx.p, 0.7);
    shard(ctx, 13, bt + 5.5, 21.5, bt - 10, 6.4, fx.p, 0.7);
  });
  fur(ctx, [-20, bt + 12.5, -15.5, bt + 6.5, -8.5, bt + 6, -3, bt + 8.6, 0.5, bt + 10, 4, bt + 8.6, 9.5, bt + 6, 16.5, bt + 6.5, 21, bt + 12.5], 8.4, 0.6, 9);
  head(ctx, b, 0.5, true, 0);
  // scarf
  blob(ctx, [-10, 6.4, -2, 9.6, 3, 9.6, 10.5, 6.2, 11.2, 10.8, 3, 14, -3, 13.9, -10.8, 10.8]);
  fillStroke(ctx, SCARF, 0.9);
  for (const [x1, y1, x2, y2] of [[-6, 9, -6.7, 12], [0.4, 10.3, 0.4, 13.1], [6.8, 8.8, 7.5, 11.8]]) line(ctx, x1, y1, x2, y2, SNOW, 1.7);
  withGlow(ctx, fx.s, 4, () => snowflake(ctx, 0.5, bt + 11.4, 4.2, SNOW, 0.75, 0, 1.1));
  circle(ctx, 0.5, bt + 11.4, 0.9);
  fillStroke(ctx, fx.p, 0.3);
}

export const winterVex: ThemedLook = { member: 'lead', skin: 'winterstorm', sprite, frame: { div: 44, y: 0.53 }, portrait, backdrop: blizzard, overlay: drift };
