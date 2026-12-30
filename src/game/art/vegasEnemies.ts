/**
 * Level 2 bestiary: the casino floor and the desert around it, grown into
 * animals. Every silhouette is new; colors avoid the band's own five.
 */
import type { ArtAtlas } from './atlas';
import { roundRectPath } from './fx';
import {
  PAL,
  blob,
  circle,
  ellipse,
  fillStroke,
  halftone,
  line,
  linGrad,
  poly,
  radialGlow,
  stroke,
  withAlpha,
  withGlow,
  type Ctx,
} from './paint';

const GOLD = '#ffcf3a';
const PINK = '#ff3ad0';

function eye(ctx: Ctx, x: number, y: number, r: number, color = '#ff2a2a'): void {
  withGlow(ctx, color, r * 3, () => {
    circle(ctx, x, y, r);
    ctx.fillStyle = color;
    ctx.fill();
  });
  circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.36);
  ctx.fillStyle = '#fff6d0';
  ctx.fill();
}

function fangs(ctx: Ctx, x1: number, y: number, x2: number, n: number, size: number, up = false): void {
  const w = (x2 - x1) / n;
  for (let i = 0; i < n; i++) {
    poly(ctx, [x1 + i * w, y, x1 + (i + 1) * w, y, x1 + (i + 0.5) * w, y + (up ? -size : size)]);
    fillStroke(ctx, PAL.bone, 0.6);
  }
}

/** Run `draw` clipped to the shape `path` traces (keeps shading inside its outline). */
function inside(ctx: Ctx, path: () => void, draw: () => void): void {
  ctx.save();
  path();
  ctx.clip();
  draw();
  ctx.restore();
}

/** Double-stroked curve: ink outline under a colored core. */
function limb(ctx: Ctx, pts: number[], w: number, color: string): void {
  for (const [lw, col] of [[w + 2.6, PAL.ink], [w, color]] as [number, string][]) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    if (pts.length === 6) ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    else for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    stroke(ctx, col, lw);
  }
}

// ------------------------------------------------------------------ regulars

function paintChip(ctx: Ctx, f: number): void {
  const cx = 15;
  const cy = f ? 12 : 15;
  for (const s of [-1, 1]) limb(ctx, [cx + s * 5, cy + 6, cx + s * (f ? 9 : 6), cy + 14], 2, '#3a1a2a');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f ? 0.16 : -0.1);
  circle(ctx, 0, 0, 11);
  withGlow(ctx, '#ff2a5a', 6, () => fillStroke(ctx, '#c2183f', 1.8));
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2);
    ctx.fillStyle = PAL.bone;
    ctx.fillRect(-2, -10.6, 4, 3.4);
    ctx.restore();
  }
  circle(ctx, 0, 0, 7);
  fillStroke(ctx, '#2a0612', 1.2);
  eye(ctx, -3, -2, 1.7, GOLD);
  eye(ctx, 3, -2, 1.7, GOLD);
  fangs(ctx, -4.5, 1.6, 4.5, 4, 3);
  ctx.restore();
}

function paintScorpion(ctx: Ctx, f: number): void {
  const cx = 28;
  const cy = 36;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) limb(ctx, [cx + s * 6, cy + i * 3 - 2, cx + s * (15 + i), cy - 5 + i * 4 + ((i + f) % 2) * 2, cx + s * (17 + i * 2), cy + 6 + i * 3], 1.7, '#7a3a1a');
    // peg-head claws
    limb(ctx, [cx + s * 8, cy - 4, cx + s * 17, cy - 10], 2.6, '#8a4a1a');
    ellipse(ctx, cx + s * 20, cy - 13, 5.5, 4, s * -0.6);
    fillStroke(ctx, '#b86a22', 1.5);
    line(ctx, cx + s * 21, cy - 17, cx + s * 24, cy - (f ? 20 : 17), PAL.chrome, 2);
  }
  // guitar body
  blob(ctx, [cx - 8, cy + 9, cx - 12, cy + 2, cx - 6, cy - 2, cx - 9, cy - 8, cx, cy - 12, cx + 9, cy - 8, cx + 6, cy - 2, cx + 12, cy + 2, cx + 8, cy + 9]);
  fillStroke(ctx, linGrad(ctx, 0, cy - 12, 0, cy + 10, [[0, '#e8963a'], [0.6, '#a8431a'], [1, '#4a160c']]), 1.8);
  circle(ctx, cx, cy + 1, 3.6);
  fillStroke(ctx, '#180806', 1);
  // the tail is the neck, strung and curled over
  limb(ctx, [cx, cy - 8, cx - 20, cy - 26, cx + (f ? 3 : 0), cy - 32], 4, '#5a2a14');
  for (let i = 0; i < 4; i++) line(ctx, cx - 5 - i * 1.6, cy - 14 - i * 4, cx - 9 - i, cy - 12 - i * 4, PAL.chrome, 0.9);
  poly(ctx, [cx + 1, cy - 35, cx + 11, cy - 30, cx + 1, cy - 28]);
  withGlow(ctx, '#ffd24a', 8, () => fillStroke(ctx, '#ffe28a', 1.2));
  eye(ctx, cx - 3.4, cy - 8, 1.7);
  eye(ctx, cx + 3.4, cy - 8, 1.7);
}

