/**
 * Level 2 scenery: a night desert littered with what a casino leaves behind.
 * Ground props stay dark and desaturated; neon is reserved for landmarks so
 * attacks and telegraphs keep the brightest colors.
 */
import type { ArtAtlas } from './atlas';
import { paintSigil, roundRectPath } from './fx';
import {
  PAL,
  blob,
  circle,
  distress,
  ellipse,
  fillStroke,
  halftone,
  line,
  linGrad,
  poly,
  radialGlow,
  rng,
  stroke,
  withAlpha,
  withGlow,
  type Ctx,
} from './paint';

const PINK = '#ff3ad0';
const TEAL = '#2fe6ff';
const GOLD = '#ffcf3a';

/** Neon tube: colored glow with a hot white core along the current path. */
function tube(ctx: Ctx, color: string, lw = 3): void {
  withGlow(ctx, color, 9, () => stroke(ctx, color, lw));
  stroke(ctx, withAlpha('#ffffff', 0.85), lw * 0.36);
}

function bulbs(ctx: Ctx, pts: [number, number][], r: number, lit: string, dead = '#4a3a3a', seed = 5): void {
  const rnd = rng(seed);
  for (const [x, y] of pts) {
    const on = rnd() > 0.28;
    circle(ctx, x, y, r);
    if (on) {
      withGlow(ctx, lit, r * 2.6, () => {
        ctx.fillStyle = lit;
        ctx.fill();
      });
    } else fillStroke(ctx, dead, 0.6);
  }
}

function along(x1: number, y1: number, x2: number, y2: number, n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => [x1 + ((x2 - x1) * i) / (n - 1), y1 + ((y2 - y1) * i) / (n - 1)] as [number, number]);
}

// ------------------------------------------------------------------ ground props

function scrub(ctx: Ctx, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * (0.08 + r() * 0.84);
    const len = 8 + r() * 12;
    ctx.beginPath();
    ctx.moveTo(20, 23);
    ctx.quadraticCurveTo(20 + Math.cos(a) * len * 0.5, 22 + Math.sin(a) * len * 0.9, 20 + Math.cos(a) * len * 1.3, 23 + Math.sin(a) * len);
    stroke(ctx, i % 3 ? '#57405a' : '#7a5a66', 1.3);
  }
}

function redrock(ctx: Ctx, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < 3; i++) {
    const x = 9 + i * 12 + r() * 4;
    const w = 7 + r() * 6;
    const h = 7 + r() * 9;
    blob(ctx, [x - w, 25, x - w * 0.7, 25 - h * 0.7, x, 25 - h, x + w * 0.8, 25 - h * 0.6, x + w, 25, x, 28]);
    fillStroke(ctx, linGrad(ctx, 0, 6, 0, 28, [[0, '#7a4050'], [0.5, '#4e2838'], [1, '#2c1624']]), 1.5);
    line(ctx, x - w * 0.6, 21, x + w * 0.5, 20, withAlpha('#d08a86', 0.35), 1);
  }
}

function cactus(ctx: Ctx, seed: number): void {
  const r = rng(seed);
  const limb = (pts: number[], w: number) => {
    for (const [lw, col] of [[w + 3.4, PAL.ink], [w, '#2c4a44'], [w * 0.45, '#43685c']] as [number, string][]) {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      stroke(ctx, col, lw);
    }
  };
  const top = 12 + r() * 14;
  limb([23, 76, 23, top], 11);
  const l = 36 + r() * 14;
  limb([23, l + 12, 9, l + 10, 9, l - 10 - r() * 8], 7);
  const q = 30 + r() * 14;
  limb([23, q + 14, 37, q + 12, 37, q - 8 - r() * 8], 7);
  // every cactus out here has learned to sing
  circle(ctx, 20, top + 14, 1.6);
  ctx.fillStyle = PAL.ink;
  ctx.fill();
  circle(ctx, 26, top + 14, 1.6);
  ctx.fill();
  ellipse(ctx, 23, top + 21, 3, 4);
  ctx.fill();
  for (let i = 0; i < 9; i++) line(ctx, 17 + r() * 12, 26 + r() * 46, 15 + r() * 16, 25 + r() * 46, withAlpha('#c8d8b8', 0.35), 0.8);
}

function joshua(ctx: Ctx, seed: number): void {
  const r = rng(seed);
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    line(ctx, x, y, ex, ey, PAL.ink, w + 2.6);
    line(ctx, x, y, ex, ey, '#4e3444', w);
    if (depth === 0) {
      for (let i = 0; i < 11; i++) {
        const b = (i / 11) * Math.PI * 2;
        line(ctx, ex, ey, ex + Math.cos(b) * 9, ey + Math.sin(b) * 8, i % 2 ? '#3f5a56' : '#28403f', 2);
      }
      return;
    }
    branch(ex, ey, a - 0.45 - r() * 0.4, len * 0.72, w * 0.72, depth - 1);
    branch(ex, ey, a + 0.45 + r() * 0.4, len * 0.72, w * 0.72, depth - 1);
  };
  branch(35, 92, -Math.PI / 2, 30, 8, 2);
}

function steer(ctx: Ctx, seed: number): void {
  const tilt = seed % 2 ? 0.2 : -0.25;
  ctx.save();
  ctx.translate(22, 15);
  ctx.rotate(tilt);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 5, -5);
    ctx.quadraticCurveTo(s * 17, -4, s * 19, -13);
    stroke(ctx, PAL.ink, 4.4);
    ctx.beginPath();
    ctx.moveTo(s * 5, -5);
    ctx.quadraticCurveTo(s * 17, -4, s * 19, -13);
    stroke(ctx, '#a89478', 2.4);
  }
  blob(ctx, [-7, -7, 7, -7, 8, 0, 4, 9, 0, 12, -4, 9, -8, 0]);
  fillStroke(ctx, '#c6b698', 1.5);
  ctx.fillStyle = PAL.ink;
  for (const s of [-1, 1]) {
    ellipse(ctx, s * 3.6, -1, 1.8, 2.4);
    ctx.fill();
  }
  ctx.restore();
}

