/**
 * Mobile + character milestone: skins, movement feel, host events (Back /
 * lifecycle) and presentation at several screen sizes — in a real browser
 * with real touch input.
 */
import { test, expect, type Page } from '@playwright/test';
import { boot, centerOf, fp, openSignature, quickRun, Touches } from './helpers';

const MEMBERS = ['lead', 'rhythm', 'bass', 'drums', 'vocals'] as const;
const THEMED: Record<string, string> = { lead: 'ultragoth', rhythm: 'hairmetal', bass: 'gravedigger', drums: 'junkyard', vocals: 'blackmass' };
const FRAMES = ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'atk'];
const WINTER: Record<string, string> = Object.fromEntries(MEMBERS.map((m) => [m, 'winterstorm']));

const selected = (page: Page) => page.locator('.card.sel').getAttribute('data-id');
const savedSkins = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('fp-breakdown.settings.v1') ?? '{}').skins ?? {});

test.describe('character skins', () => {
  test('all fifteen appearances have every required atlas frame', async ({ page }) => {
    const errors = await boot(page);
    const missing: string[] = [];
    for (const m of MEMBERS) {
      for (const s of [m, `${m}_${THEMED[m]}`, `${m}_${WINTER[m]}`]) {
        const keys = [...FRAMES.map((f) => `m_${s}_${f}`), `m_${s}_captive`, `portrait_${s}`, `solo_${s}`];
        for (const k of keys) if (!(await fp<boolean>(page, 'hasArt', k))) missing.push(k);
      }
    }
    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('skin picker: obvious, independent per member, persistent, never a carousel swipe', async ({ page }) => {
    await boot(page);
    const stats0 = await fp<any>(page, 'artStats');
    await page.locator('.plate.big').click();
    await page.locator('.card[data-id=lead]').click();
    const pick = page.locator('.skin-pick');
    await expect(pick.locator('.skin-btn')).toHaveCount(3);
    await expect(pick.locator('.skin-btn').nth(0)).toHaveText('ORIGINAL');
    await expect(pick.locator('.skin-btn').nth(1)).toHaveText('ULTRAGOTH');
    await expect(pick.locator('.skin-btn').nth(2)).toHaveText('WINTERSTORM');
    await expect(pick.locator('[data-skin=original]')).toHaveAttribute('aria-checked', 'true');
    // readable, thumb-sized controls beside the preview, START still on screen
    const box = (await pick.locator('[data-skin=ultragoth]').boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    const vh = page.viewportSize()!.height;
    const start = (await page.locator('[data-act=start]').boundingBox())!;
    expect(start.y + start.height).toBeLessThanOrEqual(vh);
    const stage = (await page.locator('.stage').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(stage.y + stage.height - 2);
    expect(box.y - (stage.y + stage.height)).toBeLessThan(40);

    // a real touch tap on a skin button changes the skin, not the character
    const t = await Touches.on(page);
    await t.tap(await centerOf(page, '[data-skin=ultragoth]'));
    await expect(pick.locator('[data-skin=ultragoth]')).toHaveAttribute('aria-checked', 'true');
    expect(await selected(page)).toBe('lead');
    await expect(page.locator('.dskin')).toHaveText('ULTRAGOTH VEX');
    expect((await savedSkins(page)).lead).toBe('ultragoth');
    // a horizontal swipe that starts on the skin row is not a carousel swipe
    const c = await centerOf(page, '.skin-pick');
    await t.down(1, { x: c.x + 60, y: c.y });
    await t.glide(1, { x: c.x - 80, y: c.y }, 5);
    await t.up(1);
    await page.waitForTimeout(150);
    expect(await selected(page)).toBe('lead');
    // ...while the same swipe on the preview does change the character
    const sc = await centerOf(page, '.stage');
    await t.down(1, { x: sc.x + 70, y: sc.y });
    await t.glide(1, { x: sc.x - 70, y: sc.y }, 5);
    await t.up(1);
    await expect.poll(() => selected(page)).toBe('rhythm');
    // independent: Ash is still Original
    await expect(pick.locator('[data-skin=original]')).toHaveAttribute('aria-checked', 'true');
    await expect(pick.locator('.skin-btn').nth(1)).toHaveText('HAIRMETAL');

    // fast double taps on a card's image are not swallowed
    await t.tap(await centerOf(page, '.card[data-id=bass] img'));
    await t.tap(await centerOf(page, '.card[data-id=vocals] img'));
    await expect.poll(() => selected(page)).toBe('vocals');
    await page.locator('[data-skin=blackmass]').click();
    expect(await savedSkins(page)).toMatchObject({ lead: 'ultragoth', rhythm: 'original', vocals: 'blackmass' });

    // survives a reload, and the thumbnails follow
    await page.reload();
    await expect(page.locator('.plate.big')).toBeVisible({ timeout: 30_000 });
    await page.locator('.plate.big').click();
    await page.locator('.card[data-id=vocals]').click();
    await expect(page.locator('[data-skin=blackmass]')).toHaveAttribute('aria-checked', 'true');
    await page.locator('.card[data-id=lead]').click();
    await expect(page.locator('[data-skin=ultragoth]')).toHaveAttribute('aria-checked', 'true');

    // cycling skins and revisiting menus never regenerates or grows the atlas
    for (let i = 0; i < 6; i++) {
      await page.locator(`[data-skin=${i % 2 ? 'ultragoth' : 'original'}]`).click();
      await page.locator('[data-act=back]').click();
      await page.locator('.plate.big').click();
      await page.locator('.card[data-id=lead]').click();
    }
    expect(await fp<any>(page, 'artStats')).toEqual(stats0);
  });

  test('the snapshotted loadout is used everywhere in a run and survives rescue + restart', async ({ page }) => {
    const errors = await boot(page);
    // old save without any skin data + one invalid id: loads cleanly as Original
    await page.evaluate(() => localStorage.setItem('fp-breakdown.settings.v1', JSON.stringify({ musicVolume: 0.5, skins: { lead: 'junkyard' } })));
    await page.reload();
    await expect(page.locator('.plate.big')).toBeVisible({ timeout: 30_000 });
    expect((await fp<any>(page, 'state')).loadout.lead).toBe('original');
    await quickRun(page, 'lead');
    const plain = await fp<any>(page, 'state');
    expect((await fp<any>(page, 'looks')).members.lead.frame).toMatch(/^m_lead_(idle|run|atk)/);

    for (const m of MEMBERS) expect(await fp<boolean>(page, 'setSkin', m, THEMED[m])).toBe(true);
    // mid-run menu changes do not alter the run in progress
    expect((await fp<any>(page, 'looks')).loadout.lead).toBe('original');

    await quickRun(page, 'lead');
    const st = await fp<any>(page, 'state');
    expect(st.loadout).toEqual(THEMED);
    // cosmetic only: identical stats
    expect(st.maxHp).toBe(plain.maxHp);
    expect(st.hp).toBe(plain.maxHp);
    let looks = await fp<any>(page, 'looks');
    expect(looks.members.lead.frame).toMatch(/^m_lead_ultragoth_/);
    expect(looks.hudPortrait).toBe('portrait_lead_ultragoth');
    expect(looks.hudSolo).toBe('solo_lead_ultragoth');
    for (const m of MEMBERS) expect(looks.hudRoster[m]).toBe(`portrait_${m}_${THEMED[m]}`);
    for (const m of MEMBERS.filter((q) => q !== 'lead')) {
      expect(looks.captives[m]).toEqual({ frame: `m_${m}_${THEMED[m]}_captive`, visible: true });
    }
    // attacks wear the skin's accent (ultragoth violet), not the stock color
    await fp(page, 'spawn', 'tick', 8, 150);
    await expect.poll(async () => (await fp<any>(page, 'looks')).shotTints, { timeout: 8_000 }).toContain(0x9a5cff);

    // rescued companions keep their skins; frames exist while running / attacking
    await fp(page, 'god', true);
    for (let i = 0; i < 4; i++) {
      await fp(page, 'rescue');
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(2500);
    looks = await fp<any>(page, 'looks');
    for (const m of MEMBERS) {
      expect(looks.members[m].skin).toBe(THEMED[m]);
      expect(looks.members[m].frame).toMatch(new RegExp(`^m_${m}_${THEMED[m]}_(idle0|idle1|run0|run1|run2|run3|atk)$`));
      expect(await fp<boolean>(page, 'hasArt', looks.members[m].frame)).toBe(true);
    }
    for (const m of MEMBERS.filter((q) => q !== 'lead')) expect(looks.captives[m].visible).toBe(false);

    // RESTART RUN (same path as PLAY AGAIN / TRY AGAIN) keeps the appearance
    await fp(page, 'god', false);
    await page.keyboard.press('Escape');
    await page.locator('[data-act=restart]').click();
    await expect.poll(async () => (await fp<any>(page, 'state')).band, { timeout: 30_000 }).toEqual(['lead']);
    await expect.poll(async () => (await fp<any>(page, 'state')).started, { timeout: 30_000 }).toBe(true);
    looks = await fp<any>(page, 'looks');
    expect(looks.loadout).toEqual(THEMED);
    expect(looks.members.lead.frame).toMatch(/^m_lead_ultragoth_/);
    expect(looks.hudPortrait).toBe('portrait_lead_ultragoth');
    expect(errors).toEqual([]);
  });

  test('a full WINTERSTORM band: picked by key and by tap, worn everywhere in the run', async ({ page }) => {
    const errors = await boot(page);
    await page.locator('.plate.big').click();
    await page.locator('.card[data-id=lead]').click();
    // K walks all three skins and wraps
    const checked = () => page.locator('.skin-btn[aria-checked=true]').getAttribute('data-skin');
    for (const want of ['ultragoth', 'winterstorm', 'original']) {
      await page.keyboard.press('k');
      expect(await checked()).toBe(want);
    }
    for (const m of MEMBERS) {
      await page.locator(`.card[data-id=${m}]`).click();
      await page.locator('[data-skin=winterstorm]').click();
      await expect(page.locator('.dskin')).toHaveText(/^WINTERSTORM /);
    }
    expect(await savedSkins(page)).toEqual(WINTER);

    await quickRun(page, 'lead');
    expect((await fp<any>(page, 'state')).loadout).toEqual(WINTER);
    // shots wear the winterstorm accent
    await fp(page, 'god', true);
    await fp(page, 'spawn', 'tick', 8, 150);
    await expect.poll(async () => (await fp<any>(page, 'looks')).shotTints, { timeout: 8_000 }).toContain(0x8f86ff);
    for (let i = 0; i < 4; i++) {
      await fp(page, 'rescue');
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(2500);
    const looks = await fp<any>(page, 'looks');
    for (const m of MEMBERS) {
      expect(looks.members[m].frame).toMatch(new RegExp(`^m_${m}_winterstorm_`));
      expect(looks.hudRoster[m]).toBe(`portrait_${m}_winterstorm`);
      // the whole portrait fills its roster box (it once showed only a quarter)
      const fit = looks.hudRosterFit[m];
      expect(fit.w).toBeGreaterThan(fit.boxW * 0.9);
      expect(fit.w).toBeLessThanOrEqual(fit.boxW);
      expect(fit.h).toBeGreaterThan(fit.boxH * 0.9);
      expect(fit.h).toBeLessThanOrEqual(fit.boxH);
    }
    expect(looks.hudSolo).toBe('solo_lead_winterstorm');
    expect(errors).toEqual([]);
  });

  test('the story intro shows the selected skin', async ({ page }) => {
    await boot(page);
    await fp(page, 'setSkin', 'bass', 'gravedigger');
    await fp(page, 'startRun', 'bass', false);
    await expect(page.locator('[data-act=skip]')).toBeVisible();
    // jump to the last panel (the wake-up shot)
    const hero = () => fp<string | null>(page, 'introHero');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
    await expect.poll(hero, { timeout: 8_000 }).toMatch(/^m_bass_gravedigger_idle/);
  });
});

test.describe('movement under a resting thumb', () => {
  test('compact travel, held thumb keeps moving, movement + SOLO with two touches', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'lead');
    await fp(page, 'god', true);
    const pts = await fp<any>(page, 'hudPoints');
    const t = await Touches.on(page);
    const vp = page.viewportSize()!;
    const origin = { x: 110, y: vp.height - 150 };

    await t.down(1, origin);
    let j = await fp<any>(page, 'joy');
    expect(j.pointer).toBeGreaterThanOrEqual(0);
    expect(Math.hypot(j.x, j.y)).toBe(0);
    // 4 CSS px: still inside the dead zone
    await t.move(1, { x: origin.x + 4, y: origin.y });
    expect(Math.hypot((await fp<any>(page, 'joy')).x, (await fp<any>(page, 'joy')).y)).toBe(0);
    // 14 CSS px of real thumb travel is already >= 90% speed
    await t.move(1, { x: origin.x + 14, y: origin.y });
    j = await fp<any>(page, 'joy');
    expect(j.x).toBeGreaterThanOrEqual(0.9);
    expect(Math.abs(j.y)).toBeLessThan(0.05);
    expect(j.radius).toBeCloseTo(16, 5); // CSS px, independent of render scale / DPR
    expect(pts.unit).not.toBe(1); // (the layout transform is genuinely non-trivial here)

    // hold perfectly still: the character keeps running, the vector never decays
    const x0 = (await fp<any>(page, 'joy')).px;
    await page.waitForTimeout(1500);
    j = await fp<any>(page, 'joy');
    expect(j.x).toBeGreaterThanOrEqual(0.9);
    expect(j.px - x0).toBeGreaterThan(80);
    expect(j.vx).toBeGreaterThan(100);

    // second thumb presses SOLO: fires, and does not steal or cancel the first
    await fp(page, 'setSoloReady');
    const owner = j.pointer;
    await t.down(2, pts.solo);
    await expect.poll(async () => (await fp<any>(page, 'joy')).soloCooldown).toBeGreaterThan(5);
    j = await fp<any>(page, 'joy');
    expect(j.pointer).toBe(owner);
    expect(j.x).toBeGreaterThanOrEqual(0.9);
    await t.up(2);
    j = await fp<any>(page, 'joy');
    expect(j.pointer).toBe(owner);
    expect(j.x).toBeGreaterThanOrEqual(0.9);

    // run the thumb to the screen edge and keep it there: still full speed
    await t.glide(1, { x: vp.width - 1, y: origin.y }, 6);
    await page.waitForTimeout(300);
    j = await fp<any>(page, 'joy');
    expect(j.x).toBeGreaterThan(0.99);
    expect(j.pointer).toBe(owner);

    // reverse with a short flick (the 30 px stick needed 54 px)
    const edge = vp.width - 1;
    await t.move(1, { x: edge - 30, y: origin.y });
    j = await fp<any>(page, 'joy');
    expect(j.x).toBeLessThanOrEqual(-0.9);
    await expect.poll(async () => (await fp<any>(page, 'joy')).vx, { timeout: 2_000 }).toBeLessThan(-100);

    // release: everything stops promptly
    await t.up(1);
    j = await fp<any>(page, 'joy');
    expect(j.pointer).toBe(-1);
    expect(j.x).toBe(0);
    await expect.poll(async () => Math.abs((await fp<any>(page, 'joy')).vx), { timeout: 2_000 }).toBeLessThan(2);
  });

  test('stale input is cleared by cancel, blur, resize, backgrounding, modals and restart', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'drums');
    await fp(page, 'god', true);
    const t = await Touches.on(page);
    const vp = page.viewportSize()!;
    const origin = { x: 120, y: vp.height - 160 };
    const steer = async () => {
      await t.down(1, origin);
      await t.move(1, { x: origin.x, y: origin.y - 40 });
      expect((await fp<any>(page, 'joy')).y).toBeLessThan(-0.9);
    };
    const idle = async () => {
      const j = await fp<any>(page, 'joy');
      expect(j.pointer).toBe(-1);
      expect(j.x).toBe(0);
      expect(j.y).toBe(0);
      expect(j.input.solo).toBe(false);
    };

    await steer();
    await t.cancel(); // OS took the touch away
    await expect.poll(async () => (await fp<any>(page, 'joy')).pointer).toBe(-1);
    await idle();

    await steer();
    await fp(page, 'blur'); // window lost focus
    await idle();
    await t.up(1);

    await steer();
    await page.setViewportSize({ width: vp.width - 30, height: vp.height - 40 }); // rotation / resize
    await expect.poll(async () => (await fp<any>(page, 'joy')).pointer).toBe(-1);
    await idle();
    await t.up(1);
    await page.setViewportSize(vp);
    await page.waitForTimeout(300);

    // a modal opening drops the held thumb; it stays ignored until a FRESH press
    await steer();
    await fp(page, 'god', false);
    await openSignature(page);
    await fp(page, 'god', true);
    await idle();
    expect((await fp<any>(page, 'joy')).blocked).toBe(true);
    await t.move(1, { x: origin.x + 40, y: origin.y - 40 }); // the old finger keeps moving
    await idle();
    expect((await fp<any>(page, 'sig')).progress).toBe(0); // and is not challenge input
    for (let i = 1; i <= 8; i++) await page.keyboard.press(String(i));
    await expect(page.locator('.screen.signature')).toHaveCount(0, { timeout: 10_000 });
    await t.move(1, { x: origin.x + 60, y: origin.y - 60 });
    await idle(); // still the stale finger: no movement after the modal closed
    await t.up(1);
    await steer(); // a fresh press steers again
    await t.up(1);

    // backgrounding drops held input and pauses; the pause menu blocks steering
    await steer();
    await fp(page, 'lifecycle', 'background');
    await idle();
    await fp(page, 'lifecycle', 'foreground');
    await expect(page.locator('.screen.pause')).toBeVisible();
    expect((await fp<any>(page, 'state')).paused).toBe(true); // no silent resume
    await t.up(1);

    // restart: a brand-new run starts with nothing held
    await page.locator('[data-act=restart]').click();
    await expect.poll(async () => (await fp<any>(page, 'state')).elapsed, { timeout: 30_000 }).toBeLessThan(1);
    await expect.poll(async () => (await fp<any>(page, 'state')).started, { timeout: 30_000 }).toBe(true);
    // (the HUD scene is re-created one frame after the run reports `started`)
    await expect.poll(async () => (await fp<any>(page, 'joy')).blocked).toBe(false);
    await idle();
  });

  test('sensitivity is a persisted, bounded setting explained in player terms', async ({ page }) => {
    await boot(page);
    await page.locator('[data-act=settings]').click();
    const slider = page.locator('#stick-sens');
    await expect(slider).toHaveValue('100');
    await expect(page.locator('#stick-sens-help')).toContainText('thumb');
    await slider.fill('130');
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('fp-breakdown.settings.v1')!))).stickSensitivity).toBeCloseTo(1.3, 5);
    await page.reload();
    await expect(page.locator('.plate.big')).toBeVisible({ timeout: 30_000 });
    await quickRun(page, 'lead');
    const t = await Touches.on(page);
    const vp = page.viewportSize()!;
    await t.down(1, { x: 100, y: vp.height - 150 });
    await t.move(1, { x: 110, y: vp.height - 150 }); // 10 px is ~90% at high sensitivity
    const j = await fp<any>(page, 'joy');
    expect(j.radius).toBeCloseTo(16 / 1.3, 4);
    expect(j.x).toBeGreaterThan(0.85);
    await t.up(1);
  });
});