function pips(ctx: Ctx, n: number, s: number, color: string): void {
  const p: Record<number, [number, number][]> = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };
  ctx.fillStyle = color;
  for (const [x, y] of p[n]) {
    circle(ctx, x * s, y * s, s * 0.38);
    ctx.fill();
  }
}

function paintDice(ctx: Ctx, f: number): void {
  // a bone cube on three stubby legs, mouth on the seam
  for (const x of [15, 24, 33]) limb(ctx, [x, 38, x + (f ? 2 : -2), 47], 3, '#7a6a52');
  ctx.save();
  ctx.translate(24, 24);
  ctx.rotate(f ? 0.13 : -0.09);
  roundRectPath(ctx, -15, -16, 30, 31, 6);
  fillStroke(ctx, linGrad(ctx, -15, 0, 15, 0, [[0, '#fff6e0'], [1, '#c2ae8a']]), 2.2);
  halftone(ctx, 0, -16, 15, 31, withAlpha('#5a3a1a', 0.3), 3, (px) => px / 15);
  for (const [x, y] of [[-8, -9], [8, -9]]) {
    circle(ctx, x, y, 4.4);
    fillStroke(ctx, '#160408', 1);
    eye(ctx, x, y, 2);
  }
  ctx.fillStyle = '#160408';
  circle(ctx, 0, -2, 2.2);
  ctx.fill();
  roundRectPath(ctx, -11, 3, 22, 9, 3);
  fillStroke(ctx, '#2a060c', 1.3);
  fangs(ctx, -10, 3.4, 10, 5, 4);
  fangs(ctx, -10, 11.6, 10, 5, 3.4, true);
  ctx.restore();
}

/** One face of the die mid-roll (shown while it is in the air). */
function paintDieFace(ctx: Ctx, n: number): void {
  ctx.translate(24, 24);
  roundRectPath(ctx, -15, -15, 30, 30, 6);
  fillStroke(ctx, '#f4ead2', 2.2);
  pips(ctx, n, 8.4, n === 1 || n === 6 ? '#c2183f' : '#160408');
}

function paintBuzzard(ctx: Ctx, f: number): void {
  const cx = 40;
  const cy = 28;
  for (const s of [-1, 1]) {
    const up = f ? -15 : 9;
    ctx.save();
    ctx.translate(cx + s * 5, cy - 2);
    ctx.scale(s, 1);
    // feathers made of bent sign tubing
    blob(ctx, [0, 0, 12, up * 0.7 - 5, 27, up, 34, up + 5, 26, up + 11, 17, up * 0.6 + 12, 6, 9]);
    fillStroke(ctx, '#1a1026', 1.8);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(4 + i * 3, 2);
      ctx.quadraticCurveTo(14 + i * 3, up * 0.6 + i * 2, 21 + i * 4, up + 6 + i);
      withGlow(ctx, i % 2 ? '#2fe6ff' : PINK, 5, () => stroke(ctx, i % 2 ? '#7af0ff' : '#ff8ae4', 1.4));
    }
    ctx.restore();
  }
  blob(ctx, [cx - 7, cy + 11, cx - 9, cy, cx - 4, cy - 8, cx + 4, cy - 8, cx + 9, cy, cx + 7, cy + 11, cx, cy + 16]);
  fillStroke(ctx, '#2a1836', 1.8);
  // bald head + ruff
  ellipse(ctx, cx, cy - 8, 8, 4);
  fillStroke(ctx, '#d8ccc0', 1.3);
  circle(ctx, cx, cy - 13, 5.4);
  fillStroke(ctx, '#e0707a', 1.5);
  poly(ctx, [cx - 2.6, cy - 12, cx + 2.6, cy - 12, cx + 0.6, cy - 3]);
  fillStroke(ctx, GOLD, 1.1);
  eye(ctx, cx - 3, cy - 15, 1.4, '#fff06a');
  eye(ctx, cx + 3, cy - 15, 1.4, '#fff06a');
}