function tires(ctx: Ctx, seed: number): void {
  const n = seed % 2 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const x = 13 + i * 9;
    const y = 18 - (i % 2) * 5;
    ellipse(ctx, x, y, 11, 6.4);
    fillStroke(ctx, '#1c1822', 1.6);
    ellipse(ctx, x, y - 1, 5, 2.6);
    fillStroke(ctx, '#0a080c', 1, '#37313f');
  }
}

function hoodoo(ctx: Ctx, seed: number): void {
  const r = rng(seed);
  const pts: number[] = [];
  const right: number[] = [];
  const bands = 7;
  for (let i = 0; i <= bands; i++) {
    const y = 106 - (i / bands) * 98;
    const w = 11 + (i % 2 ? 6 : 0) + (1 - i / bands) * 8 + r() * 3;
    pts.push(28 - w, y);
    right.unshift(28 + w, y);
  }
  poly(ctx, [...pts, ...right]);
  fillStroke(ctx, linGrad(ctx, 6, 0, 50, 0, [[0, '#8a4a52'], [0.45, '#5c2e3e'], [1, '#2e1628']]), 2.2);
  ctx.save();
  poly(ctx, [...pts, ...right]);
  ctx.clip();
  for (let i = 1; i < 9; i++) line(ctx, 0, i * 12 + r() * 4, 56, i * 12 + r() * 4, withAlpha(i % 2 ? '#e0a09a' : '#1a0a14', 0.3), 3);
  halftone(ctx, 26, 0, 30, 110, withAlpha('#000', 0.35), 3, (px) => (px - 26) / 26);
  ctx.restore();
}

function neon(ctx: Ctx, v: number): void {
  // rusted post
  line(ctx, 35, 94, 35, 44, PAL.ink, 7);
  line(ctx, 35, 94, 35, 44, '#4a3a42', 4);
  roundRectPath(ctx, 7, 6, 56, 46, 8);
  fillStroke(ctx, '#15121c', 2.2);
  distress(ctx, 8, 7, 54, 44, 60 + v, 40, 'rgba(150,90,70,0.35)');
  ctx.beginPath();
  if (v === 0) {
    // martini
    ctx.moveTo(20, 15);
    ctx.lineTo(50, 15);
    ctx.lineTo(35, 31);
    ctx.lineTo(35, 43);
    ctx.moveTo(27, 44);
    ctx.lineTo(43, 44);
    ctx.moveTo(35, 31);
    ctx.lineTo(20, 15);
    tube(ctx, TEAL, 2.6);
    circle(ctx, 40, 20, 2.6);
    tube(ctx, '#7dff6a', 1.8);
  } else if (v === 1) {
    // star
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 ? 8 : 18;
      const x = 35 + Math.cos(a) * rr;
      const y = 29 + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    tube(ctx, GOLD, 2.4);
  } else if (v === 2) {
    // horseshoe
    ctx.arc(35, 26, 13, Math.PI * 0.8, Math.PI * 2.2);
    tube(ctx, PINK, 3);
    for (const s of [-1, 1]) line(ctx, 35 + s * 10.5, 34, 35 + s * 9, 44, PINK, 2.4);
  } else {
    // arrow pointing at nothing
    ctx.moveTo(14, 29);
    ctx.lineTo(50, 29);
    ctx.moveTo(41, 18);
    ctx.lineTo(54, 29);
    ctx.lineTo(41, 40);
    tube(ctx, '#ff5a3a', 3);
  }
}

function marquee(ctx: Ctx, v: number): void {
  ctx.save();
  ctx.translate(35, 34);
  ctx.rotate(v ? 0.12 : -0.16);
  poly(ctx, [-30, -20, 30, -20, 30, 16, -30, 16]);
  fillStroke(ctx, '#1b1420', 2.4);
  poly(ctx, [-25, -15, 25, -15, 25, 11, -25, 11]);
  fillStroke(ctx, '#2e2434', 1.2);
  ctx.fillStyle = withAlpha('#efe4cc', 0.75);
  ctx.font = '700 13px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(v ? 'NO' : 'LOOSE', 0, -3);
  ctx.fillText(v ? 'EXIT' : 'SL TS', 0, 9);
  const pts: [number, number][] = [...along(-28, -18, 28, -18, 8), ...along(-28, 14, 28, 14, 8), [-28, -7], [28, -7], [-28, 3], [28, 3]];
  bulbs(ctx, pts, 1.7, GOLD, '#4a3a3a', 40 + v);
  ctx.restore();
  line(ctx, 16, 50, 13, 58, '#3a2e38', 4);
  line(ctx, 52, 50, 57, 58, '#3a2e38', 4);
}

function booth(ctx: Ctx, v: number): void {
  poly(ctx, [10, 80, 70, 80, 68, 38, 12, 38]);
  fillStroke(ctx, '#231528', 2.2);
  poly(ctx, [15, 58, 65, 58, 65, 42, 15, 42]);
  fillStroke(ctx, '#0a060c', 1.4);
  poly(ctx, [8, 62, 72, 62, 72, 57, 8, 57]);
  fillStroke(ctx, '#5a3a48', 1.5);
  // striped awning
  const cols = v ? ['#7a1a3a', '#a89a86'] : ['#1f5560', '#a89a86'];
  for (let i = 0; i < 6; i++) {
    const x = 5 + i * 11.7;
    poly(ctx, [x + 3, 16, x + 12, 16, x + 11.7, 37, x + 5.8, 42, x, 37]);
    fillStroke(ctx, cols[i % 2], 1.4);
  }
  // prizes with teeth
  for (const [x, c] of [[26, '#6a4a7a'], [42, '#4a6a5a'], [55, '#7a5a3a']] as [number, string][]) {
    circle(ctx, x, 51, 5);
    fillStroke(ctx, c, 1.2);
    ctx.fillStyle = '#ff5a7a';
    ctx.fillRect(x - 2.6, 49, 1.6, 1.6);
    ctx.fillRect(x + 1, 49, 1.6, 1.6);
    line(ctx, x - 2, 53.4, x + 2, 53.4, PAL.bone, 0.9);
  }
}