test.describe('host events', () => {
  test('Back follows menu navigation and pause; lifecycle never resumes combat by itself', async ({ page }) => {
    await boot(page);
    expect(await fp<boolean>(page, 'back')).toBe(false); // title: the shell minimizes instead
    await page.locator('.plate.big').click();
    await expect(page.locator('.card')).toHaveCount(5);
    expect(await fp<boolean>(page, 'back')).toBe(true);
    await expect(page.locator('.logo .fp')).toBeVisible();
    await page.locator('[data-act=settings]').click();
    expect(await fp<boolean>(page, 'back')).toBe(true);
    await expect(page.locator('.logo .fp')).toBeVisible();

    await quickRun(page, 'rhythm');
    expect(await fp<boolean>(page, 'back')).toBe(true); // gameplay: opens the pause menu
    await expect(page.locator('.screen.pause')).toBeVisible();
    const t1 = (await fp<any>(page, 'state')).timeRemaining;
    await fp(page, 'lifecycle', 'background');
    await fp(page, 'lifecycle', 'foreground');
    await page.waitForTimeout(800);
    await expect(page.locator('.screen.pause')).toBeVisible();
    expect((await fp<any>(page, 'state')).timeRemaining).toBe(t1);
    expect((await fp<any>(page, 'modal')).timePaused).toBe(true);
    expect(await fp<boolean>(page, 'back')).toBe(true); // Back again resumes, like Esc
    await expect(page.locator('.screen.pause')).toHaveCount(0);
    await expect.poll(async () => (await fp<any>(page, 'state')).timeRemaining).toBeLessThan(t1);

    // a level-up cannot be dismissed (and lost) with Back
    await fp(page, 'addXp', 25);
    await expect(page.locator('.pedal')).toHaveCount(3);
    expect(await fp<boolean>(page, 'back')).toBe(true);
    await expect(page.locator('.pedal')).toHaveCount(3);
    expect((await fp<any>(page, 'state')).pendingLevelUps).toBe(1);
  });
});

