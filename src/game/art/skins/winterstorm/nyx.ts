/**
 * WINTERSTORM NYX — the Snow Queen. A crown of raw ice, black hair frosting
 * white at the ends, a fan collar of shards behind a white fur stole pinned
 * with holly, a berry gown that freezes solid at the hem, and a microphone set
 * in the heart of a giant snowflake on an icicle stand.
 */
import { BUILDS, drawArm, drawFace, drawHairFront, drawLeg, type Build, type Pose } from '../../characters';
import { PAL, blob, circle, ellipse, fillStroke, halftone, line, linGrad, poly, stroke, withAlpha, withGlow, type Ctx } from '../../paint';
import { CX, GROUND, bustPath, elbowOf, fxOf, hand, rod, stance, type Pt, type ThemedLook } from '../kit';
import { ICE, SNOW, blizzard, drift, frostBurst, fur, holly, icicle, shard, snowflake } from './frost';

const fx = fxOf('vocals', 'winterstorm');
const GOWN = '#4a0f36';
const GOWN_LIT = '#8c1f5c';
const HAIR = '#0e0b16';
const GLOVE = '#bfe4fa';

const build = (): Build => ({ ...BUILDS.vocals, skin: '#fbf0f8', skinShade: '#b9a8d8', jacket: GOWN, pants: GOWN, boots: '#dcebf7' });

// ------------------------------------------------------------------- head

function hairBack(ctx: Ctx, k: number): void {
  blob(ctx, [-9, -6, 0, -11, 9, -7, 11, 10, 10.5, 28, 6, 33, 2, 36, -3, 32, -7.5, 34, -11, 12]);
  fillStroke(ctx, linGrad(ctx, 0, 2, 0, 34, [[0, HAIR], [0.4, '#2a2146'], [0.72, '#8fa9dc'], [1, '#ffffff']]), 1.6 * k);
  for (let i = -7; i <= 8; i += 3) line(ctx, i, 4, i + 0.5, 30, withAlpha('#ffffff', 0.22), 0.6);
}

function crown(ctx: Ctx, k: number): void {
  withGlow(ctx, fx.p, 5, () => {
    for (const [bx, by, tx, ty, w] of [
      [-7.4, -7, -12.4, -14, 3], [9.2, -7.6, 14.6, -14, 3], [-4.8, -8, -8, -20, 3.6], [6.8, -8.4, 10.4, -20, 3.6],
      [-2, -8.6, -3.4, -23.5, 3.8], [4.2, -8.8, 5.8, -23.5, 3.8], [1.1, -8.8, 1.2, -29, 4.6],
    ]) shard(ctx, bx, by, tx, ty, w, '#ffb3d6', k);
  });
  // band
  line(ctx, -8.6, -6.2, 10, -7, PAL.ink, 2.2 * k + 0.8);
  line(ctx, -8.6, -6.2, 10, -7, '#dff3ff', 1.3 * k + 0.5);
  withGlow(ctx, fx.p, 4, () => {
    poly(ctx, [1.1, -10.6, 3.2, -7, 1.1, -3.2, -1, -7]);
    fillStroke(ctx, fx.p, 0.8 * k);
  });
  line(ctx, 1.1, -9.4, 1.1, -5, withAlpha('#ffffff', 0.8), 0.4 * k + 0.1);
}

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  drawFace(ctx, 'vocals', b, k, detail, strum, {
    glow: fx.p,
    makeup: () => {
      // frost swept back from the eyes
      ctx.fillStyle = withAlpha('#8ed2ff', 0.75);
      blob(ctx, [-6.6, -2.8, -1.4, -3, 1.2, -0.6, -1, 1, -5, 0.6]);
      ctx.fill();
      blob(ctx, [2.8, -2.4, 6.6, -3, 8.6, -2, 7.4, 0.8, 3.4, 0.9]);
      ctx.fill();
      for (const [x, y] of [[-3.2, 2.6], [-2.6, 4.2], [5.6, 2.5], [5.9, 4]]) {
        circle(ctx, x, y, 0.42);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
    },
  });
  drawHairFront(ctx, 'vocals', k, detail);
  // the side curtain frosts over like the rest
  poly(ctx, [-9, -2, -6.5, -2, -7, 15, -10.4, 13]);
  fillStroke(ctx, linGrad(ctx, 0, -2, 0, 14, [[0, HAIR], [0.5, '#3c3464'], [1, '#e8f6ff']]), 1.2 * k);
  crown(ctx, k);
}

