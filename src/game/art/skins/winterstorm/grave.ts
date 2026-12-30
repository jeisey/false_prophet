/**
 * WINTERSTORM GRAVE — Krampus. Ridged horns with frozen tips over a holly
 * crown, sleigh bells on his dreads and chains, snow settling on a shaggy
 * hide, one boot and one cloven hoof (as the old stories have it) — and a fir
 * tree torn out of the ground and strung as a bass, gold star still on top.
 */
import { BUILDS, drawArm, drawFace, drawLeg, type Build, type Pose } from '../../characters';
import { PAL, blob, fillStroke, halftone, line, linGrad, poly, stroke, withAlpha, withGlow, type Ctx } from '../../paint';
import { CX, bustPath, dashes, elbowOf, fxOf, hand, legPoint, outside, stance, type Pt, type ThemedLook } from '../kit';
import { BERRY, GOLD, ICE, PINE, SNOW, bell, blizzard, bulb, drift, frostBurst, furCuff, holly, icicle, snowCap, starPts } from './frost';

const fx = fxOf('bass', 'winterstorm');
const HIDE = '#4a3b30';
const HIDE_DK = '#2c231d';
const COAT = '#1b1f18';
const DREAD = '#1c2016';

const build = (): Build => ({ ...BUILDS.bass, jacket: COAT, pants: '#17150f', boots: '#15110d' });

// ------------------------------------------------------------------- head

function dreads(ctx: Ctx, k: number): void {
  for (let i = 0; i < 9; i++) {
    const u = -10 + i * 2.6;
    const len = 17.5 + ((i * 7) % 5);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(u * 0.7, -6);
      ctx.quadraticCurveTo(u * 1.08, 6, u * 1.14 + 1, len);
    };
    path();
    stroke(ctx, PAL.ink, 3.4 * k + 0.6);
    path();
    stroke(ctx, linGrad(ctx, 0, 2, 0, len, [[0, DREAD], [0.62, '#3d4a35'], [1, '#dcf3ff']]), 2.4 * k);
    if (i % 2 === 0) bell(ctx, u * 1.14 + 1, len + 1, 1.7, k);
  }
  blob(ctx, [-9, -5, -6, -11, 2, -12, 9, -9, 10, -3]);
  fillStroke(ctx, DREAD, 1.5 * k);
}

/** One ridged horn sweeping out and up; mirrored for the far side. */
function horn(ctx: Ctx, side: number, k: number): void {
  const N = 14;
  const P = [[5, -6], [17.5, -5.5], [22, -18], [12.5, -28.5]];
  const at = (t: number): Pt => {
    const u = 1 - t;
    const c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [c.reduce((s, w, i) => s + w * P[i][0], 0), c.reduce((s, w, i) => s + w * P[i][1], 0)];
  };
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = at(t);
    const q = at(Math.min(1, t + 0.02));
    const o = at(Math.max(0, t - 0.02));
    const len = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    const w = 3.5 * (1 - t) ** 0.75 + 0.15;
    // ridges bump the outline
    const r = w * (1 + (i % 2 ? 0.1 : -0.04));
    const nx = (-(q[1] - o[1]) / len) * r;
    const ny = ((q[0] - o[0]) / len) * r;
    L.push([p[0] + nx, p[1] + ny]);
    R.push([p[0] - nx, p[1] - ny]);
  }
  ctx.save();
  ctx.translate(1, 0);
  ctx.scale(side, 1);
  poly(ctx, [...L.flat(), ...[...R].reverse().flat()]);
  fillStroke(ctx, linGrad(ctx, 0, -6, 0, -28, [[0, side < 0 ? '#2e251e' : '#43362b'], [0.45, side < 0 ? '#6d5f50' : '#a08d76'], [0.78, '#cfe6f2'], [1, '#ffffff']]), 1.6 * k);
  for (let i = 2; i < N - 1; i++) line(ctx, L[i][0], L[i][1], R[i][0], R[i][1], withAlpha(PAL.ink, 0.6), 0.6 * k + 0.1);
  poly(ctx, (side > 0 ? L : R).slice(1, N).flat(), false);
  stroke(ctx, withAlpha(side > 0 ? fx.p : ICE, side > 0 ? 0.95 : 0.4), 0.9 * k);
  ctx.restore();
}