function paintBandit(ctx: Ctx, f: number): void {
  const cx = 44;
  for (const s of [-1, 1]) {
    limb(ctx, [cx + s * 15, 80, cx + s * 19, 93 + (f === (s > 0 ? 1 : 0) ? -3 : 0)], 8, '#5a3a1a');
    poly(ctx, [cx + s * 14, 95, cx + s * 27, 95, cx + s * 24, 88, cx + s * 14, 88]);
    fillStroke(ctx, '#2a1a10', 1.5);
  }
  const body = () => blob(ctx, [cx - 26, 84, cx - 28, 34, cx - 18, 10, cx, 3, cx + 18, 10, cx + 28, 34, cx + 26, 84]);
  body();
  withGlow(ctx, GOLD, 8, () => fillStroke(ctx, linGrad(ctx, cx - 28, 0, cx + 28, 0, [[0, '#7a5010'], [0.4, '#f0bc42'], [1, '#6a3c0c']]), 2.6));
  inside(ctx, body, () => halftone(ctx, cx, 6, 28, 78, withAlpha('#3a1a00', 0.35), 3.4, (px) => (px - cx) / 28));
  // bandana + eyes
  poly(ctx, [cx - 24, 18, cx + 24, 18, cx + 25, 30, cx - 25, 30]);
  fillStroke(ctx, '#8a1220', 1.8);
  eye(ctx, cx - 9, 24, 3.2, '#fff06a');
  eye(ctx, cx + 9, 24, 3.2, '#fff06a');
  // reel window (reels are drawn on top by the game)
  roundRectPath(ctx, cx - 21, 35, 42, 17, 3);
  fillStroke(ctx, '#f6ecd4', 2.2);
  for (const x of [-7, 7]) line(ctx, cx + x, 36, cx + x, 51, PAL.ink, 1.6);
  // payout mouth
  roundRectPath(ctx, cx - 18, 60, 36, 17, 4);
  fillStroke(ctx, '#1c0608', 2);
  fangs(ctx, cx - 17, 60.6, cx + 17, 6, 6);
  fangs(ctx, cx - 17, 76.4, cx + 17, 6, 5, true);
  // the one arm
  const ay = f ? 20 : 26;
  limb(ctx, [cx + 26, 48, cx + 37, 40, cx + 36, ay], 4.4, PAL.chrome);
  circle(ctx, cx + 36, ay - 5, 5.4);
  withGlow(ctx, '#ff2a2a', 8, () => fillStroke(ctx, '#ff3a3a', 1.6));
}

function paintTumble(ctx: Ctx, f: number): void {
  const c = 23;
  const cols = ['#6a4a3a', '#a07a54', '#c9a27a'];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + f * 0.26;
    ctx.beginPath();
    ctx.ellipse(c, c, 19 - (i % 4) * 2, 8 + (i % 5) * 2.4, a, 0.2, Math.PI * 1.75);
    stroke(ctx, i < 4 ? PAL.ink : cols[i % 3], i < 4 ? 4 : 1.8);
  }
  // barbs
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + f * 0.3;
    const x = c + Math.cos(a) * 18;
    const y = c + Math.sin(a) * 18;
    line(ctx, x - 3, y - 3, x + 3, y + 3, PAL.chrome, 1.3);
    line(ctx, x + 3, y - 3, x - 3, y + 3, PAL.chrome, 1.3);
  }
  circle(ctx, c, c, 8);
  ctx.fillStyle = withAlpha('#120608', 0.85);
  ctx.fill();
  eye(ctx, c - 3.4, c - 1, 2.2, '#ff7a2a');
  eye(ctx, c + 3.4, c - 1, 2.2, '#ff7a2a');
}

function paintLizard(ctx: Ctx, f: number): void {
  const cx = 34;
  limb(ctx, [cx - 6, 60, cx - 30, 70, cx - 28, 48], 5, '#3d7a44');
  for (const s of [-1, 1]) limb(ctx, [cx + s * 6, 58, cx + s * 8, 72 + (f ? s : -s)], 5, '#1a1a26');
  // crooner jacket: sequins and bad intentions
  const jacket = () => blob(ctx, [cx - 13, 62, cx - 15, 40, cx - 8, 30, cx + 8, 30, cx + 15, 40, cx + 13, 62]);
  jacket();
  fillStroke(ctx, linGrad(ctx, 0, 30, 0, 62, [[0, '#8a2a8a'], [1, '#3a1050']]), 2);
  inside(ctx, jacket, () => halftone(ctx, cx - 14, 32, 28, 30, withAlpha('#ffb0f4', 0.55), 4, () => 0.35));
  poly(ctx, [cx - 6, 30, cx + 6, 30, cx, 48]);
  fillStroke(ctx, '#f0e8dc', 1.3);
  poly(ctx, [cx - 6, 33, cx, 36, cx + 6, 33, cx + 6, 39, cx, 36, cx - 6, 39]);
  fillStroke(ctx, '#12060f', 1);
  // head
  blob(ctx, [cx - 11, 22, cx - 7, 9, cx + 6, 8, cx + 21, 17, cx + 21, 23, cx + 4, 29, cx - 8, 29]);
  fillStroke(ctx, linGrad(ctx, 0, 8, 0, 29, [[0, '#8ae06a'], [1, '#2f6a3a']]), 2);
  blob(ctx, [cx - 12, 12, cx - 8, 1, cx + 7, 1, cx + 5, 9, cx - 6, 14]);
  fillStroke(ctx, '#140c18', 1.6);
  poly(ctx, [cx - 1, 13, cx + 13, 14, cx + 12, 19, cx, 18]);
  fillStroke(ctx, '#0a060c', 1.2, GOLD);
  line(ctx, cx + 4, 24, cx + 20, 22, PAL.ink, 1.3);
  // mic
  limb(ctx, [cx + 12, 42, cx + 23, 38 - f * 2, cx + 26, 30 - f * 2], 4, '#8a2a8a');
  line(ctx, cx + 26, 31 - f * 2, cx + 25, 25 - f * 2, PAL.chrome, 3);
  circle(ctx, cx + 25, 23 - f * 2, 4);
  fillStroke(ctx, '#3a3a48', 1.5, PAL.chrome);
}

