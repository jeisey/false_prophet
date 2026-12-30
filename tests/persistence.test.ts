import { describe, expect, it } from 'vitest';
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

describe('settings + progress persistence', () => {
  it('survives a "refresh" (new Store over the same storage)', () => {
    const storage = new MemoryStorage();
    const a = new Store(storage);
    a.updateSettings({ musicVolume: 0.3, sfxVolume: 0.1, reducedShake: true, reducedFlash: true, haptics: false, muted: true });
    a.recordRunStart('bass');
    expect(a.recordVictory('bass', 95)).toBe(true);
    expect(a.recordVictory('bass', 40)).toBe(false);
    a.markIntroWatched();

    const b = new Store(storage);
    expect(b.settings.musicVolume).toBeCloseTo(0.3);
    expect(b.settings.sfxVolume).toBeCloseTo(0.1);
    expect(b.settings.reducedShake).toBe(true);
    expect(b.settings.reducedFlash).toBe(true);
    expect(b.settings.haptics).toBe(false);
    expect(b.settings.muted).toBe(true);
    expect(b.progress.bestTimeRemaining).toBe(95);
    expect(b.progress.victoriesByMember.bass).toBe(2);
    expect(b.progress.victoriesByMember.lead).toBe(0);
    expect(b.progress.introWatched).toBe(true);
    expect(b.progress.runsStarted).toBe(1);
    expect(b.progress.lastStarter).toBe('bass');
  });

  it('remembers a track per level and only accepts tracks that level offers', () => {
    const storage = new MemoryStorage();
    const a = new Store(storage);
    expect(a.settings.tracks).toEqual({ island: 'nullHymn', vegas: 'buryMeInNeon' });
    expect(a.setTrack('island', 'breakdown')).toBe(true);
    expect(a.setTrack('vegas', 'breakdown')).toBe(false);
    a.updateSettings({ musicVolume: 0.5 }); // another setting must not reset the choice
    expect(new Store(storage).settings.tracks).toEqual({ island: 'breakdown', vegas: 'buryMeInNeon' });
  });

  it('gives saves from before track choice, or with unknown tracks, the default tracks', () => {
    for (const tracks of [undefined, null, 'breakdown', [], { island: 'deadMansHand', vegas: 'gone', moon: 'x' }]) {
      const storage = new MemoryStorage();
      storage.setItem('fp-breakdown.settings.v1', JSON.stringify({ musicVolume: 0.4, tracks }));
      const s = new Store(storage).settings;
      expect(s.tracks).toEqual({ island: 'nullHymn', vegas: 'buryMeInNeon' });
      expect(s.musicVolume).toBeCloseTo(0.4);
    }
  });

  it('keeps best time, wins and intro per level, and remembers the last venue', () => {
    const storage = new MemoryStorage();
    const a = new Store(storage);
    a.recordRunStart('lead', 'island');
    expect(a.recordVictory('lead', 300, 'island')).toBe(true);
    a.markIntroWatched('island');
    expect(a.stageProgress('vegas')).toEqual({ best: null, wins: 0, introWatched: false });
    a.recordRunStart('drums', 'vegas');
    // slower than the island best, but still a first best for this level
    expect(a.recordVictory('drums', 60, 'vegas')).toBe(true);
    a.markIntroWatched('vegas');

    const b = new Store(storage);
    expect(b.progress.lastStage).toBe('vegas');
    expect(b.stageProgress('island')).toEqual({ best: 300, wins: 1, introWatched: true });
    expect(b.stageProgress('vegas')).toEqual({ best: 60, wins: 1, introWatched: true });
  });

  it('reads a save from before level 2 existed', () => {
    const storage = new MemoryStorage();
    const old = new Store(storage);
    old.recordVictory('bass', 120);
    const key = [...storage.map.keys()].find((k) => k.includes('progress'))!;
    const raw = JSON.parse(storage.map.get(key)!);
    delete raw.stages;
    delete raw.lastStage;
    storage.map.set(key, JSON.stringify(raw));
    const s = new Store(storage);
    expect(s.progress.lastStage).toBe('island');
    expect(s.stageProgress('island').best).toBe(120);
    expect(s.stageProgress('vegas').best).toBeNull();
  });

  it('tolerates corrupt or missing storage', () => {
    const storage = new MemoryStorage();
    storage.setItem('fp-breakdown.settings.v1', '{not json');
    const s = new Store(storage);
    expect(s.settings.musicVolume).toBeGreaterThan(0);
    const none = new Store(null);
    none.updateSettings({ musicVolume: 0.5 });
    expect(none.settings.musicVolume).toBe(0.5);
  });

  it('clamps out-of-range volumes', () => {
    const s = new Store(new MemoryStorage());
    s.updateSettings({ musicVolume: 4, sfxVolume: -2 });
    expect(s.settings.musicVolume).toBe(1);
    expect(s.settings.sfxVolume).toBe(0);
  });
});
