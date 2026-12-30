/**
 * DEV ONLY — character-skin contact sheet (see tools/skin-sheet.html).
 *
 * Paints every appearance through the real pipeline (ArtAtlas +
 * registerCharacterArt + build) and lays every skin side by side for each
 * member: three frames at menu scale, all frames at gameplay scale (plus the
 * same row mirrored), the captive pose, the portrait (full size and at the two
 * HUD sizes) and the SOLO emblem. Also produces a clipping report that
 * scripts/capture-skins.mjs turns into an exit code.
 *
 * Not imported by the game; Vite's production build never sees this file.
 */
import { ART_RES } from '../config/gameConfig';
import { BAND, MEMBER_ORDER } from '../data/band';
import { LOOK_FRAMES, SKINS, allAppearances, resolveAppearance, type Appearance } from '../data/skins';
import { ArtAtlas } from '../game/art/atlas';
import { MUSICIAN_FRAME, registerCharacterArt } from '../game/art/characters';

interface SheetReport {
  ready: boolean;
  frame: typeof MUSICIAN_FRAME;
  /** Musician / captive frames with opaque paint on the outermost pixel ring. */
  clipped: string[];
  /** Musician / captive frames that painted nothing. */
  empty: string[];
  /** "art failed" errors reported by the atlas, plus sheet failures. */
  errors: string[];
  /** Page-space rect of each member's block (for per-member screenshots). */
  blocks: Record<string, { x: number; y: number; w: number; h: number }>;
}

declare global {
  interface Window {
    __SHEET__?: SheetReport;
  }
}

const report: SheetReport = { ready: false, frame: MUSICIAN_FRAME, clipped: [], empty: [], errors: [], blocks: {} };
window.__SHEET__ = report;

const FW = MUSICIAN_FRAME.w;
const FH = MUSICIAN_FRAME.h;
const MENU = 3;
const PAD = 14;
const LABEL = 15;
const PANEL_W = Math.max(MENU * FW * 3, FW * 8) + PAD * 2;
const ROW_MENU = FH * MENU;
const PANEL_H = LABEL + ROW_MENU + (LABEL + FH) * 2 + LABEL + 150 + PAD * 2 + 22;
const GROUND_BG = '#191420';
const GROUND_FG = '#231c2b';

function build(): ArtAtlas {
  const atlas = new ArtAtlas();
  const original = console.error;
  console.error = (...args: unknown[]) => {
    if (args[0] === 'art failed') report.errors.push(`${String(args[1])}: ${String(args[2])}`);
    original.apply(console, args);
  };
  try {
    registerCharacterArt(atlas);
    atlas.build();
  } finally {
    console.error = original;
  }
  return atlas;
}

function audit(atlas: ArtAtlas): void {
  for (const look of allAppearances()) {
    for (const key of [...LOOK_FRAMES.map((f) => look.sprite(f)), look.captive]) {
      let c: HTMLCanvasElement;
      try {
        c = atlas.canvasOf(key);
      } catch (err) {
        report.errors.push(`${key}: ${String(err)}`);
        continue;
      }
      const { width: w, height: h } = c;
      if (w !== Math.ceil(FW * ART_RES) || h !== Math.ceil(FH * ART_RES)) report.errors.push(`${key}: cell is ${w}x${h}`);
      const data = c.getContext('2d')!.getImageData(0, 0, w, h).data;
      let any = false;
      let edge = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const a = data[(y * w + x) * 4 + 3];
          if (a > 0) any = true;
          if (a > 40 && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) edge++;
        }
      }
      if (!any) report.empty.push(key);
      if (edge > 0) report.clipped.push(`${key} (${edge}px)`);
    }
    for (const key of [look.portrait, look.solo]) {
      try {
        atlas.canvasOf(key);
      } catch (err) {
        report.errors.push(`${key}: ${String(err)}`);
      }
    }
  }
}

function ground(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, groundY: number): void {
  ctx.fillStyle = GROUND_BG;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = GROUND_FG;
  ctx.fillRect(x, y + groundY, w, h - groundY);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < w; i += 23) ctx.fillRect(x + i, y + groundY + ((i * 7) % 5), 9, 1);
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = '#9a90a8'): void {
  ctx.fillStyle = color;
  ctx.font = '11px ui-monospace, Consolas, monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x, y + 2);
}