// ------------------------------------------------------------------ guardians

function paintLoanShark(ctx: Ctx, f: number): void {
  const cx = 75;
  // torso rising out of the sand, in a suit it does not need
  blob(ctx, [26, 122, 34, 72, 54, 54, 96, 54, 116, 72, 124, 122]);
  fillStroke(ctx, linGrad(ctx, 0, 54, 0, 122, [[0, '#2f3a52'], [1, '#10141f']]), 3);
  for (let x = 34; x < 120; x += 9) line(ctx, x, 64 + Math.abs(x - cx) * 0.3, x - 2, 120, withAlpha('#aebbd8', 0.22), 1);
  poly(ctx, [cx - 15, 56, cx + 15, 56, cx, 96]);
  fillStroke(ctx, '#e8dcc4', 2);
  poly(ctx, [cx - 5, 62, cx + 5, 62, cx + 7, 92, cx, 100, cx - 7, 92]);
  fillStroke(ctx, '#a81a2a', 1.6);
  // dorsal fin
  poly(ctx, [cx + 14, 26, cx + 46, 0, cx + 42, 44]);
  fillStroke(ctx, '#3f7a92', 2.6);
  // head
  blob(ctx, [cx - 44, 36, cx - 20, 10, cx + 14, 12, cx + 40, 34, cx + 32, 56, cx - 6, 64, cx - 34, 56]);
  fillStroke(ctx, linGrad(ctx, 0, 10, 0, 62, [[0, '#6cc4de'], [0.55, '#3a7f9a'], [0.6, '#dfe8ea'], [1, '#a8b8c0']]), 3);
  for (let i = 0; i < 3; i++) line(ctx, cx + 20 + i * 5, 34, cx + 17 + i * 5, 48, withAlpha(PAL.ink, 0.7), 2);
  // grin with one gold tooth
  const gape = f ? 14 : 8;
  blob(ctx, [cx - 38, 42, cx, 44, cx + 18, 42, cx + 8, 44 + gape, cx - 22, 44 + gape]);
  fillStroke(ctx, '#3a0610', 2);
  fangs(ctx, cx - 33, 43, cx + 13, 8, 7);
  poly(ctx, [cx - 10, 43, cx - 4, 43, cx - 7, 51]);
  withGlow(ctx, GOLD, 6, () => fillStroke(ctx, GOLD, 1));
  // tiny shades
  poly(ctx, [cx - 32, 24, cx - 13, 22, cx - 14, 32, cx - 28, 33]);
  fillStroke(ctx, '#08060c', 1.8, PAL.chrome);
  poly(ctx, [cx - 8, 21, cx + 11, 22, cx + 8, 32, cx - 6, 32]);
  fillStroke(ctx, '#08060c', 1.8, PAL.chrome);
  // fins as arms: one holds a contract
  limb(ctx, [36, 82, 14, 88, 12, f ? 96 : 104], 11, '#3a7f9a');
  limb(ctx, [114, 82, 138, 82, 136, f ? 62 : 68], 11, '#3a7f9a');
  roundRectPath(ctx, 124, f ? 38 : 44, 24, 28, 2);
  fillStroke(ctx, '#efe4cc', 1.6);
  for (let i = 0; i < 4; i++) line(ctx, 128, (f ? 44 : 50) + i * 5, 144, (f ? 44 : 50) + i * 5, withAlpha(PAL.ink, 0.6), 1.2);
  // sand collar
  blob(ctx, [6, 124, 40, 110, 75, 118, 112, 110, 146, 124, 75, 134]);
  fillStroke(ctx, '#7a5266', 2);
}

function paintFin(ctx: Ctx, f: number): void {
  poly(ctx, [14, 46, 34, 6 + f * 3, 48, 46]);
  withGlow(ctx, '#58b8d8', 8, () => fillStroke(ctx, linGrad(ctx, 0, 6, 0, 46, [[0, '#8adcf4'], [1, '#2a5f78']]), 2.6));
  blob(ctx, [0, 50, 14, 40, 30, 46, 48, 40, 62, 50, 30, 55]);
  fillStroke(ctx, '#7a5266', 1.8);
  for (const x of [8, 52]) line(ctx, x, 44, x + (x < 30 ? -6 : 6), 36 - f * 3, '#a87a8a', 2);
}

