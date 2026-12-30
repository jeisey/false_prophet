/**
 * Contracts every playable level has to meet: a map you can finish, art for
 * everything it names, and a song on its own exact grid.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { songSamples, songTiming, SONGS, STEM_IDS, STEM_SAMPLE_RATE } from '../src/config/audioConfig';
import { ENEMIES, MINIBOSSES } from '../src/data/enemies';
import { CELL } from '../src/data/map';
import { DEFAULT_STAGE, isStageId, stageSong, STAGES, STAGE_ORDER } from '../src/data/stages';
import type { ArtAtlas } from '../src/game/art/atlas';
import { registerAllArt } from '../src/game/art/registerAll';
import { Terrain } from '../src/game/world/Terrain';
import { lookArtKeys, stageLook } from '../src/game/world/stageLook';
import { parseStemHeader } from '../scripts/wavInfo.mjs';

const keys: string[] = [];
registerAllArt({ add: (key: string) => void keys.push(key) } as unknown as ArtAtlas);
const art = new Set(keys);

/** Cells reachable on foot from the start. */
function flood(t: Terrain, x: number, y: number): Uint8Array {
  const seen = new Uint8Array(t.cols * t.rows);
  const at = (cx: number, cy: number) => cy * t.cols + cx;
  const queue = [[Math.floor(x / CELL), Math.floor(y / CELL)]];
  seen[at(queue[0][0], queue[0][1])] = 1;
  while (queue.length) {
    const [cx, cy] = queue.pop()!;
    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
      if (nx < 0 || ny < 0 || nx >= t.cols || ny >= t.rows || seen[at(nx, ny)]) continue;
      if (!t.isWalkable(nx * CELL + CELL / 2, ny * CELL + CELL / 2)) continue;
      seen[at(nx, ny)] = 1;
      queue.push([nx, ny]);
    }
  }
  return seen;
}

describe('stage registry', () => {
  it('offers two numbered levels, the island first', () => {
    expect(STAGE_ORDER).toEqual(['island', 'vegas']);
    expect(DEFAULT_STAGE).toBe('island');
    expect(STAGE_ORDER.map((id) => STAGES[id].number)).toEqual([1, 2]);
    expect(isStageId('vegas')).toBe(true);
    expect(isStageId('atlantis')).toBe(false);
  });

  it('shares nothing that should feel new: map, song, enemies, guardians, final boss', () => {
    const { island, vegas } = STAGES;
    expect(vegas.songs.filter((s) => island.songs.includes(s))).toEqual([]);
    expect(vegas.finalBoss.name).not.toBe(island.finalBoss.name);
    const guards = (s: typeof island) => s.map.sites.map((q) => q.miniboss);
    expect(guards(vegas).filter((g) => guards(island).includes(g))).toEqual([]);
    const mobs = (s: typeof island) => new Set(s.map.regions.flatMap((r) => Object.keys(r.mix)));
    expect([...mobs(vegas)].filter((k) => mobs(island).has(k))).toEqual([]);
  });

  it('registers no art key twice', () => {
    expect(art.size).toBe(keys.length);
  });
});