// ------------------------------------------------------------------ stand

/** Icicle stand topped by a snowflake with the mic at its heart. */
function flakeStand(ctx: Ctx, base: Pt, top: Pt, r: number, rot: number, k = 1): void {
  const len = Math.hypot(top[0] - base[0], top[1] - base[1]) || 1;
  const u: Pt = [(top[0] - base[0]) / len, (top[1] - base[1]) / len];
  const n: Pt = [-u[1], u[0]];
  // shards frozen round the foot
  for (const m of [-1, 1]) shard(ctx, base[0] + u[0] * 1.5, base[1] + u[1] * 1.5, base[0] + n[0] * 5 * m - u[0] * 0.5, base[1] + n[1] * 5 * m - u[1] * 0.5, 2.6, fx.p, 0.8 * k);
  rod(ctx, base[0], base[1], top[0], top[1], '#d9f1ff', 1.7 * k + 0.1);
  for (const t of [0.3, 0.52, 0.74]) {
    const x = base[0] + (top[0] - base[0]) * t;
    const y = base[1] + (top[1] - base[1]) * t;
    for (const m of [-1, 1]) icicle(ctx, x + n[0] * 0.6 * m, y + n[1] * 0.6 * m, 4, 1.6, 0.8 * k, [n[0] * m * 0.72, 0.7]);
  }
  withGlow(ctx, fx.p, 7, () => snowflake(ctx, top[0], top[1], r, '#e9f8ff', 1.15 * k + 0.15, rot, 1.4 * k));
  withGlow(ctx, fx.p, 8, () => {
    circle(ctx, top[0], top[1], r * 0.3);
    fillStroke(ctx, '#33203a', 1.1 * k);
  });
  circle(ctx, top[0], top[1], r * 0.21);
  ctx.fillStyle = fx.p;
  ctx.fill();
  circle(ctx, top[0] + r * 0.07, top[1] - r * 0.08, r * 0.09);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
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
  const sway = pose.run ? Math.sin(pose.phase) * 1.8 : 0;
  const trail = pose.run ? -3.5 : atk ? -2 : 0;

  // cloak of ice, trailing
  const cloak = [cx - 7, sy, cx + 9, sy, cx + 16 + trail * 0.4, 62, cx + 20 + trail + sway, 78, cx + 15.5 + trail + sway, 75.5, cx + 12 + trail + sway, 82, cx + 6 + sway, 77, cx - 6 + sway, 77, cx - 12 + trail + sway, 82.5, cx - 15.5 + trail + sway, 76, cx - 21 + trail + sway, 79, cx - 15 + trail * 0.4, 60];
  withGlow(ctx, ICE, 3, () => {
    poly(ctx, cloak);
    fillStroke(ctx, linGrad(ctx, 0, sy, 0, 82, [[0, '#23356f'], [0.5, '#4a86cc'], [0.82, ICE], [1, '#ffffff']]), 1.6);
  });
  for (const [x1, x2] of [[-7, -17], [-5, -11], [7, 11], [9, 17]]) line(ctx, cx + x1, sy + 14, cx + x2 + trail * 0.8 + sway, 76, withAlpha('#ffffff', 0.45), 0.7);

  drawLeg(ctx, cx - hw / 4, hy, back[0], back[1], b.legW, GOWN, b.boots, fx.p);
  drawLeg(ctx, cx + hw / 4, hy, front[0], front[1], b.legW, GOWN, b.boots, fx.p);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  hairBack(ctx, 1);
  ctx.restore();

  // gown: berry at the bodice, solid ice by the hem
  const hem = [cx + 14.5 + sway, 81, cx + 11 + sway, 77, cx + 8 + sway, 82.5, cx + 4.5 + sway, 77.5, cx + 0.8 + sway, 83, cx - 3 + sway, 77.5, cx - 6.5 + sway, 82.5, cx - 10 + sway, 77, cx - 14 + sway, 81];
  const gown = [cx - sw / 2, sy, cx + sw / 2, sy, cx + hw / 2, hy - 1, cx + 11 + sway * 0.4, hy + 12, ...hem, cx - 11 + sway * 0.4, hy + 12, cx - hw / 2, hy - 1];
  poly(ctx, gown);
  fillStroke(ctx, linGrad(ctx, 0, sy, 0, 83, [[0, GOWN], [0.42, GOWN_LIT], [0.66, '#e27bb2'], [0.84, '#d9efff'], [1, '#ffffff']]), 1.8);
  ctx.save();
  poly(ctx, gown);
  ctx.clip();
  halftone(ctx, cx - 16, sy, 16, 50, withAlpha('#23062a', 0.5), 1.8, (px) => (cx - px) / 15);
  for (const [x1, x2] of [[-4, -10], [-1.5, -4.5], [2.5, 5.5], [5, 11]]) line(ctx, cx + x1, hy, cx + x2 + sway, 82, withAlpha('#2c0620', 0.4), 0.9);
  ctx.restore();
  line(ctx, cx + hw / 2, hy, cx + 13.5 + sway, 78, withAlpha(fx.s, 0.95), 1);
  // embroidered flakes
  snowflake(ctx, cx + 5.6 + sway * 0.6, hy + 14, 3, SNOW, 0.65, 0.2, 0);
  snowflake(ctx, cx - 4.4 + sway * 0.6, hy + 18.5, 2.6, SNOW, 0.6, 0.5, 0);
  snowflake(ctx, cx - 3 + sway * 0.3, hy + 8.5, 2.2, withAlpha(SNOW, 0.9), 0.55, 0, 0);
  // corset lacing + ice girdle
  for (let yy = sy + 10; yy < hy - 1; yy += 2.8) line(ctx, cx - 1.6, yy, cx + 2.8, yy + 1.2, withAlpha(fx.s, 0.9), 0.7);
  ctx.beginPath();
  ctx.moveTo(cx - hw / 2 - 0.4, hy - 1.4);
  ctx.quadraticCurveTo(cx, hy + 4, cx + hw / 2 + 0.6, hy - 2);
  stroke(ctx, PAL.ink, 2.6);
  ctx.beginPath();
  ctx.moveTo(cx - hw / 2 - 0.4, hy - 1.4);
  ctx.quadraticCurveTo(cx, hy + 4, cx + hw / 2 + 0.6, hy - 2);
  stroke(ctx, '#dff3ff', 1.4);

  // fan collar of shards
  for (const [bx, tx, ty, w] of [[-6, -19, -5, 4], [-5.5, -16, -12, 4.4], [-4.5, -11.5, -16, 4], [8, 21, -5, 4], [7.5, 18, -12, 4.4], [6.5, 13.5, -16, 4]]) shard(ctx, cx + bx, sy + 1.5, cx + tx, sy + ty, w, fx.p);

  // neck
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);
  line(ctx, cx - 3, sy - 2.5, cx + 4, sy - 2.5, fx.p, 1.3);

  // stand goes behind the stole and hands
  const top: Pt = atk ? [cx + 20, hdY + 4] : [cx + 19, hdY + 3];
  const base: Pt = atk ? [cx + 28, GROUND - 4] : [cx + 20, GROUND];
  const rot = pose.run ? Math.sin(pose.phase) * 0.2 : atk ? 0.5 : pose.bob * 0.1;

  // white fur stole pinned with holly
  fur(ctx, [cx - 13, sy + 7, cx - 10, sy + 1.6, cx - 4, sy + 1, cx + 0.8, sy + 6, cx + 5.6, sy + 1, cx + 11.4, sy + 1.6, cx + 14.4, sy + 7], 6.8, 1, 25);

  ctx.save();
  ctx.translate(cx + 1, hdY);
  ctx.rotate(atk ? -0.25 : 0);
  headFront(ctx, b, 1, false, pose.strum);
  ctx.restore();
  holly(ctx, cx + 0.8, sy + 7.4, 0.78);

  flakeStand(ctx, base, top, 10, rot);
  const along = (dist: number): Pt => {
    const l = Math.hypot(top[0] - base[0], top[1] - base[1]);
    return [top[0] + ((base[0] - top[0]) / l) * dist, top[1] + ((base[1] - top[1]) / l) * dist];
  };
  const hFront = along(atk ? 20 : 21);
  // free hand: held out low like royalty, thrown up on the big note
  const hBack: Pt = atk ? [cx - 18, sy - 3] : [cx - 19 - (pose.run ? Math.sin(pose.phase) * 1.5 : 0), hy - 2.5 + (pose.run ? 0 : -pose.bob * 0.8)];
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 5];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 5];
  // bell sleeves, opera gloves
  const arm = (sh: Pt, h: Pt, bend: number, lit: boolean) => {
    const e = elbowOf(sh[0], sh[1], h[0], h[1], bend);
    drawArm(ctx, sh[0], sh[1], h[0], h[1], 4, lit ? GOWN_LIT : GOWN, GLOVE, GLOVE, bend);
    // the sleeve falls open from the elbow
    const w: Pt = [e[0] + (h[0] - e[0]) * 0.24, e[1] + (h[1] - e[1]) * 0.24];
    const drop: Pt = [w[0] - bend * 0.5, Math.max(e[1], w[1]) + 10];
    poly(ctx, [(sh[0] + e[0]) / 2, (sh[1] + e[1]) / 2 - 1.6, e[0], e[1] - 2.4, w[0], w[1] - 2.6, drop[0], drop[1], e[0] - bend * 1.6, e[1] + 3]);
    fillStroke(ctx, lit ? GOWN_LIT : GOWN, 1.4);
    fur(ctx, [w[0], w[1] - 2, drop[0], drop[1]], 2.8, 0.9, lit ? 41 : 42);
    hand(ctx, h[0], h[1], 4, GLOVE);
  };
  arm(shL, hBack, -1, false);
  arm(shR, hFront, 1, true);
  if (atk) frostBurst(ctx, hBack[0] - 2, hBack[1] - 9, 5.6, fx.p, 29);
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 19.5;
  hairBack(ctx, 0.5);
  // fan collar
  for (const [bx, tx, ty, w] of [[-9, -23.5, -3, 5.4], [-8, -20, -12, 5.6], [-6.5, -14.5, -17, 5], [10, 24.5, -3, 5.4], [9, 21, -12, 5.6], [7.5, 15.5, -17, 5]]) shard(ctx, bx, bt + 5, tx, bt + ty, w, fx.p, 0.7);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, linGrad(ctx, 0, bt, 0, bottom, [[0, GOWN], [1, GOWN_LIT]]), 1.1);
  for (let yy = bt + 16; yy < bottom; yy += 2.6) line(ctx, -2, yy, 3, yy + 1, withAlpha(fx.s, 0.9), 0.5);
  ellipse(ctx, 0.4, bt + 4, 5.4, 4);
  ctx.fillStyle = b.skin;
  ctx.fill();
  line(ctx, -4, 9, 4.5, 9, fx.p, 1);
  fur(ctx, [-23, bt + 17, -18, bt + 8.5, -9, bt + 5.4, 0.5, bt + 9.6, 10, bt + 5.4, 19, bt + 8.5, 24, bt + 17], 9.6, 0.6, 25);
  headFront(ctx, b, 0.5, true, 0);
  holly(ctx, 0.5, bt + 9.6, 1.25, 0.6);
}

export const winterNyx: ThemedLook = { member: 'vocals', skin: 'winterstorm', sprite, frame: { div: 47, y: 0.57 }, portrait, backdrop: blizzard, overlay: drift };