function carousel(ctx: Ctx, v: number): void {
  line(ctx, 27, 78, 27, 4, PAL.ink, 5);
  line(ctx, 27, 78, 27, 4, '#a07a3a', 2.6);
  ctx.save();
  if (v) {
    ctx.translate(54, 0);
    ctx.scale(-1, 1);
  }
  // skeletal horse
  blob(ctx, [10, 40, 20, 34, 36, 34, 42, 40, 38, 50, 16, 50]);
  fillStroke(ctx, '#8d7f8a', 1.8);
  for (let i = 0; i < 4; i++) line(ctx, 20 + i * 5, 37, 19 + i * 5, 48, withAlpha(PAL.ink, 0.6), 1.4);
  poly(ctx, [36, 38, 42, 20, 50, 20, 53, 28, 46, 30, 42, 42]);
  fillStroke(ctx, '#a89aa4', 1.8);
  circle(ctx, 46, 24, 1.5);
  withGlow(ctx, PINK, 6, () => {
    ctx.fillStyle = '#ff7ae0';
    ctx.fill();
  });
  poly(ctx, [40, 22, 34, 24, 36, 30, 31, 33, 37, 38]);
  fillStroke(ctx, '#7a2a5a', 1.2);
  for (const [x, dx] of [[14, -5], [19, 3], [33, -2], [38, 6]] as [number, number][]) {
    line(ctx, x, 49, x + dx, 62, PAL.ink, 4.4);
    line(ctx, x, 49, x + dx, 62, '#8d7f8a', 2.2);
  }
  poly(ctx, [20, 32, 33, 32, 31, 39, 22, 39]);
  fillStroke(ctx, '#8a2a4a', 1.3);
  ctx.restore();
}

function pole(ctx: Ctx): void {
  line(ctx, 30, 128, 32, 8, PAL.ink, 8);
  line(ctx, 30, 128, 32, 8, '#4a3440', 5);
  line(ctx, 8, 22, 56, 18, PAL.ink, 7);
  line(ctx, 8, 22, 56, 18, '#4a3440', 4);
  for (const x of [11, 24, 42, 53]) {
    circle(ctx, x, 14, 3);
    fillStroke(ctx, '#5a7a86', 1.2);
  }
  ctx.beginPath();
  ctx.moveTo(53, 16);
  ctx.quadraticCurveTo(58, 60, 48, 96);
  stroke(ctx, '#171019', 1.6);
}

function chips(ctx: Ctx, v: number): void {
  const n = v ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const y = 40 - i * 7;
    const x = 27 + Math.sin(i * 2 + v) * 3;
    const col = ['#7a1a34', '#1d4a5a', '#3a2a4a', '#6a5420', '#7a1a34'][i];
    ellipse(ctx, x, y + 4, 22, 8);
    fillStroke(ctx, col, 1.6);
    ellipse(ctx, x, y, 22, 8);
    fillStroke(ctx, col, 1.4);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.fillStyle = withAlpha(PAL.bone, 0.65);
      ellipse(ctx, x + Math.cos(a) * 18.5, y + Math.sin(a) * 6.6, 2.4, 1.2);
      ctx.fill();
    }
    ellipse(ctx, x, y, 12, 4.2);
    stroke(ctx, withAlpha(PAL.bone, 0.5), 1);
  }
}

function cards(ctx: Ctx, v: number): void {
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(14 + i * 13, 18 + (i % 2) * 3);
    ctx.rotate(-0.7 + i * 0.55 + v * 0.3);
    roundRectPath(ctx, -8, -11, 16, 22, 2);
    fillStroke(ctx, '#b8ab94', 1.4);
    ctx.fillStyle = (i + v) % 2 ? '#8a1a2a' : '#1a141c';
    ctx.font = '700 11px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(['A', '8', 'K'][i], 0, 4);
    ctx.restore();
  }
}

function lamp(ctx: Ctx): void {
  line(ctx, 13, 62, 13, 16, PAL.ink, 5);
  line(ctx, 13, 62, 13, 16, '#6a5a72', 2.6);
  circle(ctx, 13, 12, 7);
  withGlow(ctx, PINK, 12, () => {
    ctx.fillStyle = '#ff8ae4';
    ctx.fill();
  });
  circle(ctx, 12, 10, 3);
  ctx.fillStyle = '#fff0fb';
  ctx.fill();
  poly(ctx, [7, 62, 19, 62, 17, 57, 9, 57]);
  fillStroke(ctx, '#2a2230', 1.4);
}

// ------------------------------------------------------------------ landmarks

/** The tour bus: a stretched hearse with a bar, now lying where it landed. */
function busBody(ctx: Ctx, w: number, h: number): void {
  const g = linGrad(ctx, 0, 0, 0, h, [[0, '#4a3f5c'], [0.3, '#231c30'], [1, '#0d0a14']]);
  blob(ctx, [0, h * 0.42, w * 0.03, h * 0.12, w * 0.2, 0, w * 0.8, 0, w * 0.93, h * 0.1, w, h * 0.45, w * 0.99, h * 0.86, w * 0.9, h, w * 0.06, h, 0, h * 0.86]);
  fillStroke(ctx, g, 3);
}