function headFront(ctx: Ctx, b: Build, k: number, detail: boolean, strum: number): void {
  horn(ctx, -1, k);
  horn(ctx, 1, k);
  drawFace(ctx, 'bass', b, k, detail, strum, { glow: fx.p });
  // beard, iced at the ends
  for (const [x, y, len] of [[-1.6, 13.4, 5], [1.6, 15.4, 5.4], [4.8, 13.4, 4.6]]) icicle(ctx, x, y, len, 2.3, k);
  poly(ctx, [-6.8, 5.4, -3.4, 8, 1.6, 9.2, 5.8, 8, 8.8, 5, 9.4, 9.4, 7.8, 10.4, 8, 13.4, 5.6, 13, 4.6, 16.2, 2.8, 14.8, 1.6, 18, 0.2, 14.8, -1.8, 16.2, -2.8, 13, -5.4, 13.4, -5.4, 10.4, -7.4, 9.4]);
  fillStroke(ctx, linGrad(ctx, 0, 6, 0, 17, [[0, '#14180d'], [0.5, '#33402c'], [0.82, '#a8c0c0'], [1, '#f2fbff']]), 1.3 * k);
  for (const [x0, x1] of [[-3.8, -2.4], [-0.6, 0.2], [3.4, 2.8], [6.2, 5.2]]) line(ctx, x0, 9.6, x1, 13.8, withAlpha('#0a0d07', 0.7), 0.5 * k + 0.1);
  if (strum > 0.5) {
    // Krampus tongue
    const tongue = () => blob(ctx, [0.2, 6, 4, 5.8, 4.6, 10, 6.4, 14, 4.4, 16.8, 2.4, 14, 1, 10]);
    tongue();
    fillStroke(ctx, '#d3142b', 1.1 * k);
    line(ctx, 2.4, 7.4, 4.2, 14, withAlpha('#5c0410', 0.8), 0.6 * k);
  }
  // evergreen crown
  poly(ctx, [-10, -5, -11.4, -8.2, -8.6, -7.4, -8.4, -10.6, -5.6, -8.4, -4, -11.6, -1.6, -8.8, 1, -12, 3.2, -8.8, 6, -11.4, 7.2, -8.4, 10.2, -10, 9.8, -7.2, 12.6, -7, 10.4, -4.4, 7.4, -5, 5, -3.2, 2.6, -4.8, 0, -3, -2.6, -4.6, -5.6, -2.6, -7.2, -4.4]);
  fillStroke(ctx, PINE, 1.2 * k);
  for (const [x, dx] of [[-7, -1.2], [-3.6, -0.6], [4.6, 0.6], [8.4, 1.2]]) line(ctx, x, -5.4, x + dx, -8.8, withAlpha('#7ff0a0', 0.75), 0.5 * k + 0.1);
  holly(ctx, 1, -6.4, 0.82, k);
  for (const [x, y] of [[-7.6, -6.4], [9, -6.8]]) bulb(ctx, x, y, 0.95, BERRY, k);
}

// --------------------------------------------------------------- fir bass

const mirror = (pts: number[]): number[] => {
  const out = [...pts];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i], -pts[i + 1]);
  return out;
};
/** Tiers from the trunk end up; each is one half-outline, mirrored. */
const TIERS: [number[], string][] = [
  [mirror([-5, 0, -8, -5, -14, -11, -24.5, -17, -21.6, -12.6, -24.8, -10.4, -21.6, -7.6, -24.4, -4.8, -21.8, -2.4]), '#0f4425'],
  [mirror([2.5, 0, -1, -4, -6, -8.6, -14.6, -13, -12.2, -9.4, -15, -7, -12.2, -4.6, -14.6, -2]), '#165a30'],
  [mirror([11, 0, 6, -3, 1.6, -6, -4.6, -9.4, -3, -6.2, -5.4, -4, -3, -1.6]), '#20763f'],
];
const BAUBLES: [number, number, string, number][] = [
  [0.6, -4, '#ffd24a', 1.3], [-9.6, -8.6, BERRY, 1.5], [-18.6, -11.6, '#8fe0ff', 1.5], [-20.4, -6.6, '#ffd24a', 1.3],
  [-1, 4.6, BERRY, 1.4], [-10.4, 8, '#8fe0ff', 1.5], [-19.4, 11.4, '#ffd24a', 1.6], [-20.4, 6, BERRY, 1.3],
];

