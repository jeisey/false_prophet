/**
 * Themed skin painters: every non-Original skin in src/data/skins.ts has
 * exactly one painter here (tests/skinArt.test.ts holds the two in step).
 */
import type { MemberId } from '../../../data/band';
import type { SkinId } from '../../../data/skins';
import { halftone, line, radialGlow, withAlpha, type Ctx } from '../paint';
import { blackmass } from './blackmass';
import { gravedigger } from './gravedigger';
import { hairmetal } from './hairmetal';
import { junkyard } from './junkyard';
import { fxOf, type ThemedLook } from './kit';
import { ultragoth } from './ultragoth';
import { winterAsh, winterGrave, winterNyx, winterRiot, winterVex } from './winterstorm';

export type { ThemedLook } from './kit';

export const THEMED: Record<MemberId, readonly ThemedLook[]> = {
  lead: [ultragoth, winterVex],
  rhythm: [hairmetal, winterAsh],
  bass: [gravedigger, winterGrave],
  drums: [junkyard, winterRiot],
  vocals: [blackmass, winterNyx],
};

/** The painter for a member's themed skin; undefined = paint the Original. */
export function themedLook(member: MemberId, skin: SkinId): ThemedLook | undefined {
  return THEMED[member].find((t) => t.skin === skin);
}

/**
 * Themed portrait: same backdrop treatment as the Original portraits, tinted
 * with the skin's effect accent, and reframed per skin (slightly smaller /
 * lower head) so hats, halos and big hair clear the top edge.
 */
export function paintThemedPortrait(ctx: Ctx, look: ThemedLook, w: number, h: number, withBg: boolean): void {
  const fx = fxOf(look.member, look.skin);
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
    look.backdrop?.(ctx, w, h);
  }
  const s = w / look.frame.div;
  const headY = h * look.frame.y;
  ctx.save();
  ctx.translate(w * 0.5, headY);
  ctx.scale(s, s);
  look.portrait(ctx, (h - headY) / s + 4);
  ctx.restore();
  if (withBg) look.overlay?.(ctx, w, h);
}