function bus(ctx: Ctx): void {
  // dirt berm it plowed up
  ellipse(ctx, 180, 146, 168, 20);
  ctx.fillStyle = 'rgba(8,4,12,0.6)';
  ctx.fill();
  blob(ctx, [4, 148, 40, 120, 90, 134, 150, 126, 60, 160]);
  fillStroke(ctx, '#4a3040', 2);
  ctx.save();
  ctx.translate(34, 36);
  ctx.rotate(0.06);
  busBody(ctx, 292, 92);
  // chrome fin rails
  for (const y of [16, 78]) line(ctx, 14, y, 280, y, withAlpha(PAL.chrome, 0.7), 2.4);
  // coffin windows, one still lit
  for (let i = 0; i < 6; i++) {
    const x = 38 + i * 36;
    poly(ctx, [x, 26, x + 9, 21, x + 18, 26, x + 23, 38, x + 15, 58, x + 3, 58, x - 5, 38]);
    fillStroke(ctx, i === 3 ? '#7a2a5e' : '#0a0710', 1.8, '#6a5a7a');
    if (i !== 3) line(ctx, x + 2, 30 + (i % 3) * 6, x + 16, 48 - (i % 2) * 8, withAlpha('#cfe8ff', 0.4), 1);
  }
  // shattered windshield
  poly(ctx, [262, 14, 284, 24, 289, 48, 266, 52]);
  fillStroke(ctx, '#1d3a4a', 2);
  for (const [x, y] of [[268, 18], [284, 30], [272, 48], [286, 46]]) line(ctx, 276, 34, x, y, withAlpha('#dff6ff', 0.75), 1);
  // band name + sigil
  ctx.font = '26px "Metal Mania", Oswald, sans-serif';
  ctx.textAlign = 'center';
  withGlow(ctx, '#ff2a2a', 8, () => {
    ctx.fillStyle = '#d8202c';
    ctx.fillText('FALSE PROPHET', 138, 78);
  });
  paintSigil(ctx, 270, 72, 12, '#b3121d');
  // torn roof: ribs showing
  poly(ctx, [96, -4, 118, 6, 140, -3, 160, 8, 182, -5, 176, 4, 110, 10]);
  fillStroke(ctx, '#07060a', 1.6, '#5a4a6a');
  poly(ctx, [6, 12, 60, 2, 236, 2, 270, 10, 288, 40, 286, 80, 262, 90, 18, 90, 4, 78]);
  ctx.clip();
  distress(ctx, 0, 0, 290, 92, 21, 200, 'rgba(0,0,0,0.4)');
  halftone(ctx, 0, 56, 290, 36, withAlpha('#000', 0.4), 5, (_px, py) => (py - 50) / 44);
  ctx.restore();
  // wheels, one of them still turning in spirit
  for (const [x, y, r] of [[86, 134, 19], [262, 146, 19], [226, 146, 17]]) {
    circle(ctx, x, y, r);
    fillStroke(ctx, '#100d14', 3);
    circle(ctx, x, y, r * 0.5);
    fillStroke(ctx, '#6a6474', 1.8);
    for (let k = 0; k < 6; k++) line(ctx, x, y, x + Math.cos(k) * r * 0.48, y + Math.sin(k) * r * 0.48, PAL.ink, 1.2);
  }
  // steam from the radiator
  for (let i = 0; i < 4; i++) {
    ellipse(ctx, 334 + (i % 2) * 8, 78 - i * 18, 10 + i * 4, 8 + i * 3);
    ctx.fillStyle = withAlpha('#c8b8d8', 0.16);
    ctx.fill();
  }
}

/** Side view for the intro. */
function busSide(ctx: Ctx): void {
  ctx.save();
  ctx.translate(26, 8);
  busBody(ctx, 140, 38);
  line(ctx, 8, 30, 136, 30, withAlpha(PAL.chrome, 0.8), 1.4);
  for (let i = 0; i < 6; i++) {
    const x = 16 + i * 16;
    poly(ctx, [x, 10, x + 4, 7, x + 8, 10, x + 10, 15, x + 7, 23, x + 1, 23, x - 2, 15]);
    fillStroke(ctx, i % 2 ? '#ffb04a' : '#c06ae0', 1.2);
  }
  poly(ctx, [122, 7, 133, 11, 137, 21, 124, 21]);
  fillStroke(ctx, '#7ad0e8', 1.4);
  paintSigil(ctx, 113, 21, 4, '#ff2a2a');
  ctx.restore();
  // trailer
  roundRectPath(ctx, 2, 16, 21, 28, 3);
  fillStroke(ctx, '#1c1626', 1.8);
  line(ctx, 23, 41, 30, 41, PAL.ink, 3);
  for (const x of [12, 52, 64, 144]) {
    circle(ctx, x, 47, 7);
    fillStroke(ctx, '#0c0a10', 1.8);
    circle(ctx, x, 47, 2.8);
    fillStroke(ctx, '#8a8494', 0.8);
  }
  withGlow(ctx, '#fff0b0', 14, () => {
    ellipse(ctx, 166, 33, 3, 3.6);
    ctx.fillStyle = '#fff6d0';
    ctx.fill();
  });
}