function panel(ctx: CanvasRenderingContext2D, atlas: ArtAtlas, look: Appearance, x0: number, y0: number): void {
  const frame = (key: string, x: number, y: number, scale: number, mirror = false) => {
    const src = atlas.canvasOf(key);
    ctx.save();
    if (mirror) {
      ctx.translate(x + FW * scale, y);
      ctx.scale(-1, 1);
      ctx.drawImage(src, 0, 0, FW * scale, FH * scale);
    } else {
      ctx.drawImage(src, x, y, FW * scale, FH * scale);
    }
    ctx.restore();
  };
  let y = y0 + PAD;
  const x = x0 + PAD;
  ctx.fillStyle = look.fxCss;
  ctx.font = 'bold 15px ui-monospace, Consolas, monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(`${look.name}   [${look.spritePrefix}*]`, x, y);
  y += 22;

  label(ctx, `menu scale ${MENU}x — idle0 / run1 / atk`, x, y);
  y += LABEL;
  ground(ctx, x, y, FW * MENU * 3, ROW_MENU, FH * MUSICIAN_FRAME.originY * MENU);
  (['idle0', 'run1', 'atk'] as const).forEach((f, i) => frame(look.sprite(f), x + i * FW * MENU, y, MENU));
  y += ROW_MENU;

  label(ctx, `gameplay scale 1x — ${LOOK_FRAMES.join(' ')} | captive`, x, y);
  y += LABEL;
  ground(ctx, x, y, FW * 8, FH, FH * MUSICIAN_FRAME.originY);
  LOOK_FRAMES.forEach((f, i) => frame(look.sprite(f), x + i * FW, y, 1));
  frame(look.captive, x + 7 * FW, y, 1);
  y += FH;

  label(ctx, 'gameplay scale 1x, mirrored (facing left)', x, y);
  y += LABEL;
  ground(ctx, x, y, FW * 8, FH, FH * MUSICIAN_FRAME.originY);
  LOOK_FRAMES.forEach((f, i) => frame(look.sprite(f), x + i * FW, y, 1, true));
  frame(look.captive, x + 7 * FW, y, 1, true);
  y += FH;

  label(ctx, 'portrait 128x150 | HUD leader 0.39x | HUD roster 0.235x | SOLO emblem 120 | 2x idle0', x, y);
  y += LABEL;
  const por = atlas.canvasOf(look.portrait);
  ctx.drawImage(por, x, y, 128, 150);
  ctx.drawImage(por, x + 140, y, 128 * 0.39, 150 * 0.39);
  ctx.drawImage(por, x + 140, y + 70, 128 * 0.235, 150 * 0.235);
  ctx.drawImage(atlas.canvasOf(look.solo), x + 210, y + 15, 120, 120);
  ground(ctx, x + 350, y, FW * 2, 150, 150 - 8);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 350, y, FW * 2, 150);
  ctx.clip();
  frame(look.sprite('idle0'), x + 350, y + 150 - 8 - FH * 2 * MUSICIAN_FRAME.originY, 2);
  ctx.restore();
}

function draw(atlas: ArtAtlas): void {
  const canvas = document.getElementById('sheet') as HTMLCanvasElement;
  const cols = Math.max(...MEMBER_ORDER.map((m) => SKINS[m].length));
  const W = (PANEL_W + PAD / 2) * cols + PAD / 2;
  const H = (PANEL_H + PAD) * MEMBER_ORDER.length + PAD;
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#0b0a0f';
  ctx.fillRect(0, 0, W, H);
  MEMBER_ORDER.forEach((m, row) => {
    const y0 = PAD + row * (PANEL_H + PAD);
    report.blocks[m] = { x: 0, y: y0 - PAD / 2, w: W, h: PANEL_H + PAD };
    SKINS[m].forEach((def, colIdx) => {
      const x0 = PAD / 2 + colIdx * (PANEL_W + PAD / 2);
      ctx.fillStyle = '#100e15';
      ctx.fillRect(x0, y0, PANEL_W, PANEL_H);
      ctx.strokeStyle = BAND[m].colorCss;
      ctx.globalAlpha = 0.35;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, PANEL_W - 1, PANEL_H - 1);
      ctx.globalAlpha = 1;
      panel(ctx, atlas, resolveAppearance(m, def.id), x0, y0);
    });
  });
}

function main(): void {
  const out = document.getElementById('report')!;
  try {
    const atlas = build();
    audit(atlas);
    draw(atlas);
  } catch (err) {
    report.errors.push(`sheet: ${String(err)}`);
  }
  out.textContent = JSON.stringify({ frame: report.frame, clipped: report.clipped, empty: report.empty, errors: report.errors }, null, 2);
  report.ready = true;
}

main();