function firBass(ctx: Ctx, x: number, y: number, angle: number): { neckAt: (d: number) => Pt } {
  const L = 44;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // trunk stump + the trunk running up through the neck
  poly(ctx, [-20, -2.6, -28, -3.2, -27, -1, -29, 0.4, -27.4, 3, -20, 2.6]);
  fillStroke(ctx, '#6b4527', 1.4);
  withGlow(ctx, fx.p, 6, () => {
    poly(ctx, [4, -2.1, L, -1.7, L, 1.7, 4, 2.1]);
    fillStroke(ctx, '#7a4a26', 1.4);
  });
  for (let d = 14; d < L - 2; d += 4.5) line(ctx, d, -1.6, d, 1.6, withAlpha('#ffe9b0', 0.6), 0.5);
  for (const [d, o] of [[L - 6, -3.4], [L - 2, -3.4], [L - 6, 3.4], [L - 2, 3.4]]) bulb(ctx, d, o, 1.15, o < 0 ? BERRY : GOLD);
  // boughs
  TIERS.forEach(([pts, c], i) => {
    withGlow(ctx, fx.p, i === 0 ? 10 : 3, () => {
      poly(ctx, pts);
      fillStroke(ctx, c, 1.6);
    });
    // needles
    ctx.save();
    poly(ctx, pts);
    ctx.clip();
    for (let d = pts[0] - 3; d > pts[0] - 22; d -= 2.6) {
      for (const m of [-1, 1]) line(ctx, d, m * 1.5, d - 7, m * 9.5, withAlpha(i === 2 ? '#8bffb0' : '#54d583', 0.34), 0.6);
    }
    ctx.restore();
  });
  // snow lying along the uphill side of every bough
  for (const [x0, y0, x1, y1] of [[-23.4, -16.4, -10.4, -9.4], [-13.6, -12.5, -2.6, -6.4], [-3.8, -8.9, 6.4, -3]]) {
    line(ctx, x0, y0, x1, y1, PAL.ink, 3.6);
    line(ctx, x0, y0, x1, y1, SNOW, 2.3);
  }
  // baubles
  for (const [bx, by, c, r] of BAUBLES) bulb(ctx, bx, by, r, c);
  // string bed
  poly(ctx, [7, -2.3, -21, -2.3, -21, 2.3, 7, 2.3]);
  fillStroke(ctx, '#0b130c', 0.8);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-6.6, -2.1, 2.4, 4.2);
  ctx.fillRect(-13.2, -2.1, 2.4, 4.2);
  ctx.fillStyle = PAL.chrome;
  ctx.fillRect(-19.4, -2, 1.4, 4);
  for (let s = -1.5; s <= 1.5; s += 1) line(ctx, -18.6, s, L + 1, s * 0.75, withAlpha('#e6ffec', 0.7), 0.3);
  // the star on top
  withGlow(ctx, '#ffd24a', 9, () => {
    poly(ctx, starPts(L + 6.5, 0, 8, 3.5));
    fillStroke(ctx, GOLD, 1.5);
  });
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    poly(ctx, [L + 6.5, 0, L + 6.5 + Math.cos(a) * 7.6, Math.sin(a) * 7.6, L + 6.5 + Math.cos(a + Math.PI / 5) * 3.4, Math.sin(a + Math.PI / 5) * 3.4]);
    ctx.fillStyle = withAlpha('#fff6cf', 0.75);
    ctx.fill();
  }
  ctx.restore();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { neckAt: (d: number) => [x + cos * d, y + sin * d] };
}