/** THE LAST CHANCE: a casino that is mostly a face. */
function casino(ctx: Ctx): void {
  const cx = 150;
  radialGlow(ctx, cx, 250, 190, PINK, 0.22);
  // twin towers of stacked chips
  for (const s of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const y = 396 - i * 16;
      const w = 27 - i * 0.45;
      const x = cx + s * (104 - i * 1.4);
      roundRectPath(ctx, x - w, y, w * 2, 15, 5);
      fillStroke(ctx, ['#5a1230', '#26183a', '#143a4a'][i % 3], 1.8);
      for (const k of [-0.6, 0, 0.6]) {
        ctx.fillStyle = withAlpha(PAL.bone, 0.55);
        ctx.fillRect(x + k * w - 4, y + 4, 8, 7);
      }
    }
  }
  // main hall
  const hall = () => poly(ctx, [66, 412, 234, 412, 222, 214, 190, 150, 110, 150, 78, 214]);
  hall();
  fillStroke(ctx, linGrad(ctx, 0, 150, 0, 412, [[0, '#2c1a44'], [1, '#0e0718']]), 3);
  ctx.save();
  hall();
  ctx.clip();
  halftone(ctx, 150, 160, 84, 250, withAlpha('#000', 0.4), 6, (px) => (px - 150) / 80);
  ctx.restore();
  for (let y = 236; y < 330; y += 22) {
    for (let x = 94; x < 212; x += 19) {
      const on = (x * 7 + y * 3) % 5 === 0;
      ctx.fillStyle = on ? '#ffb04a' : '#07040c';
      ctx.fillRect(x, y, 9, 12);
    }
  }
  // the mouth: doors with teeth
  blob(ctx, [100, 412, 104, 356, 126, 340, 174, 340, 196, 356, 200, 412]);
  withGlow(ctx, '#ff2a4a', 18, () => fillStroke(ctx, '#30040e', 3));
  ctx.fillStyle = PAL.bone;
  for (let i = 0; i < 7; i++) {
    const x = 108 + i * 12.4;
    const top = 346 + Math.abs(i - 3) * 3.4;
    poly(ctx, [x, top, x + 11, top, x + 5.5, top + 18]);
    fillStroke(ctx, PAL.bone, 1.2);
  }
  // grinning skull crown with dice eyes
  blob(ctx, [cx - 58, 130, cx - 50, 66, cx, 38, cx + 50, 66, cx + 58, 130, cx + 36, 172, cx, 182, cx - 36, 172]);
  withGlow(ctx, PINK, 14, () => fillStroke(ctx, linGrad(ctx, 0, 40, 0, 182, [[0, '#d8cbb4'], [1, '#7a6a72']]), 3));
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + s * 26, 106);
    ctx.rotate(s * 0.14);
    roundRectPath(ctx, -17, -17, 34, 34, 7);
    fillStroke(ctx, '#12060f', 2.4);
    withGlow(ctx, '#ff2a4a', 14, () => {
      circle(ctx, 0, 0, 6);
      ctx.fillStyle = '#ff3a5a';
      ctx.fill();
    });
    ctx.restore();
  }
  poly(ctx, [cx, 128, cx + 8, 144, cx - 8, 144]);
  ctx.fillStyle = PAL.ink;
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    roundRectPath(ctx, cx - 31 + i * 9, 154, 8, 16, 2);
    fillStroke(ctx, '#efe4cc', 1.2);
  }
  // name sign
  roundRectPath(ctx, 58, 190, 184, 36, 8);
  fillStroke(ctx, '#12060f', 3);
  ctx.font = '27px "Metal Mania", Oswald, sans-serif';
  ctx.textAlign = 'center';
  withGlow(ctx, PINK, 12, () => {
    ctx.fillStyle = '#ff7ae0';
    ctx.fillText('LAST CHANCE', cx, 217);
  });
  bulbs(ctx, [...along(64, 194, 236, 194, 17), ...along(64, 222, 236, 222, 17)], 2.1, GOLD, '#4a2a3a', 8);
  // antenna: a neon spade
  ctx.beginPath();
  ctx.moveTo(cx, 4);
  ctx.bezierCurveTo(cx + 24, 22, cx + 16, 38, cx, 29);
  ctx.bezierCurveTo(cx - 16, 38, cx - 24, 22, cx, 4);
  tube(ctx, TEAL, 3);
  ctx.beginPath();
  ctx.moveTo(cx, 27);
  ctx.lineTo(cx, 40);
  ctx.moveTo(cx - 8, 41);
  ctx.lineTo(cx + 8, 41);
  tube(ctx, TEAL, 3);
}

function bulbPost(ctx: Ctx): void {
  poly(ctx, [8, 70, 26, 70, 23, 12, 11, 12]);
  fillStroke(ctx, linGrad(ctx, 8, 0, 26, 0, [[0, '#120a1a'], [1, '#3a2048']]), 1.8);
  bulbs(ctx, along(17, 20, 17, 62, 6), 2.2, PINK, PINK, 3);
  circle(ctx, 17, 8, 6);
  withGlow(ctx, GOLD, 10, () => {
    ctx.fillStyle = '#ffe28a';
    ctx.fill();
  });
}

function neonSign(ctx: Ctx): void {
  for (const x of [38, 132]) {
    line(ctx, x, 78, x, 44, PAL.ink, 7);
    line(ctx, x, 78, x, 44, '#4a3a4a', 4);
  }
  roundRectPath(ctx, 6, 6, 158, 40, 10);
  fillStroke(ctx, '#140b1c', 2.6);
  roundRectPath(ctx, 10, 10, 150, 32, 7);
  tube(ctx, PINK, 2);
  poly(ctx, [64, 48, 106, 48, 85, 60]);
  tube(ctx, GOLD, 2);
}

function billboard(ctx: Ctx): void {
  line(ctx, 22, 78, 22, 40, '#3a2a36', 4);
  line(ctx, 58, 78, 58, 40, '#3a2a36', 4);
  poly(ctx, [4, 6, 76, 3, 77, 44, 5, 47]);
  fillStroke(ctx, '#1a1226', 2.2);
  const r = rng(31);
  withGlow(ctx, PINK, 6, () => {
    for (let j = 0; j < 4; j++) {
      for (let x = 11; x < 70; x += 6) if (r() > 0.34) line(ctx, x, 13 + j * 8, x + 2 + r() * 3, 13 + j * 8 + (r() - 0.5) * 4, withAlpha('#ff6ae0', 0.9), 1.4);
    }
  });
}

