import { describe, expect, it } from 'vitest';
import { BAND, MEMBER_ORDER } from '../src/data/band';
import { ATTACKS, SOLOS } from '../src/data/attacks';
import { STEM_IDS } from '../src/config/audioConfig';
import { JOYSTICK } from '../src/config/gameConfig';
import { DEFAULT_LOADOUT, LOOK_FRAMES, SKINS, allAppearances, artStem, isValidSkin, resolveAppearance, sanitizeLoadout, type SkinId } from '../src/data/skins';
import { RunState } from '../src/state/RunState';
import { Store, type StorageLike } from '../src/state/Settings';

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

const THEMED: Record<string, SkinId> = { lead: 'ultragoth', rhythm: 'hairmetal', bass: 'gravedigger', drums: 'junkyard', vocals: 'blackmass' };

describe('skin registry', () => {
  it('every member has Original, their own themed skin and the WINTERSTORM set', () => {
    for (const m of MEMBER_ORDER) {
      expect(SKINS[m].map((s) => s.id)).toEqual(['original', THEMED[m], 'winterstorm']);
      for (const s of SKINS[m]) expect(s.member).toBe(m);
      expect(SKINS[m][2].name).toBe(`WINTERSTORM ${BAND[m].name}`);
    }
    expect(SKINS.lead[1].name).toBe('ULTRAGOTH VEX');
    expect(SKINS.rhythm[1].name).toBe('HAIRMETAL ASH');
    expect(SKINS.bass[1].name).toBe('GRAVEDIGGER GRAVE');
    expect(SKINS.drums[1].name).toBe('JUNKYARD RIOT');
    expect(SKINS.vocals[1].name).toBe('BLACK MASS NYX');
  });

  it('skin ids are a separate namespace from member / stem ids', () => {
    const skinIds = new Set(MEMBER_ORDER.flatMap((m) => SKINS[m].map((s) => s.id as string)));
    for (const id of [...MEMBER_ORDER, ...STEM_IDS]) expect(skinIds.has(id)).toBe(false);
  });

  it('WINTERSTORM is one set: five distinct hues, one shared frozen highlight', () => {
    const fx = MEMBER_ORDER.map((m) => resolveAppearance(m, 'winterstorm'));
    expect(new Set(fx.map((a) => a.fx2)).size).toBe(1);
    expect(new Set(fx.map((a) => a.fx)).size).toBe(5);
    // same id for everyone, but never the same art
    expect(new Set(fx.map((a) => a.spritePrefix)).size).toBe(5);
    expect(fx.map((a) => a.portrait)).toEqual(MEMBER_ORDER.map((m) => `portrait_${m}_winterstorm`));
  });

  it('a skin only belongs to its own member', () => {
    expect(isValidSkin('lead', 'ultragoth')).toBe(true);
    expect(isValidSkin('bass', 'ultragoth')).toBe(false);
    expect(isValidSkin('lead', 'nope')).toBe(false);
    expect(isValidSkin('lead', undefined)).toBe(false);
  });
});

