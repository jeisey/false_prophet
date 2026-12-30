import { test, expect, type Page } from '@playwright/test';
import { boot, fp } from './helpers';

const audio = (page: Page) => fp<any>(page, 'audio');
const track = (page: Page, song: string) => page.locator(`.track-btn[data-song=${song}]`);

async function run(page: Page, member: string, stage: string): Promise<void> {
  await fp(page, 'startRun', member, true, stage);
  await expect.poll(async () => (await fp<any>(page, 'state')).stage, { timeout: 30_000 }).toBe(stage);
  await expect.poll(async () => (await fp<any>(page, 'state')).started, { timeout: 60_000 }).toBe(true);
}

test('each level offers its studio track and its original, and the choice is what plays', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('[data-act=settings]').click();
  await expect(page.locator('.tracks')).toHaveCount(2);
  await expect(page.locator('.track-btn')).toHaveCount(4);
  for (const id of ['nullHymn', 'buryMeInNeon']) await expect(track(page, id)).toHaveAttribute('aria-checked', 'true');
  for (const b of await page.locator('.track-btn').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  // choosing a track points the stem check at it, and leaves the other level alone
  await track(page, 'breakdown').click();
  await expect(track(page, 'breakdown')).toHaveAttribute('aria-checked', 'true');
  await expect(track(page, 'nullHymn')).toHaveAttribute('aria-checked', 'false');
  await expect(track(page, 'buryMeInNeon')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.stem-song')).toHaveText('BREAKDOWN');
  expect((await audio(page)).song).toBe('breakdown');

  await page.reload();
  await expect(page.locator('.plate.big')).toBeVisible({ timeout: 30_000 });
  await run(page, 'lead', 'island');
  expect(await audio(page)).toMatchObject({ song: 'breakdown', status: 'running', audible: ['lead'] });
  await page.reload();
  await expect(page.locator('.plate.big')).toBeVisible({ timeout: 30_000 });
  await run(page, 'vocals', 'vegas');
  expect(await audio(page)).toMatchObject({ song: 'buryMeInNeon', status: 'running', audible: ['vocals'] });
  expect(errors).toEqual([]);
});

test('switching tracks during a stem check stops the old song and auditions the new one', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('[data-act=settings]').click();
  await page.locator('[data-stem=drums]').click();
  await expect.poll(async () => (await audio(page)).audible, { timeout: 60_000 }).toEqual(['drums']);
  await track(page, 'deadMansHand').click();
  await expect(page.locator('[data-stem=drums]')).toHaveAttribute('aria-pressed', 'false');
  expect(await audio(page)).toMatchObject({ song: 'deadMansHand', running: false });
  await page.locator('[data-stem=bass]').click();
  await expect.poll(async () => (await audio(page)).audible, { timeout: 60_000 }).toEqual(['bass']);
  expect(errors).toEqual([]);
});

/** The browser's own decoder has the last word on whether the FLAC loops are sample-exact and joined up. */
test('studio stems decode to exactly one loop, join end to start, and leave headroom as a full band', async ({ page }) => {
  await boot(page);
  const songs = await page.evaluate(async () => {
    const cfg = await import('/src/config/audioConfig.ts' as string);
    const out: any[] = [];
    for (const id of ['nullHymn', 'buryMeInNeon']) {
      const song = cfg.SONGS[id];
      const ctx = new OfflineAudioContext(2, 48_000, 48_000);
      const sum = [new Float32Array(cfg.songSamples(song)), new Float32Array(cfg.songSamples(song))];
      const stems: any[] = [];
      for (const stem of cfg.STEM_IDS) {
        const buf = await ctx.decodeAudioData(await (await fetch('/' + song.stems[stem].file)).arrayBuffer());
        let join = 0;
        for (let c = 0; c < 2; c++) {
          const x = buf.getChannelData(c);
          const len = x.length;
          // fourth difference: near zero for music, large where a waveform is broken
          const d = new Float32Array(len);
          for (let n = 0; n < len; n++) {
            d[n] = Math.abs(x[n] - 4 * x[(n + len - 1) % len] + 6 * x[(n + len - 2) % len] - 4 * x[(n + len - 3) % len] + x[(n + len - 4) % len]);
            sum[c][n] += x[n] * song.stems[stem].gain;
          }
          const atJoin = Math.max(...d.subarray(0, 5), d[len - 1]);
          join = Math.max(join, atJoin / Float32Array.from(d).sort()[Math.floor(len * 0.999)]);
        }
        stems.push({ stem, frames: buf.length, channels: buf.numberOfChannels, join });
      }
      let peak = 0;
      for (const ch of sum) for (const v of ch) peak = Math.max(peak, Math.abs(v));
      out.push({ id, want: cfg.songSamples(song), stems, peak });
    }
    return out;
  });
  for (const s of songs) {
    for (const x of s.stems) {
      expect([x.frames, x.channels], `${s.id} ${x.stem}`).toEqual([s.want, 2]);
      // against the sharpest 0.1% of the stem itself; a cut waveform reads 4 or more
      expect(x.join, `${s.id} ${x.stem} loop join`).toBeLessThan(2);
    }
    expect(s.peak, `${s.id} full band peak`).toBeLessThan(0.75); // -2.5 dBFS
  }
});