/** Rescue site: the bandmate is the prize in a claw machine. */
function claw(ctx: Ctx): void {
  poly(ctx, [12, 24, 78, 24, 78, 122, 12, 122]);
  ctx.fillStyle = withAlpha('#ff9ae8', 0.1);
  ctx.fill();
  line(ctx, 20, 30, 20, 114, withAlpha('#ffffff', 0.35), 3);
  line(ctx, 27, 32, 27, 84, withAlpha('#ffffff', 0.18), 1.5);
  // corner posts with bulbs
  for (const x of [9, 81]) {
    line(ctx, x, 22, x, 126, PAL.ink, 7);
    line(ctx, x, 22, x, 126, '#7a1a4a', 4);
    bulbs(ctx, along(x, 30, x, 118, 8), 1.6, GOLD, GOLD, 4);
  }
  // header
  poly(ctx, [2, 6, 88, 6, 84, 26, 6, 26]);
  fillStroke(ctx, '#3a0f34', 2.4);
  ctx.font = '700 13px Oswald, sans-serif';
  ctx.textAlign = 'center';
  withGlow(ctx, GOLD, 6, () => {
    ctx.fillStyle = '#ffe28a';
    ctx.fillText('GRAB ’EM', 45, 21);
  });
  // the claw, already holding on
  line(ctx, 45, 26, 45, 38, PAL.chrome, 2.4);
  for (const s of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(45, 38);
    ctx.quadraticCurveTo(45 + s * 24, 42, 45 + s * 15, 58);
    stroke(ctx, PAL.ink, 4.6);
    ctx.beginPath();
    ctx.moveTo(45, 38);
    ctx.quadraticCurveTo(45 + s * 24, 42, 45 + s * 15, 58);
    stroke(ctx, PAL.chrome, 2.4);
  }
  // cabinet
  poly(ctx, [4, 120, 86, 120, 88, 146, 2, 146]);
  fillStroke(ctx, linGrad(ctx, 0, 120, 0, 146, [[0, '#7a1a4a'], [1, '#2e0a24']]), 2.4);
  circle(ctx, 28, 130, 4);
  fillStroke(ctx, '#ff3a3a', 1.4);
  line(ctx, 56, 132, 60, 122, PAL.ink, 4);
  circle(ctx, 60, 122, 3.6);
  fillStroke(ctx, '#2fe6ff', 1.3);
  roundRectPath(ctx, 66, 126, 14, 14, 2);
  fillStroke(ctx, '#07040c', 1.4);
}

function clawBase(ctx: Ctx): void {
  ellipse(ctx, 60, 30, 56, 18);
  fillStroke(ctx, '#120a16', 2.6);
  ellipse(ctx, 60, 26, 40, 11);
  fillStroke(ctx, '#2a1230', 1.6);
  withGlow(ctx, PINK, 10, () => {
    ellipse(ctx, 60, 26, 40, 11);
    stroke(ctx, withAlpha(PINK, 0.85), 1.6);
  });
  bulbs(ctx, Array.from({ length: 12 }, (_, i) => [60 + Math.cos((i / 12) * Math.PI * 2) * 48, 30 + Math.sin((i / 12) * Math.PI * 2) * 14] as [number, number]), 2, GOLD, GOLD, 9);
}

function coinBox(ctx: Ctx): void {
  // tall slot pylon used for the lock and the boss's anchors
  poly(ctx, [8, 78, 52, 78, 48, 60, 12, 60]);
  fillStroke(ctx, '#2a1230', 2.2);
  roundRectPath(ctx, 13, 12, 34, 52, 7);
  withGlow(ctx, '#ff2a6a', 10, () => fillStroke(ctx, linGrad(ctx, 13, 0, 47, 0, [[0, '#8a1a3a'], [0.5, '#d83a5a'], [1, '#5a0f2a']]), 2.4));
  roundRectPath(ctx, 18, 24, 24, 14, 2);
  fillStroke(ctx, '#f6ecd4', 1.4);
  ctx.font = '700 12px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b3121d';
  ctx.fillText('666', 30, 35.5);
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(22, 44, 16, 3);
  circle(ctx, 30, 8, 6);
  withGlow(ctx, GOLD, 10, () => {
    ctx.fillStyle = '#ffe28a';
    ctx.fill();
  });
  line(ctx, 48, 40, 55, 26, PAL.ink, 4.4);
  line(ctx, 48, 40, 55, 26, PAL.chrome, 2.2);
  circle(ctx, 55, 24, 4);
  fillStroke(ctx, '#ff2a2a', 1.4);
}

function welcome(ctx: Ctx): void {
  for (const x of [38, 132]) {
    line(ctx, x, 228, x, 40, PAL.ink, 10);
    line(ctx, x, 228, x, 40, '#4a4a6a', 6);
  }
  poly(ctx, [85, 38, 162, 74, 128, 152, 85, 172, 42, 152, 8, 74]);
  fillStroke(ctx, '#d8ccb4', 3.4);
  poly(ctx, [85, 46, 152, 78, 122, 146, 85, 163, 48, 146, 18, 78]);
  stroke(ctx, '#2f7a9a', 2);
  const edge: [number, number][] = [...along(85, 40, 160, 75, 9), ...along(160, 75, 127, 151, 8), ...along(127, 151, 85, 170, 5), ...along(43, 151, 85, 170, 5), ...along(10, 75, 43, 151, 8), ...along(85, 40, 10, 75, 9)];
  bulbs(ctx, edge, 2.4, GOLD, '#5a4a4a', 12);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a1a2a';
  ctx.font = '700 15px Oswald, sans-serif';
  ctx.fillText('YOU ARE NOW', 85, 78);
  ctx.font = '31px "Metal Mania", Oswald, sans-serif';
  ctx.fillStyle = '#b3121d';
  ctx.fillText('LEAVING', 85, 106);
  ctx.font = '700 13px Oswald, sans-serif';
  ctx.fillStyle = '#2a4a6a';
  ctx.fillText('FABULOUS', 85, 125);
  ctx.fillText('REALITY', 85, 141);
  // star on top
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI * 2;
    const rr = i % 2 ? 8 : 26;
    if (i === 0) ctx.moveTo(85 + Math.cos(a) * rr, 28 + Math.sin(a) * rr);
    else ctx.lineTo(85 + Math.cos(a) * rr, 28 + Math.sin(a) * rr);
  }
  withGlow(ctx, '#ff3a2a', 12, () => fillStroke(ctx, '#ff5a3a', 2));
  distress(ctx, 14, 50, 142, 110, 44, 120, 'rgba(60,20,20,0.35)');
}