function paintSnakeHead(ctx: Ctx, f: number): void {
  const cx = 55;
  // hood with a die pip on each side
  blob(ctx, [cx - 34, 56, cx - 30, 24, cx - 12, 8, cx + 12, 8, cx + 30, 24, cx + 34, 56, cx + 14, 84, cx - 14, 84]);
  withGlow(ctx, '#ff6a1f', 10, () => fillStroke(ctx, linGrad(ctx, 0, 8, 0, 84, [[0, '#c85a22'], [1, '#4a180e']]), 3));
  for (let i = 0; i < 4; i++) {
    poly(ctx, [cx - 8, 14 + i * 9, cx, 9 + i * 9, cx + 8, 14 + i * 9, cx, 19 + i * 9]);
    fillStroke(ctx, i % 2 ? '#e8a04a' : '#2a0c08', 1);
  }
  // snake eyes: two single pips
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + s * 17, 40);
    ctx.rotate(s * 0.2);
    roundRectPath(ctx, -11, -11, 22, 22, 5);
    fillStroke(ctx, '#f6ecd4', 2);
    eye(ctx, 0, 0, 4.6);
    ctx.restore();
  }
  const open = f ? 16 : 9;
  blob(ctx, [cx - 20, 64, cx, 58, cx + 20, 64, cx + 13, 68 + open, cx - 13, 68 + open]);
  fillStroke(ctx, '#3a0410', 2.2);
  for (const s of [-1, 1]) {
    poly(ctx, [cx + s * 13, 62, cx + s * 6, 62, cx + s * 10, 78]);
    fillStroke(ctx, PAL.bone, 1.3);
  }
  ctx.beginPath();
  ctx.moveTo(cx, 68 + open);
  ctx.lineTo(cx, 84 + open);
  ctx.moveTo(cx, 84 + open);
  ctx.lineTo(cx - 5, 91 + open);
  ctx.moveTo(cx, 84 + open);
  ctx.lineTo(cx + 5, 91 + open);
  stroke(ctx, '#ff3a5a', 2.6);
}

function paintSnakeSeg(ctx: Ctx, tail: boolean): void {
  const c = 26;
  if (tail) {
    for (let i = 0; i < 4; i++) {
      ellipse(ctx, c, 38 - i * 9, 13 - i * 2, 7);
      fillStroke(ctx, i % 2 ? '#d8b878' : '#a87a3a', 1.8);
    }
    return;
  }
  circle(ctx, c, c, 20);
  fillStroke(ctx, linGrad(ctx, 0, 6, 0, 46, [[0, '#d06a2a'], [1, '#4a180e']]), 2.6);
  poly(ctx, [c, 9, c + 13, c, c, 43, c - 13, c]);
  fillStroke(ctx, '#2a0c08', 1.4);
  poly(ctx, [c, 16, c + 7, c, c, 36, c - 7, c]);
  fillStroke(ctx, '#f0b45a', 1);
}

function paintSlim(ctx: Ctx, f: number): void {
  const cx = 60;
  // a forty-foot neon cowboy, condensed: steel frame, live tubes
  const T = (pts: number[], color: string, w = 4) => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    stroke(ctx, PAL.ink, w + 5);
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    withGlow(ctx, color, 11, () => stroke(ctx, color, w));
    stroke(ctx, withAlpha('#ffffff', 0.8), w * 0.36);
  };
  // legs
  T([cx - 5, 104, cx - 14, 130, cx - 12, 156], '#2fa8ff');
  T([cx + 5, 104, cx + 16, 130, cx + 13, 156], '#2fa8ff');
  T([cx - 22, 158, cx - 8, 158], '#ff8a2a');
  T([cx + 9, 158, cx + 24, 158], '#ff8a2a');
  // vest
  poly(ctx, [cx - 17, 58, cx + 17, 58, cx + 12, 104, cx - 12, 104]);
  fillStroke(ctx, '#150b22', 3);
  T([cx - 17, 58, cx + 17, 58, cx + 12, 104, cx - 12, 104, cx - 17, 58], '#ff3ad0', 3.2);
  T([cx, 60, cx, 102], '#ff3ad0', 1.8);
  poly(ctx, [cx - 9, 101, cx + 9, 101, cx + 9, 109, cx - 9, 109]);
  withGlow(ctx, GOLD, 8, () => fillStroke(ctx, GOLD, 1.8));
  // draw arm: up on frame 1
  if (f) T([cx + 17, 62, cx + 36, 66, cx + 52, 60], '#ff3ad0');
  else T([cx + 17, 62, cx + 34, 80, cx + 28, 98], '#ff3ad0');
  T(f ? [cx + 50, 62, cx + 58, 58] : [cx + 26, 98, cx + 28, 110], '#e8f4ff', 5);
  T([cx - 17, 62, cx - 36, 78, cx - 42, 58], '#ff3ad0');
  // skull + hat
  blob(ctx, [cx - 13, 34, cx + 13, 34, cx + 12, 48, cx + 6, 56, cx - 6, 56, cx - 12, 48]);
  fillStroke(ctx, '#efe4cc', 2.4);
  eye(ctx, cx - 5, 42, 2.8, '#2fe6ff');
  eye(ctx, cx + 5, 42, 2.8, '#2fe6ff');
  line(ctx, cx - 5, 51, cx + 5, 51, PAL.ink, 1.6);
  for (let i = -1; i <= 1; i++) line(ctx, cx + i * 3, 49, cx + i * 3, 53, PAL.ink, 1);
  T([cx - 32, 34, cx - 18, 30, cx + 18, 30, cx + 32, 34], '#ff8a2a', 4);
  T([cx - 14, 29, cx - 12, 10, cx, 14, cx + 12, 10, cx + 14, 29], '#ff8a2a', 3.4);
}

