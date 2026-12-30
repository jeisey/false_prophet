import { test, expect, type Page } from '@playwright/test';
import { boot, fp } from './helpers';

const MEMBERS = ['lead', 'rhythm', 'bass', 'drums', 'vocals'];
const state = (page: Page) => fp<any>(page, 'state');

async function run(page: Page, member: string, stage: string): Promise<void> {
  await fp(page, 'startRun', member, true, stage);
  await expect.poll(async () => (await state(page)).stage, { timeout: 30_000 }).toBe(stage);
  await expect.poll(async () => (await state(page)).started, { timeout: 30_000 }).toBe(true);
}

test('level 2 is picked on the lineup screen, plays its own intro and song, and is remembered', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('.plate.big').click();
  await expect(page.locator('.venue')).toHaveCount(2);
  await expect(page.locator('.venue[data-stage=island]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('.venue[data-stage=vegas]').click();
  await expect(page.locator('.venue[data-stage=vegas]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.venue[data-stage=island]')).toHaveAttribute('aria-checked', 'false');
  for (const v of await page.locator('.venue').all()) expect((await v.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.locator('.card[data-id=drums]').click();
  await page.locator('[data-act=start]').click();
  await page.locator('[data-act=skip]').click();
  await expect.poll(async () => (await state(page)).started, { timeout: 30_000 }).toBe(true);
  const st = await state(page);
  expect(st.stage).toBe('vegas');
  expect(st.band).toEqual(['drums']);
  expect(st.timeRemaining).toBeGreaterThan(1075);
  // every signal is live at once: any order
  expect(st.sites).toHaveLength(4);
  const au = await fp<any>(page, 'audio');
  expect(au.status).toBe('running');
  expect(au.audible).toEqual(['drums']);

  await page.reload();
  await page.locator('.plate.big').click();
  await expect(page.locator('.venue[data-stage=vegas]')).toHaveAttribute('aria-checked', 'true');
  expect(errors).toEqual([]);
});

test('level 2: rescue the band, beat the Pit Boss, make the gig', async ({ page }) => {
  const errors = await boot(page);
  await run(page, 'bass', 'vegas');
  await fp(page, 'god', true);
  for (let i = 0; i < 4; i++) {
    await fp(page, 'rescue');
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(2500);
  expect((await fp<any>(page, 'audio')).audible.sort()).toEqual([...MEMBERS].sort());
  const pit = await fp<any>(page, 'spirePos');
  await fp(page, 'teleport', pit.x, pit.y + 220);
  await expect.poll(async () => (await state(page)).spire, { timeout: 20_000 }).toBe('fight');
  await page.waitForTimeout(2500);
  expect((await fp<any>(page, 'bosses')).map((b: any) => b.label)).toContain('THE PIT BOSS');

  // phase 2 takes two bandmates (and their stems) as collateral, and gives them back
  await fp(page, 'damageBoss', 0.4);
  await expect.poll(async () => (await fp<any>(page, 'audio')).suppressed.length, { timeout: 15_000 }).toBe(2);
  await expect
    .poll(async () => {
      await fp(page, 'killAnchors');
      return (await fp<any>(page, 'audio')).suppressed.length;
    }, { timeout: 15_000 })
    .toBe(0);

  await expect
    .poll(async () => {
      await fp(page, 'killAnchors');
      await fp(page, 'damageBoss', 0.3);
      return (await state(page)).spire;
    }, { timeout: 40_000, intervals: [700] })
    .toBe('escape');
  const portal = await fp<any>(page, 'portalPos');
  // the boss's XP may open a level-up first; take a card and walk on
  await expect
    .poll(async () => {
      if (await page.locator('.pedal').count()) await page.keyboard.press('1');
      await fp(page, 'teleport', portal.x, portal.y + 20);
      return page.locator('.results > .big').count();
    }, { timeout: 25_000, intervals: [500] })
    .toBe(1);
  await expect(page.locator('.results > .big')).toContainText('SHOWTIME');
  await expect(page.locator('.results')).toContainText('DEAD NEON');

  // PLAY AGAIN stays on this level
  await page.locator('[data-act=again]').click();
  await expect.poll(async () => { const s = await state(page); return s.started && s.phase === 'playing'; }, { timeout: 30_000 }).toBe(true);
  expect((await state(page)).stage).toBe('vegas');
  expect(errors).toEqual([]);
});

test('level 2 rules run outside, and stop at the arena edge', async ({ page }) => {
  await boot(page);
  await run(page, 'lead', 'vegas');
  await fp(page, 'god', true);
  const slot = await page.evaluate(() => (window as any).__FP__._g().stage.map.slots[0]);
  await fp(page, 'teleport', slot[0], slot[1] + 20);
  const spins = () => page.evaluate(() => (window as any).__FP__._g().rules.stats.spins);
  await expect.poll(spins, { timeout: 10_000 }).toBe(1);
  // one spin only
  await page.waitForTimeout(3000);
  expect(await spins()).toBe(1);

  const outside = () => page.evaluate(() => (window as any).__FP__._g().rules.outside);
  expect(await outside()).toBe(true);
  const pit = await fp<any>(page, 'spirePos');
  await fp(page, 'teleport', pit.x, pit.y + 220);
  expect(await outside()).toBe(false);
});

test('switching levels between runs swaps the map, the song and the story, both ways', async ({ page }) => {
  const errors = await boot(page);
  await run(page, 'rhythm', 'vegas');
  await fp(page, 'setTime', 1);
  await expect(page.locator('.results > .big')).toContainText('THE HOUSE', { timeout: 30_000 });
  await run(page, 'rhythm', 'island');
  const au = await fp<any>(page, 'audio');
  expect(au.audible).toEqual(['rhythm']);
  await fp(page, 'setTime', 1);
  await expect(page.locator('.results > .big')).toContainText('HARVEST', { timeout: 30_000 });
  await run(page, 'rhythm', 'vegas');
  expect(errors).toEqual([]);
});