for (const id of STAGE_ORDER) {
  const stage = STAGES[id];
  const { map } = stage;

  describe(`level ${stage.number}: ${stage.name}`, () => {
    it('can be walked from the start to every site, case, slot, the finale and the portal', () => {
      const t = new Terrain(map);
      t.barrierClosed = false;
      t.gateLocked = false;
      const seen = flood(t, map.start.x, map.start.y);
      const near = (x: number, y: number, r: number) => {
        for (let dy = -r; dy <= r; dy += CELL) {
          for (let dx = -r; dx <= r; dx += CELL) if (seen[t.cellIndex(x + dx, y + dy)]) return true;
        }
        return false;
      };
      expect(t.isWalkable(map.start.x, map.start.y)).toBe(true);
      for (const s of map.sites) expect(near(s.x, s.y, 64), `site ${s.id}`).toBe(true);
      for (const [x, y] of map.roadCases) expect(near(x, y, 32), `case ${x},${y}`).toBe(true);
      for (const [x, y] of map.slots) expect(near(x, y, 32), `slot ${x},${y}`).toBe(true);
      expect(near(map.finale.x, map.finale.y + 200, 32), 'finale').toBe(true);
      expect(near(map.finale.portal.x, map.finale.portal.y, 32), 'portal').toBe(true);
    });

    it('keeps the finale shut until the full band arrives', () => {
      const t = new Terrain(map);
      const inside = t.cellIndex(map.finale.x, map.finale.y + 300);
      expect(flood(t, map.start.x, map.start.y)[inside]).toBe(0);
      t.gateLocked = false;
      expect(flood(t, map.start.x, map.start.y)[inside]).toBe(1);
    });

    it('has four guarded sites, at least one open from the start', () => {
      expect(map.sites).toHaveLength(4);
      expect(new Set(map.sites.map((s) => s.miniboss)).size).toBe(4);
      expect(map.sites.some((s) => s.unlockAfter === 0)).toBe(true);
    });

    it('has art for its scenery, its enemies and its guardians', () => {
      for (const key of lookArtKeys(stageLook(id))) expect(art.has(key), key).toBe(true);
      for (const r of map.regions) {
        for (const kind of Object.keys(r.mix)) {
          expect(ENEMIES[kind as keyof typeof ENEMIES], kind).toBeDefined();
          expect(art.has(`e_${kind}_0`), `e_${kind}_0`).toBe(true);
          expect(art.has(`e_${kind}_1`), `e_${kind}_1`).toBe(true);
        }
        for (const d of r.decor) expect(stageLook(id).variants[d.kind], d.kind).toBeGreaterThan(0);
      }
      for (const s of map.sites) {
        expect(MINIBOSSES[s.miniboss]).toBeDefined();
        expect(art.has(`b_${s.miniboss}_0`) || art.has(`b_${s.miniboss}`), s.miniboss).toBe(true);
      }
    });

    for (const song of stage.songs) {
      it(`ships five stems of exactly one loop of ${song.title}`, () => {
        for (const stem of STEM_IDS) {
          const { file } = song.stems[stem];
          const info = parseStemHeader(readFileSync(resolve(__dirname, '..', 'public', file)));
          expect([info.format, info.channels, info.sampleRate, info.bitsPerSample], file).toEqual([file.endsWith('.flac') ? 'flac' : 1, 2, STEM_SAMPLE_RATE, 16]);
          expect(info.frames, file).toBe(songSamples(song));
        }
      });
    }

    it('offers only tracks with the same beat, so a track choice never changes the difficulty', () => {
      const grids = new Set(stage.songs.map((s) => `${s.bpm}/${s.beatsPerBar}`));
      expect(grids.size).toBe(1);
      expect(stage.songs.length).toBeGreaterThan(1);
    });
  });
}

describe('track choice', () => {
  it('defaults to the first listed song and rejects songs the stage does not offer', () => {
    expect(stageSong('island').id).toBe('nullHymn');
    expect(stageSong('vegas').id).toBe('buryMeInNeon');
    expect(stageSong('island', 'breakdown')).toBe(SONGS.breakdown);
    expect(stageSong('vegas', 'deadMansHand')).toBe(SONGS.deadMansHand);
    for (const junk of ['deadMansHand', 'toString', '', null, 7, {}]) expect(stageSong('island', junk).id).toBe('nullHymn');
  });

  it('puts every song on exactly one stage', () => {
    const offered = STAGE_ORDER.flatMap((id) => STAGES[id].songs.map((s) => s.id));
    expect([...offered].sort()).toEqual(Object.keys(SONGS).sort());
  });

  it('gives the studio songs a whole number of samples per bar', () => {
    for (const song of [SONGS.nullHymn, SONGS.buryMeInNeon]) {
      expect(songTiming(song).loop).toBeCloseTo(60, 9);
      expect(songSamples(song)).toBe(2_880_000);
      expect(Number.isInteger(songSamples(song) / song.barsPerLoop)).toBe(true);
    }
  });

  it('ships MIDI for the studio songs: one file per part plus the full arrangement', () => {
    for (const slug of ['null-hymn', 'bury-me-in-neon'])
      for (const part of ['', '_lead', '_rhythm', '_bass', '_drums', '_vocals']) {
        const buf = readFileSync(resolve(__dirname, '..', `audio-src/${slug}/${slug}${part}.mid`));
        expect(buf.toString('ascii', 0, 4), slug + part).toBe('MThd');
        expect(buf.length).toBeGreaterThan(300);
      }
  });
});

describe("level 2's original song", () => {
  it('is 24 bars at 144 BPM = exactly 40 s', () => {
    const { beat, bar, loop } = songTiming(SONGS.deadMansHand);
    expect(beat).toBeCloseTo(0.416667, 5);
    expect(bar).toBeCloseTo(1.666667, 5);
    expect(loop).toBeCloseTo(40, 9);
    expect(songSamples(SONGS.deadMansHand)).toBe(1_920_000);
  });

  it('ships its MIDI: one file per part plus the full arrangement', () => {
    for (const part of ['', '_lead', '_rhythm', '_bass', '_drums', '_vocals']) {
      const buf = readFileSync(resolve(__dirname, '..', `audio-src/dead-mans-hand/dead-mans-hand${part}.mid`));
      expect(buf.toString('latin1', 0, 4)).toBe('MThd');
    }
  });
});