function paintWheelBody(ctx: Ctx, f: number): void {
  const cx = 80;
  // pedestal legs
  for (const s of [-1, 1]) {
    limb(ctx, [cx + s * 18, 120, cx + s * 42, 134, cx + s * 40, 164 - (f === (s > 0 ? 1 : 0) ? 4 : 0)], 11, '#5a2a14');
    ellipse(ctx, cx + s * 42, 166, 13, 5);
    fillStroke(ctx, '#2a120a', 2);
  }
  circle(ctx, cx, 80, 74);
  withGlow(ctx, GOLD, 12, () => fillStroke(ctx, linGrad(ctx, 6, 6, 154, 154, [[0, '#c98a2a'], [0.5, '#5a3210'], [1, '#a86a1a']]), 3.4));
  circle(ctx, cx, 80, 64);
  fillStroke(ctx, '#12060a', 2.4);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    circle(ctx, cx + Math.cos(a) * 69, 80 + Math.sin(a) * 69, 2.6);
    withGlow(ctx, (i + f) % 2 ? GOLD : '#ff3a3a', 6, () => {
      ctx.fillStyle = (i + f) % 2 ? '#ffe28a' : '#ff5a5a';
      ctx.fill();
    });
  }
}

/** The spinning disc (rotated by the game) — alternating pockets and a scream. */
function paintWheelDisc(ctx: Ctx): void {
  const c = 64;
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, 60, a0, a0 + Math.PI / 8);
    ctx.closePath();
    fillStroke(ctx, i === 0 ? '#1f8a4a' : i % 2 ? '#b01a30' : '#17101a', 1.6);
    ctx.save();
    ctx.translate(c + Math.cos(a0 + Math.PI / 16) * 50, c + Math.sin(a0 + Math.PI / 16) * 50);
    ctx.rotate(a0 + Math.PI / 16 + Math.PI / 2);
    ctx.fillStyle = PAL.bone;
    ctx.font = '700 9px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(i === 0 ? '0' : String((i * 7) % 36 || 13), 0, 3);
    ctx.restore();
  }
  circle(ctx, c, c, 36);
  fillStroke(ctx, linGrad(ctx, 30, 30, 100, 100, [[0, '#f0c04a'], [1, '#6a3c0c']]), 2.4);
}

function paintWheelFace(ctx: Ctx): void {
  const c = 34;
  circle(ctx, c, c, 26);
  fillStroke(ctx, '#e8dcc4', 2.4);
  eye(ctx, c - 9, c - 6, 4.6);
  eye(ctx, c + 9, c - 6, 4.6);
  blob(ctx, [c - 14, c + 6, c, c + 3, c + 14, c + 6, c + 8, c + 18, c - 8, c + 18]);
  fillStroke(ctx, '#2a060c', 1.8);
  fangs(ctx, c - 11, c + 6, c + 11, 6, 5);
}

// ------------------------------------------------------------------ the pit boss

function paintPitBody(ctx: Ctx): void {
  const cx = 130;
  // the table IS the lower half
  blob(ctx, [18, 214, 40, 186, 130, 176, 220, 186, 242, 214, 226, 250, 130, 268, 34, 250]);
  fillStroke(ctx, linGrad(ctx, 0, 176, 0, 268, [[0, '#6a3414'], [1, '#2a120a']]), 3.4);
  blob(ctx, [34, 212, 54, 194, 130, 186, 206, 194, 226, 212, 210, 236, 130, 248, 50, 236]);
  fillStroke(ctx, '#0f4a34', 2.4);
  for (let i = 0; i < 7; i++) {
    roundRectPath(ctx, 62 + i * 20, 208 + Math.abs(i - 3) * -1.5, 15, 21, 2);
    stroke(ctx, withAlpha('#ffe28a', 0.65), 1.4);
  }
  // tuxedo of night
  const tux = () => poly(ctx, [cx - 26, 52, cx + 26, 52, cx + 62, 88, cx + 48, 198, cx - 48, 198, cx - 62, 88]);
  tux();
  withGlow(ctx, PINK, 16, () => fillStroke(ctx, linGrad(ctx, 0, 52, 0, 198, [[0, '#26122e'], [1, '#08040c']]), 3.4));
  inside(ctx, tux, () => halftone(ctx, cx + 6, 56, 56, 140, withAlpha(PINK, 0.16), 5, (px) => (px - cx) / 60));
  poly(ctx, [cx - 15, 52, cx + 15, 52, cx + 7, 150, cx - 7, 150]);
  fillStroke(ctx, '#efe4cc', 2);
  for (const s of [-1, 1]) {
    poly(ctx, [cx + s * 13, 52, cx + s * 30, 62, cx + s * 9, 146]);
    fillStroke(ctx, '#7a1030', 2);
  }
  // bow tie: a pair of dice
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + s * 10, 60);
    ctx.rotate(s * 0.5);
    roundRectPath(ctx, -7, -7, 14, 14, 3);
    fillStroke(ctx, '#d8203a', 1.8);
    circle(ctx, 0, 0, 2.2);
    ctx.fillStyle = PAL.bone;
    ctx.fill();
    ctx.restore();
  }
  for (const y of [86, 106, 126]) {
    circle(ctx, cx, y, 3);
    withGlow(ctx, GOLD, 5, () => fillStroke(ctx, GOLD, 1));
  }
  // epaulettes of stacked chips
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ellipse(ctx, cx + s * 52, 86 - i * 6, 18 - i, 7);
      fillStroke(ctx, ['#8a1a34', '#1d5a6a', '#8a6a1a', '#5a2a7a'][i], 1.8);
    }
  }
}