// ----------------------------------------------------------------- sprite

/** Hanging locks of the hide, for texture. */
function locks(ctx: Ctx, pts: [number, number, number][], color: string, k = 1): void {
  for (const [x, y, len] of pts) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 1.2, y + len * 0.5, x - 0.2, y + len);
    stroke(ctx, color, 0.8 * k);
  }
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
  const sway = pose.run ? -Math.sin(pose.phase) * 2 : 0;

  // the hide hanging behind him, rimed at the hem
  const tail = [cx - hw / 2 - 1, hy - 2, cx + hw / 2 + 1, hy - 2, cx + hw / 2 + 7 + sway, 73, cx + 14 + sway, 80, cx + 11 + sway, 75, cx + 8 + sway, 81, cx + 4 + sway, 75.5, cx + 0.5 + sway, 81, cx - 3.5 + sway, 75.5, cx - 7.5 + sway, 81, cx - 11 + sway, 75, cx - 14 + sway, 80, cx - hw / 2 - 7 + sway, 73];
  poly(ctx, tail);
  fillStroke(ctx, linGrad(ctx, 0, hy, 0, 81, [[0, HIDE_DK], [0.62, HIDE_DK], [1, '#a9c6da']]), 1.5);

  const hipB: Pt = [cx - hw / 4, hy];
  const hipF: Pt = [cx + hw / 4, hy];
  drawLeg(ctx, hipB[0], hipB[1], back[0], back[1], b.legW, '#100e0a', b.boots, fx.p);
  furCuff(ctx, legPoint(hipB[0], hipB[1], back[0], back[1], 0.6), legPoint(hipB[0], hipB[1], back[0], back[1], 1), 0.7, 7, 3.4);
  // front leg: goat, down to the hoof
  drawLeg(ctx, hipF[0], hipF[1], front[0], front[1], b.legW, HIDE, b.boots, fx.p);
  for (const t of [0.42, 0.62, 0.82]) {
    const p = legPoint(hipF[0], hipF[1], front[0], front[1], t);
    poly(ctx, [p[0] - 4.2, p[1] - 3.4, p[0] + 4.4, p[1] - 3.4, p[0] + 6, p[1] + 2.4, p[0] + 3, p[1] + 1.2, p[0] + 1.6, p[1] + 4.2, p[0] - 0.8, p[1] + 1.4, p[0] - 3, p[1] + 3.8, p[0] - 5.4, p[1] + 1]);
    fillStroke(ctx, t > 0.7 ? '#6b5848' : HIDE, 1.1);
  }
  {
    const [x, y] = front;
    poly(ctx, [x - 3, y - 4.6, x + 3.6, y - 5, x + 8, y + 1.2, x + 2.6, y + 1.2, x + 2, y - 1.6, x + 1.2, y + 1.2, x - 4.4, y + 1.2]);
    fillStroke(ctx, '#2a241f', 1.3);
    line(ctx, x + 3.4, y - 3.8, x + 6.6, y + 0.2, withAlpha(fx.p, 0.8), 0.8);
  }

  ctx.save();
  ctx.translate(cx + 1, hdY);
  dreads(ctx, 1);
  ctx.restore();

  // body
  const torso = [cx - sw / 2, sy + 1, cx - sw / 2 + 3, sy - 1.5, cx + sw / 2 - 3, sy - 1.5, cx + sw / 2, sy + 1, cx + hw / 2 + 1, hy + 2, cx - hw / 2 - 1, hy + 2];
  poly(ctx, torso);
  fillStroke(ctx, COAT, 1.8);
  ctx.save();
  poly(ctx, torso);
  ctx.clip();
  halftone(ctx, cx - sw / 2, sy - 2, sw / 2, hy - sy + 5, withAlpha('#000000', 0.45), 1.8, (px) => (cx - px) / (sw / 2));
  ctx.restore();
  line(ctx, cx + sw / 2 - 0.5, sy + 1.5, cx + hw / 2 + 0.5, hy + 1, withAlpha(fx.p, 0.9), 1.1);
  // front flaps of the hide
  for (const side of [-1, 1]) {
    poly(ctx, [
      cx + side * (hw / 2 + 1), hy, cx + side * (hw / 2 + 5) + sway * 0.6, 70, cx + side * 12.5 + sway * 0.6, 77, cx + side * 10.6 + sway * 0.6, 71.5,
      cx + side * 8 + sway * 0.6, 77.5, cx + side * 6.4 + sway * 0.5, 70, cx + side * 4.4, 73, cx + side * 3, hy + 1,
    ]);
    fillStroke(ctx, linGrad(ctx, 0, hy, 0, 77, [[0, side < 0 ? HIDE_DK : HIDE], [0.7, side < 0 ? '#4c4038' : '#6d5b4c'], [1, '#d6ecf8']]), 1.4);
  }
  // sleigh-bell harness belt
  poly(ctx, [cx - hw / 2 - 1.6, hy - 2.4, cx + hw / 2 + 1.6, hy - 2.4, cx + hw / 2 + 1.6, hy + 2, cx - hw / 2 - 1.6, hy + 2]);
  fillStroke(ctx, '#5a1218', 1.2);
  dashes(ctx, cx - hw / 2, hy + 1, cx + hw / 2, hy + 1, withAlpha(GOLD, 0.8), 0.5, 1, 1);
  for (const dx of [-7.6, -3.2, 1.2, 5.6, 9.6]) bell(ctx, cx + dx, hy + 2.4, 2);
  // chains
  for (const [x1, x2, a] of [[-1, 1, 1], [1, -1, 0.75]] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + x1 * (sw / 2 - 3), sy + 3);
    ctx.quadraticCurveTo(cx, sy + 13, cx + x2 * (sw / 2 - 3), hy - 4);
    stroke(ctx, withAlpha(PAL.chrome, a), 1.1);
  }

  // neck
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(cx - 2, hdY + 7, 5, sy - hdY - 6);

  // shaggy hide over the shoulders, loaded with snow
  const half = (side: number): number[] => {
    const X = (v: number) => cx + 0.5 + side * v;
    return [X(2), sy - 1, X(8), sy - 5, X(15.5), sy - 3, X(19.8), sy + 4, X(20.6), sy + 13, X(17.6), sy + 10.6, X(16.8), sy + 16.5, X(13.8), sy + 11.6, X(11.4), sy + 17, X(9), sy + 11, X(6.2), sy + 14.4, X(4.6), sy + 8, X(2), sy + 4.6];
  };
  const hL = half(-1);
  const hR = half(1);
  poly(ctx, hL);
  fillStroke(ctx, HIDE_DK, 1.5);
  poly(ctx, hR);
  fillStroke(ctx, HIDE, 1.5);
  locks(ctx, [[cx - 15, sy + 3, 8], [cx - 11, sy + 4, 8], [cx - 7, sy + 3, 7]], withAlpha('#7b6555', 0.7));
  locks(ctx, [[cx + 8, sy + 3, 7], [cx + 12, sy + 4, 8], [cx + 16, sy + 3, 9], [cx + 18.6, sy + 5, 6]], withAlpha('#a08a75', 0.85));
  poly(ctx, [cx + 16, sy - 3, cx + 20.3, sy + 4, cx + 21.1, sy + 13], false);
  stroke(ctx, withAlpha(fx.p, 0.85), 0.9);
  snowCap(ctx, cx - 18.4, sy + 0.6, cx - 5, sy - 3, 2.4, 1, 41);
  snowCap(ctx, cx + 6, sy - 3, cx + 19.4, sy + 0.6, 2.6, 1, 43);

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
  const bass = firBass(ctx, gx, gy, angle);
  const fret = bass.neckAt(29);
  const strumHand: Pt = [gx + 1, gy - 1 + (atk ? 3 : 0)];
  const shL: Pt = [cx - sw / 2 + 2.5, sy + 2];
  const shR: Pt = [cx + sw / 2 - 2.5, sy + 2];
  outside(ctx, [hL, hR], () => {
    drawArm(ctx, shR[0], shR[1], fret[0], fret[1], 5.2, COAT, COAT, b.skin, 1);
    drawArm(ctx, shL[0], shL[1], strumHand[0], strumHand[1], 5.2, '#121510', '#121510', b.skin, -1);
  });
  furCuff(ctx, elbowOf(shR[0], shR[1], fret[0], fret[1], 1), fret, 0.6, 5, 3.6);
  furCuff(ctx, elbowOf(shL[0], shL[1], strumHand[0], strumHand[1], -1), strumHand, 0.6, 5, 3.6);
  hand(ctx, fret[0], fret[1], 5.2, b.skin);
  hand(ctx, strumHand[0], strumHand[1], 5.2, b.skin);
  if (atk) {
    const p = bass.neckAt(50.5);
    frostBurst(ctx, p[0] + 9, p[1] + 9, 4.4, fx.p, 21);
  }
}