for (const size of [
  { name: 'small-portrait', width: 360, height: 640 },
  { name: 'pixel-portrait', width: 412, height: 915 },
  { name: 'desktop', width: 1280, height: 800 },
]) {
  test.describe(`presentation @ ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('select screen, skins and all five challenges fit the screen', async ({ page }, info) => {
      void info;
      const shot = (name: string) => page.screenshot({ path: `test-results/shots/${size.name}-${name}.png` });
      const noScroll = async () => {
        const m = await page.evaluate(() => ({ sh: document.scrollingElement!.scrollHeight, sw: document.scrollingElement!.scrollWidth, ih: innerHeight, iw: innerWidth, y: scrollY }));
        expect(m.sh).toBeLessThanOrEqual(m.ih);
        expect(m.sw).toBeLessThanOrEqual(m.iw);
        expect(m.y).toBe(0);
      };
      const inside = async (selector: string, minSize = 0) => {
        const boxes = await page.locator(selector).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
        expect(boxes.length).toBeGreaterThan(0);
        for (const b of boxes) {
          expect(b.left).toBeGreaterThanOrEqual(-0.5);
          expect(b.top).toBeGreaterThanOrEqual(-0.5);
          expect(b.right).toBeLessThanOrEqual(size.width + 0.5);
          expect(b.bottom).toBeLessThanOrEqual(size.height + 0.5);
          if (minSize) {
            expect(b.width).toBeGreaterThanOrEqual(minSize);
            expect(b.height).toBeGreaterThanOrEqual(minSize);
          }
        }
      };

      await boot(page);
      await page.locator('.plate.big').click();
      for (const m of MEMBERS) {
        await page.locator(`.card[data-id=${m}]`).click();
        await page.locator('[data-skin=winterstorm]').click();
        await page.waitForTimeout(250);
        await shot(`select-${m}-winterstorm`);
        await page.locator(`[data-skin=${THEMED[m]}]`).click();
        await inside('[data-act=start]');
        await inside('.skin-btn');
        // three skins share one row, and no label spills out of its button
        const btns = await page.locator('.skin-btn').evaluateAll((els) => els.map((e) => {
          const text = document.createRange();
          text.selectNodeContents(e);
          return { top: e.getBoundingClientRect().top, w: e.clientWidth, tw: text.getBoundingClientRect().width, h: e.clientHeight, th: text.getBoundingClientRect().height };
        }));
        expect(new Set(btns.map((b) => Math.round(b.top))).size).toBe(1);
        for (const b of btns) {
          expect(b.tw).toBeLessThanOrEqual(b.w - 4);
          expect(b.th).toBeLessThanOrEqual(b.h);
        }
        await inside('.stage canvas');
        if (m === 'lead' || m === 'bass') {
          await page.waitForTimeout(250);
          await shot(`select-${m}-themed`);
        }
      }
      await page.locator('.card[data-id=rhythm]').click();
      await page.locator('[data-skin=original]').click();
      await shot('select-rhythm-original');
      await noScroll();

      for (const m of MEMBERS) {
        await quickRun(page, m);
        if (m === 'lead') {
          await fp(page, 'spawn', 'tick', 6, 140);
          await page.waitForTimeout(900);
          await shot('gameplay-lead-themed');
        }
        await openSignature(page);
        await page.waitForTimeout(200);
        await shot(`signature-${m}`);
        await noScroll();
        await inside('.sig-pad', 150);
        await inside('.sig-timer');
        await inside('.sig-skip', 48);
        await inside('.sig-name');
        await inside('.sig-how');
        if (m === 'lead') await inside('.sig-node', 56);
        if (m === 'drums') await inside('.sig-drum', 56);
        if (m === 'bass') await inside('.sig-holdpad', 100);
        if (m === 'vocals') await inside('.sig-target', 90);
        // the pad sits in the lower, thumb-reachable half of the frame
        const pad = (await page.locator('.sig-pad').boundingBox())!;
        expect(pad.y + pad.height / 2).toBeGreaterThan(size.height * 0.45);
        if (m === 'drums') {
          await page.keyboard.press('Escape');
          await page.waitForTimeout(150);
          await shot('signature-paused');
          await inside('[data-act=sig-resume]', 44);
          await inside('[data-act=sig-quit]');
          await page.keyboard.press('Escape');
        }
        await page.waitForTimeout(700);
        await page.locator('[data-act=sig-skip]').click();
        await expect(page.locator('.screen.signature')).toHaveCount(0, { timeout: 10_000 });
      }
    });
  });
}