function paintPitHead(ctx: Ctx): void {
  const cx = 48;
  blob(ctx, [cx - 26, 46, cx - 22, 26, cx, 16, cx + 22, 26, cx + 26, 46, cx + 18, 74, cx + 9, 92, cx - 9, 92, cx - 18, 74]);
  fillStroke(ctx, linGrad(ctx, cx - 26, 0, cx + 26, 0, [[0, '#a8987e'], [0.45, '#fff2d8'], [1, '#a08e78']]), 3);
  // sockets full of roulette
  for (const s of [-1, 1]) {
    circle(ctx, cx + s * 11, 50, 8.4);
    fillStroke(ctx, '#0a0408', 1.8);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 11, 50);
      ctx.arc(cx + s * 11, 50, 6.8, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
      ctx.fillStyle = i % 2 ? '#ff2a4a' : '#1a0a10';
      ctx.fill();
    }
    eye(ctx, cx + s * 11, 50, 2.2, '#fff06a');
  }
  poly(ctx, [cx, 58, cx + 4, 67, cx - 4, 67]);
  ctx.fillStyle = PAL.ink;
  ctx.fill();
  // a smile that has never paid out
  for (let i = 0; i < 6; i++) {
    roundRectPath(ctx, cx - 16 + i * 5.4, 73 + Math.abs(i - 2.5) * -1.2, 5, 11, 1.4);
    fillStroke(ctx, i === 4 ? GOLD : '#efe4cc', 1.2);
  }
  // dealer visor
  blob(ctx, [cx - 36, 38, cx - 24, 22, cx, 17, cx + 24, 22, cx + 36, 38, cx + 18, 35, cx, 33, cx - 18, 35]);
  withGlow(ctx, '#3aff9a', 12, () => fillStroke(ctx, withAlpha('#2ad88a', 0.85), 2.2));
  // pompadour
  blob(ctx, [cx - 22, 23, cx - 26, 8, cx - 6, 2, cx + 18, 3, cx + 27, 14, cx + 20, 24, cx, 17]);
  fillStroke(ctx, '#160c1c', 2.4);
}

function paintPitHand(ctx: Ctx): void {
  // right hand, palm down, dealing; mirrored for the left
  poly(ctx, [22, 62, 44, 62, 42, 44, 24, 44]);
  fillStroke(ctx, '#efe4cc', 2);
  circle(ctx, 33, 55, 3);
  withGlow(ctx, GOLD, 5, () => fillStroke(ctx, GOLD, 1));
  blob(ctx, [20, 44, 18, 28, 26, 22, 42, 22, 48, 30, 46, 44]);
  fillStroke(ctx, '#f8f2e6', 2.2);
  for (const [x, a] of [[22, -0.35], [29, -0.12], [36, 0.1], [43, 0.32]] as [number, number][]) {
    const ex = x + Math.sin(a) * 20;
    line(ctx, x, 27, ex, 6, PAL.ink, 8);
    line(ctx, x, 27, ex, 6, '#f8f2e6', 5);
  }
  limb(ctx, [20, 38, 8, 32, 7, 24], 5, '#f8f2e6');
}

/** Neon roulette halo behind the boss. */
function paintPitHalo(ctx: Ctx): void {
  const c = 120;
  for (let i = 0; i < 18; i++) {
    const a0 = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c, c, 104, a0, a0 + Math.PI / 9);
    ctx.arc(c, c, 82, a0 + Math.PI / 9, a0, true);
    ctx.closePath();
    ctx.fillStyle = withAlpha(i % 2 ? '#ff2a4a' : '#5a1a7a', 0.6);
    ctx.fill();
  }
  for (const r of [106, 80]) {
    circle(ctx, c, c, r);
    withGlow(ctx, GOLD, 12, () => stroke(ctx, '#ffcf5a', 3));
  }
  radialGlow(ctx, c, c, 78, PINK, 0.3);
}

// ------------------------------------------------------------------ projectiles