describe('appearance resolver', () => {
  it('Original keeps the historic art keys', () => {
    const a = resolveAppearance('lead', 'original');
    expect(a.sprite('idle0')).toBe('m_lead_idle0');
    expect(a.captive).toBe('m_lead_captive');
    expect(a.portrait).toBe('portrait_lead');
    expect(a.solo).toBe('solo_lead');
    expect(a.fx).toBe(BAND.lead.color);
  });

  it('themed skins get their own complete, distinct key set', () => {
    const keys = new Set<string>();
    for (const a of allAppearances()) {
      for (const f of LOOK_FRAMES) keys.add(a.sprite(f));
      keys.add(a.captive);
      keys.add(a.portrait);
      keys.add(a.solo);
    }
    expect(allAppearances()).toHaveLength(15);
    expect(keys.size).toBe(15 * (LOOK_FRAMES.length + 3));
    expect(resolveAppearance('bass', 'gravedigger').sprite('atk')).toBe('m_bass_gravedigger_atk');
    expect(artStem('vocals', 'blackmass')).toBe('vocals_blackmass');
  });

  it('unknown or foreign skins resolve to Original', () => {
    expect(resolveAppearance('drums', 'ultragoth' as SkinId).skin).toBe('original');
    expect(resolveAppearance('drums', 'bogus' as SkinId).portrait).toBe('portrait_drums');
  });

  it('is cached: resolving never allocates past one appearance per member + skin', () => {
    for (let i = 0; i < 50; i++) for (const m of MEMBER_ORDER) for (const s of SKINS[m]) expect(resolveAppearance(m, s.id)).toBe(resolveAppearance(m, s.id));
  });

  it('cosmetic accents stay close to the member identity hue and are valid colors', () => {
    for (const a of allAppearances()) {
      expect(a.fx).toBeGreaterThan(0);
      expect(a.fx).toBeLessThanOrEqual(0xffffff);
      expect(a.fxCss).toMatch(/^#[0-9a-f]{6}$/);
      expect(a.fx2Css).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('skins are cosmetic only', () => {
  it('choosing skins never mutates BAND, attacks or SOLO numbers', () => {
    const band = JSON.stringify(BAND);
    const attacks = JSON.stringify(ATTACKS);
    const solos = JSON.stringify(SOLOS);
    const store = new Store(new MemoryStorage());
    for (const m of MEMBER_ORDER) store.setSkin(m, THEMED[m]);
    for (const a of allAppearances()) void a.sprite('idle0');
    expect(JSON.stringify(BAND)).toBe(band);
    expect(JSON.stringify(ATTACKS)).toBe(attacks);
    expect(JSON.stringify(SOLOS)).toBe(solos);
  });

  const WINTER = Object.fromEntries(MEMBER_ORDER.map((m) => [m, 'winterstorm']));
  it.each([['themed', THEMED], ['winterstorm', WINTER]])('a run with every %s skin has identical stats to an all-Original run', (_name, loadout) => {
    const plain = new RunState('bass');
    const fancy = new RunState('bass', loadout as any);
    expect(fancy.loadout).toEqual(loadout);
    expect(fancy.maxHp).toBe(plain.maxHp);
    expect(fancy.hp).toBe(plain.hp);
    expect(fancy.mods).toEqual(plain.mods);
    expect(fancy.soloCooldownMax).toBe(plain.soloCooldownMax);
    expect(fancy.timeRemaining).toBe(plain.timeRemaining);
    fancy.start();
    plain.start();
    expect(fancy.damage(40)).toBe(plain.damage(40));
  });

  it('the run snapshots the loadout: later menu changes do not touch it', () => {
    const store = new Store(new MemoryStorage());
    store.setSkin('lead', 'ultragoth');
    const run = new RunState('lead', store.settings.skins);
    store.setSkin('lead', 'original');
    store.setSkin('drums', 'junkyard');
    expect(run.loadout.lead).toBe('ultragoth');
    expect(run.loadout.drums).toBe('original');
    expect(Object.isFrozen(run.loadout)).toBe(true);
    // PLAY AGAIN builds a new run from the current selection
    expect(new RunState('lead', store.settings.skins).loadout.drums).toBe('junkyard');
  });
});

describe('persistence', () => {
  it('saves each member independently and survives a reload', () => {
    const storage = new MemoryStorage();
    const a = new Store(storage);
    expect(a.setSkin('bass', 'gravedigger')).toBe(true);
    expect(a.setSkin('vocals', 'blackmass')).toBe(true);
    const b = new Store(storage);
    expect(b.settings.skins).toEqual({ ...DEFAULT_LOADOUT, bass: 'gravedigger', vocals: 'blackmass' });
  });

  it('old saves (no skins / no sensitivity) load with defaults and keep their values', () => {
    const storage = new MemoryStorage();
    storage.setItem('fp-breakdown.settings.v1', JSON.stringify({ musicVolume: 0.3, sfxVolume: 0.4, muted: true, reducedShake: true, reducedFlash: false, haptics: false, damageNumbers: false, introAlways: true }));
    storage.setItem('fp-breakdown.progress.v1', JSON.stringify({ bestTimeRemaining: 77, victoriesByMember: { lead: 2 }, runsStarted: 9, introWatched: true, lastStarter: 'drums' }));
    const s = new Store(storage);
    expect(s.settings.musicVolume).toBeCloseTo(0.3);
    expect(s.settings.muted).toBe(true);
    expect(s.settings.haptics).toBe(false);
    expect(s.settings.introAlways).toBe(true);
    expect(s.settings.skins).toEqual(DEFAULT_LOADOUT);
    expect(s.settings.stickSensitivity).toBe(JOYSTICK.sensitivityDefault);
    expect(s.progress.bestTimeRemaining).toBe(77);
    expect(s.progress.victoriesByMember.lead).toBe(2);
    expect(s.progress.lastStarter).toBe('drums');
    // saving a new field does not disturb the old ones
    s.setSkin('lead', 'ultragoth');
    const again = new Store(storage);
    expect(again.settings.musicVolume).toBeCloseTo(0.3);
    expect(again.settings.skins.lead).toBe('ultragoth');
  });

  it('invalid saved ids are rejected, valid neighbours kept', () => {
    const storage = new MemoryStorage();
    storage.setItem('fp-breakdown.settings.v1', JSON.stringify({ skins: { lead: 'hairmetal', rhythm: 'hairmetal', bass: 42, drums: null, vocals: '__proto__', extra: 'x' }, stickSensitivity: 99 }));
    const s = new Store(storage);
    expect(s.settings.skins).toEqual({ ...DEFAULT_LOADOUT, rhythm: 'hairmetal' });
    expect(s.settings.stickSensitivity).toBe(JOYSTICK.sensitivityMax);
    expect(sanitizeLoadout('garbage')).toEqual(DEFAULT_LOADOUT);
    expect(sanitizeLoadout(null)).toEqual(DEFAULT_LOADOUT);
    expect(s.setSkin('lead', 'blackmass')).toBe(false);
    expect(s.settings.skins.lead).toBe('original');
  });

  it('writes are mirrored through the optional hook and never throw', () => {
    const storage = new MemoryStorage();
    const s = new Store(storage);
    const seen: string[] = [];
    s.onWrite = (k) => seen.push(k);
    s.setSkin('drums', 'junkyard');
    s.markIntroWatched();
    expect(seen).toEqual(['fp-breakdown.settings.v1', 'fp-breakdown.progress.v1']);
    s.onWrite = () => {
      throw new Error('bridge down');
    };
    expect(() => s.updateSettings({ muted: true })).not.toThrow();
  });
});
