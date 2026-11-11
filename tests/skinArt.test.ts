/**
 * Art-key contract for character skins.
 *
 * Node has no canvas, so the paint callbacks are never executed here: the
 * stub atlas only records what `registerCharacterArt` queues. Pixels are
 * verified in a real browser by `node scripts/capture-skins.mjs`.
 */
import { describe, expect, it } from 'vitest';
import { MEMBER_ORDER } from '../src/data/band';
import { LOOK_FRAMES, SKINS, allAppearances, artStem } from '../src/data/skins';
import type { ArtAtlas } from '../src/game/art/atlas';
import { MUSICIAN_FRAME, MUSICIAN_FRAMES, registerCharacterArt } from '../src/game/art/characters';
import { THEMED } from '../src/game/art/skins';

interface Queued {
  w: number;
  h: number;
  draw: unknown;
}

function collect(): { cells: Map<string, Queued>; order: string[] } {
  const cells = new Map<string, Queued>();
  const order: string[] = [];
  const stub = {
    add(key: string, w: number, h: number, draw: unknown) {
      order.push(key);
      cells.set(key, { w, h, draw });
    },
  };
  registerCharacterArt(stub as unknown as ArtAtlas);
  return { cells, order };
}

describe('character skin art contract', () => {
  const { cells, order } = collect();

  it('queues no duplicate keys (atlas.add would throw)', () => {
    expect(new Set(order).size).toBe(order.length);
  });

  it('has ten appearances: Original + one themed skin per member', () => {
    expect(allAppearances()).toHaveLength(10);
    for (const m of MEMBER_ORDER) {
      expect(SKINS[m].map((s) => s.id)[0]).toBe('original');
      expect(SKINS[m]).toHaveLength(2);
      expect(THEMED[m].member).toBe(m);
      expect(THEMED[m].skin).toBe(SKINS[m][1].id);
    }
  });

  it('registers every frame, captive pose, portrait and SOLO emblem for every appearance', () => {
    for (const look of allAppearances()) {
      for (const f of LOOK_FRAMES) expect(cells.has(look.sprite(f)), look.sprite(f)).toBe(true);
      expect(cells.has(look.captive), look.captive).toBe(true);
      expect(cells.has(look.portrait), look.portrait).toBe(true);
      expect(cells.has(look.solo), look.solo).toBe(true);
    }
    expect(cells.has('portrait_missing')).toBe(true);
    // nothing else: 10 x (7 frames + captive + portrait + solo) + portrait_missing
    expect(order).toHaveLength(10 * (LOOK_FRAMES.length + 3) + 1);
  });

  it('uses one frame size for every musician and captive cell', () => {
    for (const look of allAppearances()) {
      for (const key of [...LOOK_FRAMES.map((f) => look.sprite(f)), look.captive]) {
        const c = cells.get(key)!;
        expect([key, c.w, c.h]).toEqual([key, MUSICIAN_FRAME.w, MUSICIAN_FRAME.h]);
        expect(typeof c.draw).toBe('function');
      }
    }
  });

  it('keeps portraits 128x150 and SOLO emblems 120x120', () => {
    for (const look of allAppearances()) {
      expect([cells.get(look.portrait)!.w, cells.get(look.portrait)!.h]).toEqual([128, 150]);
      expect([cells.get(look.solo)!.w, cells.get(look.solo)!.h]).toEqual([120, 120]);
    }
    expect([cells.get('portrait_missing')!.w, cells.get('portrait_missing')!.h]).toEqual([128, 150]);
  });

  it('leaves the Original keys exactly as they were', () => {
    for (const m of MEMBER_ORDER) {
      expect(artStem(m, 'original')).toBe(m);
      for (const f of ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'atk']) expect(cells.has(`m_${m}_${f}`)).toBe(true);
      expect(cells.has(`m_${m}_captive`)).toBe(true);
      expect(cells.has(`portrait_${m}`)).toBe(true);
      expect(cells.has(`solo_${m}`)).toBe(true);
    }
  });

  it('names themed keys with the skin id inserted after the member id', () => {
    const themed: Record<string, string> = { lead: 'ultragoth', rhythm: 'hairmetal', bass: 'gravedigger', drums: 'junkyard', vocals: 'blackmass' };
    for (const m of MEMBER_ORDER) {
      const stem = `${m}_${themed[m]}`;
      for (const f of LOOK_FRAMES) expect(cells.has(`m_${stem}_${f}`), `m_${stem}_${f}`).toBe(true);
      expect(cells.has(`m_${stem}_captive`)).toBe(true);
      expect(cells.has(`portrait_${stem}`)).toBe(true);
      expect(cells.has(`solo_${stem}`)).toBe(true);
    }
  });

  it('exports a shared origin that sits on the ground line inside the frame', () => {
    expect(MUSICIAN_FRAMES).toEqual(LOOK_FRAMES);
    const { w, h, originX, originY } = MUSICIAN_FRAME;
    expect(originX).toBe(0.5);
    expect(originY).toBeGreaterThan(0.9);
    expect(originY).toBeLessThan(1);
    // integral pixel offsets keep the Original art pixel-identical inside the larger cell
    expect(Number.isInteger(w * originX)).toBe(true);
    expect(Number.isInteger(Math.round(h * originY * 1e6) / 1e6)).toBe(true);
  });
});