function paintCard(ctx: Ctx): void {
  roundRectPath(ctx, 2, 3, 20, 13, 2);
  withGlow(ctx, '#ff2a4a', 7, () => fillStroke(ctx, '#fff6e4', 1.6, '#ff2a4a'));
  poly(ctx, [12, 5.4, 16, 9.5, 12, 13.6, 8, 9.5]);
  ctx.fillStyle = '#ff2a4a';
  ctx.fill();
}

function paintChipShot(ctx: Ctx): void {
  circle(ctx, 9, 9, 6.8);
  withGlow(ctx, '#ff3a6a', 7, () => fillStroke(ctx, '#ff4a7a', 1.4));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    circle(ctx, 9 + Math.cos(a) * 5.4, 9 + Math.sin(a) * 5.4, 1.2);
    ctx.fillStyle = '#fff6e4';
    ctx.fill();
  }
  circle(ctx, 9, 9, 2.4);
  ctx.fillStyle = '#fff6e4';
  ctx.fill();
}

function paintCoin(ctx: Ctx): void {
  circle(ctx, 9, 9, 6.6);
  withGlow(ctx, GOLD, 8, () => fillStroke(ctx, '#ffd95a', 1.6, '#7a3c00'));
  ctx.font = '700 9px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a3c00';
  ctx.fillText('7', 9, 12.4);
}

function paintReel(ctx: Ctx, sym: number): void {
  ctx.translate(8, 8);
  if (sym === 0) {
    ctx.font = '700 15px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d8142c';
    ctx.fillText('7', 0, 5.6);
  } else if (sym === 1) {
    for (const s of [-1, 1]) {
      circle(ctx, s * 3.4, 3, 3);
      fillStroke(ctx, '#c2183f', 1);
      line(ctx, s * 3.4, 0, 1, -6, '#2f7a3a', 1.3);
    }
  } else if (sym === 2) {
    circle(ctx, 0, -1, 5);
    fillStroke(ctx, '#e8dcc4', 1.2);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(-3, -2, 2, 2.4);
    ctx.fillRect(1, -2, 2, 2.4);
    ctx.fillRect(-2, 3, 4, 3);
  } else {
    ctx.beginPath();
    ctx.moveTo(-4.6, 4);
    ctx.quadraticCurveTo(-4, -6, 0, -6);
    ctx.quadraticCurveTo(4, -6, 4.6, 4);
    ctx.closePath();
    fillStroke(ctx, '#e0aa2a', 1.2);
    circle(ctx, 0, 5, 1.6);
    ctx.fillStyle = PAL.ink;
    ctx.fill();
  }
}

export function registerVegasEnemyArt(atlas: ArtAtlas): void {
  for (const f of [0, 1]) {
    atlas.add(`e_chip_${f}`, 30, 32, (ctx) => paintChip(ctx, f));
    atlas.add(`e_scorpion_${f}`, 56, 52, (ctx) => paintScorpion(ctx, f));
    atlas.add(`e_dice_${f}`, 48, 50, (ctx) => paintDice(ctx, f));
    atlas.add(`e_buzzard_${f}`, 80, 50, (ctx) => paintBuzzard(ctx, f));
    atlas.add(`e_bandit_${f}`, 90, 100, (ctx) => paintBandit(ctx, f));
    atlas.add(`e_tumble_${f}`, 46, 46, (ctx) => paintTumble(ctx, f));
    atlas.add(`e_lizard_${f}`, 68, 76, (ctx) => paintLizard(ctx, f));
    atlas.add(`b_loanshark_${f}`, 152, 136, (ctx) => paintLoanShark(ctx, f));
    atlas.add(`b_loanshark_fin_${f}`, 62, 58, (ctx) => paintFin(ctx, f));
    atlas.add(`b_snakeeyes_${f}`, 110, 112, (ctx) => paintSnakeHead(ctx, f));
    atlas.add(`b_slim_${f}`, 124, 166, (ctx) => paintSlim(ctx, f));
    atlas.add(`b_wheel_${f}`, 160, 174, (ctx) => paintWheelBody(ctx, f));
  }
  for (let n = 1; n <= 6; n++) atlas.add(`e_dice_face_${n}`, 48, 48, (ctx) => paintDieFace(ctx, n));
  for (let n = 0; n < 4; n++) atlas.add(`reel_${n}`, 16, 16, (ctx) => paintReel(ctx, n));
  atlas.add('b_snake_seg', 52, 52, (ctx) => paintSnakeSeg(ctx, false));
  atlas.add('b_snake_tail', 52, 52, (ctx) => paintSnakeSeg(ctx, true));
  atlas.add('b_wheel_disc', 128, 128, paintWheelDisc);
  atlas.add('b_wheel_face', 68, 68, paintWheelFace);
  atlas.add('pit_body', 260, 276, paintPitBody);
  atlas.add('pit_head', 96, 98, paintPitHead);
  atlas.add('pit_hand', 66, 66, paintPitHand);
  atlas.add('pit_halo', 240, 240, paintPitHalo);
  atlas.add('p_card', 24, 19, paintCard);
  atlas.add('p_chip', 18, 18, paintChipShot);
  atlas.add('p_coin', 18, 18, paintCoin);
}
