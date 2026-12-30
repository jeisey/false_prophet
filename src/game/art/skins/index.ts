/**
 * Themed skin painters, one per band member (each member has exactly one
 * themed skin next to the Original — see src/data/skins.ts).
 */
import type { MemberId } from '../../../data/band';
import { halftone, line, radialGlow, withAlpha, type Ctx } from '../paint';
import { blackmass } from './blackmass';
import { gravedigger } from './gravedigger';
import { hairmetal } from './hairmetal';
import { junkyard } from './junkyard';
import { fxOf, type ThemedLook } from './kit';
import { ultragoth } from './ultragoth';

export type { ThemedLook } from './kit';

export const THEMED: Record<MemberId, ThemedLook> = {
  lead: ultragoth,
  rhythm: hairmetal,
  bass: gravedigger,
  drums: junkyard,
  vocals: blackmass,
};

/**
 * Themed portrait: same backdrop treatment as the Original portraits, tinted
 * with the skin's effect accent, and reframed per skin (slightly smaller /
 * lower head) so hats, halos and big hair clear the top edge.
 */
export function paintThemedPortrait(ctx: Ctx, look: ThemedLook, w: number, h: number, withBg: boolean): void {
  const fx = fxOf(look.member);
  if (withBg) {
    ctx.fillStyle = '#0a080d';
    ctx.fillRect(0, 0, w, h);
    radialGlow(ctx, w * 0.55, h * 0.42, w * 0.75, fx.p, 0.55);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    halftone(ctx, 0, 0, w, h, withAlpha(fx.p, 0.35), 5, (px, py) => 1 - Math.hypot(px - w * 0.6, py - h * 0.35) / (w * 0.8));
    ctx.globalAlpha = 0.07;
    for (let i = -h; i < w; i += 6) line(ctx, i, h, i + h, 0, '#ffffff', 1);
    ctx.restore();
  }
  const s = w / look.frame.div;
  const headY = h * look.frame.y;
  ctx.save();
  ctx.translate(w * 0.5, headY);
  ctx.scale(s, s);
  look.portrait(ctx, (h - headY) / s + 4);
  ctx.restore();
}