function ferris(ctx: Ctx): void {
  const cx = 135;
  const cy = 122;
  const R = 104;
  for (const s of [-1, 1]) {
    line(ctx, cx, cy, cx + s * 74, 284, PAL.ink, 11);
    line(ctx, cx, cy, cx + s * 74, 284, '#4a2a4a', 7);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    line(ctx, cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, '#5a3a5a', 2.4);
  }
  circle(ctx, cx, cy, R);
  stroke(ctx, PAL.ink, 9);
  circle(ctx, cx, cy, R);
  stroke(ctx, '#7a3a6a', 5);
  circle(ctx, cx, cy, R - 24);
  stroke(ctx, '#5a3a5a', 2.6);
  bulbs(ctx, Array.from({ length: 36 }, (_, i) => [cx + Math.cos((i / 36) * Math.PI * 2) * R, cy + Math.sin((i / 36) * Math.PI * 2) * R] as [number, number]), 2.6, PINK, '#4a2a3a', 17);
  for (let i = 0; i < 12; i++) {
    if (i === 4 || i === 9) continue; // two cars have already come down
    const a = (i / 12) * Math.PI * 2;
    const x = cx + Math.cos(a) * R;
    const y = cy + Math.sin(a) * R;
    poly(ctx, [x - 10, y + 5, x + 10, y + 5, x + 7, y + 20, x - 7, y + 20]);
    fillStroke(ctx, ['#7a1a3a', '#1d4a5a', '#6a5420'][i % 3], 1.8);
    line(ctx, x - 8, y + 5, x, y - 2, PAL.ink, 1.6);
    line(ctx, x + 8, y + 5, x, y - 2, PAL.ink, 1.6);
  }
  circle(ctx, cx, cy, 17);
  fillStroke(ctx, '#2a1230', 3);
  paintSigil(ctx, cx, cy, 11, '#ff3ad0');
}

function motel(ctx: Ctx): void {
  poly(ctx, [10, 146, 208, 146, 208, 84, 10, 84]);
  fillStroke(ctx, linGrad(ctx, 0, 84, 0, 146, [[0, '#3a4a66'], [1, '#161c2c']]), 2.6);
  poly(ctx, [2, 86, 216, 86, 206, 72, 12, 72]);
  fillStroke(ctx, '#1c2236', 2.4);
  for (let i = 0; i < 5; i++) {
    const x = 20 + i * 38;
    ctx.fillStyle = '#0a0c14';
    ctx.fillRect(x, 100, 14, 44);
    ctx.fillStyle = i === 2 ? '#ffb04a' : '#1a2434';
    ctx.fillRect(x + 18, 104, 13, 16);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 18, 104, 13, 16);
  }
  // sign tower
  line(ctx, 240, 148, 240, 50, PAL.ink, 11);
  line(ctx, 240, 148, 240, 50, '#5a4a66', 7);
  roundRectPath(ctx, 206, 6, 68, 78, 10);
  fillStroke(ctx, '#100a1a', 3);
  ctx.textAlign = 'center';
  ctx.font = '20px "Metal Mania", Oswald, sans-serif';
  withGlow(ctx, TEAL, 10, () => {
    ctx.fillStyle = '#8af4ff';
    ctx.fillText('MOTEL', 240, 32);
  });
  ctx.font = '700 15px Oswald, sans-serif';
  withGlow(ctx, '#ff3a3a', 8, () => {
    ctx.fillStyle = '#ff6a5a';
    ctx.fillText('NO', 240, 53);
  });
  ctx.fillStyle = '#5a3a4a';
  ctx.fillText('ESCAPE', 240, 72);
}

function ribs(ctx: Ctx): void {
  // something enormous went to sleep in the dunes and did not wake up
  for (let i = 0; i < 7; i++) {
    const x = 44 + i * 28;
    const h = 46 + Math.sin((i / 6) * Math.PI) * 46;
    for (const [lw, col] of [[11, PAL.ink], [7, '#a8987e'], [2.6, '#d8c8aa']] as [number, string][]) {
      ctx.beginPath();
      ctx.moveTo(x, 106);
      ctx.bezierCurveTo(x - 16, 106 - h * 0.6, x + 4, 104 - h, x + 24, 108 - h);
      stroke(ctx, col, lw);
    }
  }
  blob(ctx, [10, 104, 14, 78, 34, 70, 48, 84, 46, 106]);
  fillStroke(ctx, '#b8a88c', 2.4);
  ellipse(ctx, 28, 88, 5, 7);
  ctx.fillStyle = PAL.ink;
  ctx.fill();
  blob(ctx, [0, 110, 60, 98, 140, 106, 220, 98, 258, 110]);
  ctx.fillStyle = '#54394f';
  ctx.fill();
}