// --------------------------------------------------------------- portrait

function portrait(ctx: Ctx, bottom: number): void {
  const b = build();
  const bt = 9.5;
  const shW = 23;
  dreads(ctx, 0.5);
  ctx.fillStyle = b.skinShade;
  ctx.fillRect(-3, 5, 6.5, 6);
  bustPath(ctx, shW, bt, bottom);
  fillStroke(ctx, COAT, 1.1);
  const half = (side: number): number[] => [
    side * 3, bt + 4, side * 10, bt - 0.5, side * 18.5, bt + 1.5, side * 24, bt + 8, side * 26, bt + 21, side * 21.5, bt + 16, side * 19.5, bt + 22,
    side * 16, bt + 16, side * 12.5, bt + 21.5, side * 10, bt + 14.5, side * 6.6, bt + 17, side * 5.4, bt + 10,
  ];
  poly(ctx, half(-1));
  fillStroke(ctx, HIDE_DK, 1);
  poly(ctx, half(1));
  fillStroke(ctx, HIDE, 1);
  locks(ctx, [[-20, bt + 7, 10], [-15.5, bt + 7, 9], [-11, bt + 6, 8]], withAlpha('#7b6555', 0.7), 0.8);
  locks(ctx, [[10.5, bt + 6, 8], [14, bt + 7, 9], [18, bt + 7, 9], [21.6, bt + 9, 8]], withAlpha('#a08a75', 0.85), 0.8);
  poly(ctx, [18.5, bt + 1.5, 24, bt + 8, 26, bt + 21], false);
  stroke(ctx, withAlpha(fx.p, 0.9), 0.6);
  snowCap(ctx, -23, bt + 6, -9, bt + 1, 2.8, 0.6, 41);
  snowCap(ctx, 9.5, bt + 1, 23.4, bt + 6, 3, 0.6, 43);
  // sleigh harness slung across the hide
  for (const [c, lw] of [[PAL.ink, 4], ['#8c1a22', 2.8]] as const) {
    ctx.beginPath();
    ctx.moveTo(-21, bt + 6.5);
    ctx.quadraticCurveTo(0.5, bt + 17, 22, bt + 6.5);
    stroke(ctx, c, lw);
  }
  for (const t of [0.14, 0.32, 0.5, 0.68, 0.86]) {
    const u = 1 - t;
    bell(ctx, u * u * -21 + 2 * u * t * 0.5 + t * t * 22, u * u * (bt + 6.5) + 2 * u * t * (bt + 17) + t * t * (bt + 6.5) + 0.6, 2.4, 0.6);
  }
  headFront(ctx, b, 0.5, true, 0);
}

export const winterGrave: ThemedLook = { member: 'bass', skin: 'winterstorm', sprite, frame: { div: 49, y: 0.56 }, portrait, backdrop: blizzard, overlay: drift };