/** Slot-machine shrine ("ONE-ARMED ORACLE"); reels are drawn by the game. */
function slotShrine(ctx: Ctx, on: boolean): void {
  poly(ctx, [6, 102, 62, 102, 57, 84, 11, 84]);
  fillStroke(ctx, '#2a1636', 2.4);
  const body = () => blob(ctx, [10, 88, 9, 34, 14, 12, 34, 4, 54, 12, 59, 34, 58, 88]);
  withGlow(ctx, on ? GOLD : '#000000', on ? 14 : 0, () => {
    body();
    fillStroke(ctx, linGrad(ctx, 8, 0, 60, 0, on ? [[0, '#6a4a10'], [0.5, '#e0aa3a'], [1, '#6a4410']] : [[0, '#2e2830'], [0.5, '#5a5258'], [1, '#2a242c']]), 2.6);
  });
  // eye-of-providence crest
  poly(ctx, [34, 10, 47, 30, 21, 30]);
  fillStroke(ctx, on ? '#7a1a4a' : '#2a222c', 1.6);
  ellipse(ctx, 34, 24, 5, 3);
  fillStroke(ctx, on ? '#fff0d0' : '#5a5258', 1);
  circle(ctx, 34, 24, 1.6);
  ctx.fillStyle = PAL.ink;
  ctx.fill();
  roundRectPath(ctx, 13, 38, 42, 20, 3);
  fillStroke(ctx, on ? '#f6ecd4' : '#3a343c', 1.8);
  for (const x of [27, 41]) line(ctx, x, 39, x, 57, PAL.ink, 1.4);
  roundRectPath(ctx, 20, 68, 28, 11, 3);
  fillStroke(ctx, '#0a060c', 1.6);
  line(ctx, 58, 62, 67, on ? 38 : 66, PAL.ink, 5);
  line(ctx, 58, 62, 67, on ? 38 : 66, PAL.chrome, 2.6);
  circle(ctx, 67, on ? 36 : 68, 4.4);
  fillStroke(ctx, on ? '#ff2a2a' : '#5a3a3a', 1.6);
}

/** Top-down ghost cars, nose up. */
function ghostCar(ctx: Ctx, v: number): void {
  const col = v ? '#ff7ae0' : '#6af0ff';
  const path = () =>
    v
      ? blob(ctx, [14, 26, 22, 6, 42, 6, 50, 26, 52, 70, 52, 118, 44, 126, 20, 126, 12, 118, 12, 70])
      : blob(ctx, [16, 40, 24, 8, 40, 8, 48, 40, 54, 78, 50, 122, 14, 122, 10, 78]);
  withGlow(ctx, col, 16, () => {
    path();
    ctx.fillStyle = withAlpha(col, 0.34);
    ctx.fill();
  });
  path();
  stroke(ctx, withAlpha('#ffffff', 0.9), 2.4);
  // windshields and a driver-shaped absence
  poly(ctx, [19, 56, 45, 56, 42, 44, 22, 44]);
  ctx.fillStyle = withAlpha('#05030a', 0.85);
  ctx.fill();
  poly(ctx, [20, 96, 44, 96, 46, 106, 18, 106]);
  ctx.fill();
  circle(ctx, 25, 74, 6);
  ctx.fillStyle = withAlpha('#ffffff', 0.9);
  ctx.fill();
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(22, 71, 2.4, 3);
  ctx.fillRect(26, 71, 2.4, 3);
  // headlights
  for (const x of [20, 44]) {
    withGlow(ctx, '#fff0b0', 14, () => {
      ellipse(ctx, x, 13, 4, 5);
      ctx.fillStyle = '#fffbe0';
      ctx.fill();
    });
  }
  // speed scratches off the tail
  for (let i = 0; i < 5; i++) line(ctx, 16 + i * 8, 126, 16 + i * 8, 134 + (i % 2) * 6, withAlpha(col, 0.7), 2);
}

export function registerVegasEnvironmentArt(atlas: ArtAtlas): void {
  for (let v = 0; v < 3; v++) {
    atlas.add(`d_scrub_${v}`, 40, 28, (ctx) => scrub(ctx, 211 + v * 7));
    atlas.add(`d_redrock_${v}`, 44, 30, (ctx) => redrock(ctx, 221 + v * 7));
    atlas.add(`d_cactus_${v}`, 46, 80, (ctx) => cactus(ctx, 231 + v * 7));
  }
  for (let v = 0; v < 2; v++) {
    atlas.add(`d_joshua_${v}`, 70, 96, (ctx) => joshua(ctx, 241 + v * 7));
    atlas.add(`d_steer_${v}`, 44, 32, (ctx) => steer(ctx, 251 + v));
    atlas.add(`d_tires_${v}`, 46, 28, (ctx) => tires(ctx, v));
    atlas.add(`d_hoodoo_${v}`, 56, 110, (ctx) => hoodoo(ctx, 261 + v * 7));
    atlas.add(`d_marquee_${v}`, 70, 62, (ctx) => marquee(ctx, v));
    atlas.add(`d_booth_${v}`, 80, 84, (ctx) => booth(ctx, v));
    atlas.add(`d_carousel_${v}`, 54, 82, (ctx) => carousel(ctx, v));
    atlas.add(`d_chips_${v}`, 54, 54, (ctx) => chips(ctx, v));
    atlas.add(`d_cards_${v}`, 56, 38, (ctx) => cards(ctx, v));
    atlas.add(`fx_ghostcar_${v}`, 64, 142, (ctx) => ghostCar(ctx, v));
  }
  for (let v = 0; v < 4; v++) atlas.add(`d_neon_${v}`, 70, 98, (ctx) => neon(ctx, v));
  atlas.add('d_pole_0', 62, 132, pole);
  atlas.add('d_lamp_0', 26, 66, lamp);
  atlas.add('lm_bus', 360, 172, bus);
  atlas.add('lm_bus_side', 172, 58, busSide);
  atlas.add('lm_casino', 300, 420, casino);
  atlas.add('lm_bulbpost', 34, 72, bulbPost);
  atlas.add('lm_neonsign', 170, 80, neonSign);
  atlas.add('lm_billboard', 80, 80, billboard);
  atlas.add('lm_claw', 90, 150, claw);
  atlas.add('lm_claw_base', 120, 50, clawBase);
  atlas.add('anchor_vegas', 62, 82, coinBox);
  atlas.add('lm_welcome', 170, 230, welcome);
  atlas.add('lm_ferris', 270, 288, ferris);
  atlas.add('lm_motel', 282, 152, motel);
  atlas.add('lm_ribs', 260, 114, ribs);
  atlas.add('lm_slot', 74, 106, (ctx) => slotShrine(ctx, true));
  atlas.add('lm_slot_off', 74, 106, (ctx) => slotShrine(ctx, false));
}
