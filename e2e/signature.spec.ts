/**
 * SIGNATURE challenges, end to end in a real browser: real touch / pointer /
 * keyboard events against the real overlay, the real damage trigger and the
 * real reward pipeline. `?debug` hooks are only used to reach the 50% HP
 * threshold quickly and to inspect state.
 */
import { test, expect, type Page } from '@playwright/test';
import { boot, centerOf, fp, openSignature, quickRun, signatureClosed, Touches, type Pt } from './helpers';

const nodes = (page: Page): Promise<Pt[]> =>
  page.locator('.sig-node').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }),
  );

const padOpen = (page: Page, cls: string, on = true) =>
  page.waitForFunction(([c, want]) => document.querySelector('.sig-pad')?.classList.contains(c as string) === want, [cls, on] as const, { timeout: 8_000 });

async function strum(t: Touches, from: Pt, dx = 0, dy = -70): Promise<void> {
  await t.down(1, from);
  await t.glide(1, { x: from.x + dx, y: from.y + dy }, 2);
  await t.up(1);
}

test.describe('success through real touch input', () => {
  test('VEX — BLACKOUT CADENZA: one drag through four frets', async ({ page }) => {
    const errors = await boot(page);
    await quickRun(page, 'lead');
    await fp(page, 'spawn', 'tick', 6, 150);
    await openSignature(page);
    const t = await Touches.on(page);
    const n = await nodes(page);
    expect(n).toHaveLength(4);
    await t.down(1, n[0]);
    for (let i = 1; i < 4; i++) await t.glide(1, n[i], 6);
    await t.up(1);
    const snap = await fp<any>(page, 'sig');
    expect(snap.outcome).toBe('success');
    expect(snap.sfx.filter((s: string) => s === 'sigFret')).toHaveLength(4);
    expect(snap.sfx).toContain('sigWin');
    const st = await signatureClosed(page);
    expect(st.signature).toBe('used');
    expect(st.signatureOutcome).toBe('success');
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
    // the chain-strike hit something and the reward never repeats
    await page.waitForTimeout(1500);
    const later = await fp<any>(page, 'state');
    expect(later.signaturesFired).toBe(1);
    expect(later.signatureReward).toBe(false);
    expect(later.dmgBy.lead).toBeGreaterThan(0);
    expect((await fp<string[]>(page, 'haptics')).filter((h) => h === 'accept')).toHaveLength(4);
    expect(errors).toEqual([]);
  });

  test('ASH — RIFFBREAKER: four separate upward strums', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'rhythm');
    await openSignature(page);
    const t = await Touches.on(page);
    const c = await centerOf(page, '.sig-pad');
    // one long stroke is ONE strum, however far it goes
    await t.down(1, { x: c.x, y: c.y + 90 });
    await t.glide(1, { x: c.x, y: c.y - 90 }, 4);
    expect((await fp<any>(page, 'sig')).progress).toBe(1);
    await t.up(1);
    // a sideways stroke does not count
    await strum(t, c, 80, 0);
    expect((await fp<any>(page, 'sig')).progress).toBe(1);
    await expect(page.locator('.sig-status')).toHaveText('STRUM UPWARD');
    for (let i = 0; i < 3; i++) await strum(t, { x: c.x + i * 10, y: c.y + 40 });
    const snap = await fp<any>(page, 'sig');
    expect(snap.outcome).toBe('success');
    expect(snap.sfx.filter((s: string) => s === 'chord')).toHaveLength(4);
    expect(snap.cues).toContain('reject');
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
  });

  test('GRAVE — DEADWEIGHT: hold, release in the window, one capped heal', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'bass');
    await openSignature(page);
    const t = await Touches.on(page);
    const c = await centerOf(page, '.sig-holdpad');
    // too early: fizzles, can be retried inside the same deadline
    await t.down(1, c);
    await page.waitForTimeout(250);
    await t.up(1);
    await expect(page.locator('.sig-status')).toContainText('TOO EARLY');
    expect((await fp<any>(page, 'sig')).outcome).toBeNull();
    await t.down(1, c);
    await padOpen(page, 'ready');
    await t.up(1);
    const snap = await fp<any>(page, 'sig');
    expect(snap.outcome).toBe('success');
    expect(snap.sfx).toEqual(expect.arrayContaining(['sigCharge', 'tick', 'bassPulse', 'sigBad']));
    const before = await fp<any>(page, 'state');
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
    const after = await fp<any>(page, 'state');
    const gained = (after.hp - before.hp) / after.maxHp;
    expect(gained).toBeGreaterThan(0.17);
    expect(gained).toBeLessThan(0.2); // ~18% once (plus a breath of regen), never per enemy
  });

  test('RIOT — EIGHT COUNT RIOT: eight pads in order, only the current one counts', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'drums');
    await fp(page, 'spawn', 'tick', 6, 140);
    await openSignature(page);
    const t = await Touches.on(page);
    await expect(page.locator('.sig-drum')).toHaveCount(8);
    // wrong pad first: rejected, nothing lost
    await t.tap(await centerOf(page, '.sig-drum[data-step="4"]'));
    expect((await fp<any>(page, 'sig')).progress).toBe(0);
    await t.tap(await centerOf(page, '.sig-drum[data-step="0"]'));
    await t.tap(await centerOf(page, '.sig-drum[data-step="0"]')); // duplicate
    expect((await fp<any>(page, 'sig')).progress).toBe(1);
    await expect(page.locator('.sig-drum.now')).toHaveAttribute('data-step', '1');
    await expect(page.locator('.sig-drum.next')).toHaveAttribute('data-step', '2');
    for (let i = 1; i < 8; i++) await t.tap(await centerOf(page, `.sig-drum[data-step="${i}"]`));
    const snap = await fp<any>(page, 'sig');
    expect(snap.outcome).toBe('success');
    expect(snap.cues.filter((c: string) => c === 'accept')).toHaveLength(8);
    expect(snap.sfx).toEqual(expect.arrayContaining(['kick', 'sigTom', 'snare']));
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
    await page.waitForTimeout(900);
    expect((await fp<any>(page, 'state')).dmgBy.drums).toBeGreaterThan(0);
  });

  test('NYX — FINAL CHORUS: three pulses in time, heal + ward', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'vocals');
    await openSignature(page);
    const t = await Touches.on(page);
    const c = await centerOf(page, '.sig-pad');
    for (let i = 0; i < 3; i++) {
      await padOpen(page, 'open');
      await t.tap(c);
      expect((await fp<any>(page, 'sig')).progress).toBe(i + 1);
      if (i < 2) await padOpen(page, 'open', false);
    }
    const snap = await fp<any>(page, 'sig');
    expect(snap.outcome).toBe('success');
    expect(snap.sfx.filter((s: string) => s === 'sigVox')).toHaveLength(3);
    const before = await fp<any>(page, 'state');
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
    const after = await fp<any>(page, 'state');
    const gained = (after.hp - before.hp) / after.maxHp;
    expect(gained).toBeGreaterThan(0.24);
    expect(gained).toBeLessThan(0.27);
  });
});

test.describe('failure, timeout and skip grant nothing', () => {
  test('timeout: wrong inputs are rejected, the deadline never moves, total <= 7 s', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'lead');
    const t0 = Date.now();
    await openSignature(page);
    const hp = (await fp<any>(page, 'state')).hp;
    const t = await Touches.on(page);
    const n = await nodes(page);
    // must start on fret 1
    await t.tap(n[2]);
    await expect(page.locator('.sig-status')).toHaveText('START ON FRET 1');
    // out of order resets
    await t.down(1, n[0]);
    await t.glide(1, n[2], 8);
    await t.up(1);
    expect((await fp<any>(page, 'sig')).progress).toBe(0);
    // lifting early cancels
    await t.down(1, n[0]);
    await t.glide(1, n[1], 6);
    expect((await fp<any>(page, 'sig')).progress).toBe(2);
    await t.up(1);
    expect((await fp<any>(page, 'sig')).progress).toBe(0);
    const left = (await fp<any>(page, 'sig')).inputSeconds - (await fp<any>(page, 'sig')).inputTime;
    expect(left).toBeLessThan(5); // mistakes did not extend the window
    let maxActive = 0;
    while (await page.locator('.screen.signature').count()) {
      const s = await fp<any>(page, 'sig');
      if (s) maxActive = Math.max(maxActive, s.activeTime);
      await page.waitForTimeout(60);
    }
    const wall = (Date.now() - t0) / 1000;
    expect(maxActive).toBeLessThanOrEqual(7);
    expect(wall).toBeLessThanOrEqual(7.3); // includes test polling latency on both ends
    const st = await fp<any>(page, 'state');
    expect(st.signatureOutcome).toBe('timeout');
    expect(st.signature).toBe('used');
    expect(st.signaturesFired).toBe(0);
    expect(st.hp).toBeGreaterThanOrEqual(hp - 0.001); // no penalty damage
    // a brief, bounded re-entry grace applies on a failed attempt too
    const m = await fp<any>(page, 'modal');
    expect(m.modal).toBe('none');
    expect(m.invuln).toBeGreaterThan(0);
    expect(m.invuln).toBeLessThanOrEqual(0.9);
    await page.waitForTimeout(1200);
    expect((await fp<any>(page, 'state')).signaturesFired).toBe(0);
    expect((await fp<any>(page, 'modal')).invuln).toBe(0);
    // the attempt is gone for this run: crossing 50% again does nothing
    await page.evaluate(() => {
      const F = (window as any).__FP__;
      F.heal();
      F.setHpFrac(0.5);
      F.hurt(5);
    });
    await page.waitForTimeout(500);
    await expect(page.locator('.screen.signature')).toHaveCount(0);
    expect((await fp<any>(page, 'state')).signature).toBe('used');
  });

  test('NYX: mashing fails early; RIOT: skip exits without confirmation', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'vocals');
    await openSignature(page);
    const t = await Touches.on(page);
    const c = await centerOf(page, '.sig-pad');
    for (let i = 0; i < 40 && (await fp<any>(page, 'sig'))?.outcome === null; i++) {
      await t.tap(c);
      await page.waitForTimeout(90);
    }
    expect((await fp<any>(page, 'sig'))?.outcome ?? 'fail').toBe('fail');
    let st = await signatureClosed(page);
    expect(st.signatureOutcome).toBe('fail');
    expect(st.signaturesFired).toBe(0);

    await quickRun(page, 'drums');
    expect((await fp<any>(page, 'state')).signature).toBe('available'); // fresh run, fresh attempt
    await openSignature(page);
    await page.waitForTimeout(350); // skip arms shortly after opening
    await page.locator('[data-act=sig-skip]').click();
    st = await signatureClosed(page);
    expect(st.signatureOutcome).toBe('skip');
    expect(st.signaturesFired).toBe(0);
    await expect(page.locator('.screen')).toHaveCount(0); // straight back to play, no confirm dialog
  });
});

test.describe('keyboard alternatives', () => {
  test('all five can be cleared from the keyboard; held keys do not repeat-count', async ({ page }) => {
    await boot(page);

    await quickRun(page, 'lead');
    await openSignature(page);
    await page.keyboard.press('1');
    await page.keyboard.press('3'); // wrong: resets
    expect((await fp<any>(page, 'sig')).progress).toBe(0);
    for (const k of ['1', '2', '3', '4']) await page.keyboard.press(k);
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    await signatureClosed(page);

    await quickRun(page, 'rhythm');
    await openSignature(page);
    await page.keyboard.down('ArrowUp');
    for (let i = 0; i < 6; i++) await page.keyboard.down('ArrowUp'); // auto-repeat
    await page.keyboard.up('ArrowUp');
    expect((await fp<any>(page, 'sig')).progress).toBe(1);
    for (let i = 0; i < 3; i++) await page.keyboard.press('w');
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    await signatureClosed(page);

    await quickRun(page, 'bass');
    await openSignature(page);
    await page.keyboard.down('Space');
    for (let i = 0; i < 5; i++) await page.keyboard.down('Space'); // repeat must not restart the charge
    await padOpen(page, 'ready');
    await page.keyboard.up('Space');
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    await signatureClosed(page);

    await quickRun(page, 'drums');
    await openSignature(page);
    for (let i = 1; i <= 8; i++) await page.keyboard.press(String(i));
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    await signatureClosed(page);

    await quickRun(page, 'vocals');
    await openSignature(page);
    for (let i = 0; i < 3; i++) {
      await padOpen(page, 'open');
      await page.keyboard.press('Space');
      if (i < 2) await padOpen(page, 'open', false);
    }
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    const st = await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
    // keys pressed during the modal never leak into gameplay as a SOLO
    expect(st.signatureOutcome).toBe('success');
  });

  test('completes with sound muted and haptics off; mouse works too', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      localStorage.setItem('fp-breakdown.settings.v1', JSON.stringify({ muted: true, haptics: false, musicVolume: 0, sfxVolume: 0, reducedFlash: true }));
    });
    await page.reload();
    await expect(page.locator('.plate.big')).toBeVisible({ timeout: 30_000 });
    // no vibration API at all
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true });
    });
    await quickRun(page, 'drums');
    await openSignature(page);
    await expect(page.locator('.screen.signature')).toHaveClass(/calm/); // reduced flashing respected
    for (let i = 0; i < 8; i++) {
      const c = await centerOf(page, `.sig-drum[data-step="${i}"]`);
      await page.mouse.click(c.x, c.y);
    }
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
  });

  test('audio unavailable (no AudioContext): the challenge still opens and completes', async ({ page }) => {
    await page.addInitScript(() => {
      (window as any).AudioContext = undefined;
      (window as any).webkitAudioContext = undefined;
    });
    await boot(page);
    await quickRun(page, 'lead');
    expect((await fp<any>(page, 'audio')).status).toBe('failed');
    await openSignature(page);
    for (const k of ['1', '2', '3', '4']) await page.keyboard.press(k);
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
  });
});

test.describe('freeze, pause overlap and modal order', () => {
  test('the whole simulation is frozen while the overlay is up; its UI clock is not', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'drums');
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      const F = (window as any).__FP__;
      F.spawn('tick', 8, 170);
      F.shootAtPlayer(320, 30);
      F.armTimer(250);
    });
    await page.waitForTimeout(80);
    await openSignature(page);
    const audioBefore = await fp<any>(page, 'audio');
    const a = await fp<any>(page, 'probe');
    const sa = await fp<any>(page, 'sig');
    expect(a.enemies.length).toBeGreaterThan(0);
    await page.waitForTimeout(1500);
    const b = await fp<any>(page, 'probe');
    const sb = await fp<any>(page, 'sig');
    // countdown, HP, cooldowns, actors, projectiles, pickups, objectives, beat observation: all identical
    expect(b).toEqual(a);
    // gameplay-clock callbacks and tweens are held too
    expect(await fp<boolean>(page, 'timerFired')).toBe(false);
    const m = await fp<any>(page, 'modal');
    expect(m).toMatchObject({ modal: 'signature', timePaused: true, tweensPaused: true });
    // ...while the challenge clock keeps running
    expect(sb.inputTime - sa.inputTime).toBeGreaterThan(1.2);
    // audio: context alive (SFX audible), same transport, music still in sync
    const audioDuring = await fp<any>(page, 'audio');
    expect(audioDuring.ctxState).toBe('running');
    expect(audioDuring.origin).toBe(audioBefore.origin);
    expect(audioDuring.beat).toBeGreaterThan(audioBefore.beat + 2);
    expect(audioDuring.audible).toEqual(['drums']);

    for (let i = 1; i <= 8; i++) await page.keyboard.press(String(i));
    await signatureClosed(page);
    // no catch-up: the beats that passed are skipped, not replayed as a burst
    const c = await fp<any>(page, 'probe');
    expect(c.playerShots.length).toBeLessThanOrEqual(a.playerShots.length + 3);
    expect(c.beat).toBeGreaterThan(a.beat + 3);
    expect(c.elapsed - a.elapsed).toBeLessThan(1.2); // the overlay was up for well over 1.5 s of wall time
    await expect.poll(() => fp<boolean>(page, 'timerFired')).toBe(true); // the held callback runs after resume
    const audioAfter = await fp<any>(page, 'audio');
    expect(audioAfter.origin).toBe(audioBefore.origin);
    expect((await fp<any>(page, 'modal')).timePaused).toBe(false);
  });

  test('Esc / Back / backgrounding pause the challenge in place; nothing restarts or resumes by itself', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'drums');
    await openSignature(page);
    await page.keyboard.press('1');
    await page.keyboard.press('2');

    // Esc pauses the challenge itself — the pause menu does NOT replace it
    await page.keyboard.press('Escape');
    await expect(page.locator('.sig-paused')).toBeVisible();
    await expect(page.locator('.screen.pause')).toHaveCount(0);
    const p1 = await fp<any>(page, 'sig');
    await page.waitForTimeout(900);
    const p2 = await fp<any>(page, 'sig');
    expect(p2.paused).toBe(true);
    expect(p2.inputTime).toBe(p1.inputTime);
    expect(p2.activeTime).toBe(p1.activeTime);
    expect(p2.progress).toBe(2);
    await page.keyboard.press('3'); // input ignored while paused
    expect((await fp<any>(page, 'sig')).progress).toBe(2);

    // Android Back toggles the same pause (never abandons the attempt)
    expect(await fp<boolean>(page, 'back')).toBe(true);
    await expect(page.locator('.sig-paused')).toBeHidden();
    expect(await fp<boolean>(page, 'back')).toBe(true);
    await expect(page.locator('.sig-paused')).toBeVisible();
    await page.locator('[data-act=sig-resume]').click();
    expect((await fp<any>(page, 'sig')).paused).toBe(false);

    // background: frozen, audio suspended; foreground: still frozen behind RESUME
    const before = await fp<any>(page, 'sig');
    await fp(page, 'lifecycle', 'background');
    await fp(page, 'lifecycle', 'background'); // duplicate event is harmless
    await expect(page.locator('.sig-paused')).toBeVisible();
    await page.waitForTimeout(700);
    await fp(page, 'lifecycle', 'foreground');
    await page.waitForTimeout(400);
    const away = await fp<any>(page, 'sig');
    expect(away.paused).toBe(true);
    expect(away.inputTime - before.inputTime).toBeLessThan(0.15);
    expect(away.progress).toBe(2);
    const st = await fp<any>(page, 'state');
    expect(st.signature).toBe('active'); // same attempt, not a new one
    expect(st.paused).toBe(true);
    await expect(page.locator('.screen.pause')).toHaveCount(0);
    await page.locator('[data-act=sig-resume]').click();
    await expect.poll(async () => (await fp<any>(page, 'audio')).ctxState).toBe('running');
    for (let i = 3; i <= 8; i++) await page.keyboard.press(String(i));
    expect((await fp<any>(page, 'sig')).outcome).toBe('success');
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
  });

  test('backgrounding during the result holds the reward until the player resumes', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'lead');
    await openSignature(page);
    for (const k of ['1', '2', '3', '4']) await page.keyboard.press(k);
    await fp(page, 'lifecycle', 'background'); // during the resolve / fade phase
    await page.waitForTimeout(1200);
    await fp(page, 'lifecycle', 'foreground');
    await expect(page.locator('.sig-paused')).toBeVisible();
    expect((await fp<any>(page, 'state')).signaturesFired).toBe(0); // nothing paid out while away
    await page.locator('[data-act=sig-resume]').click();
    await signatureClosed(page);
    await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
    await page.waitForTimeout(800);
    expect((await fp<any>(page, 'state')).signaturesFired).toBe(1);
  });

  test('a simultaneous level-up waits its turn and is not lost', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'bass');
    await page.evaluate(() => {
      const F = (window as any).__FP__;
      F.addXp(25); // level-up pending...
      F.setHpFrac(0.5);
      F.hurt(5); // ...and the signature armed in the same frame
    });
    await expect(page.locator('.screen.signature')).toBeVisible();
    await expect(page.locator('.pedal')).toHaveCount(0); // signature goes first
    expect((await fp<any>(page, 'state')).pendingLevelUps).toBe(1);
    await page.waitForTimeout(700);
    await page.locator('[data-act=sig-skip]').click();
    await expect(page.locator('.pedal')).toHaveCount(3, { timeout: 10_000 }); // then the queued upgrade choice
    await page.waitForTimeout(400);
    const id = await page.locator('.pedal').first().getAttribute('data-id');
    await page.locator('.pedal').first().click();
    await expect(page.locator('.pedal')).toHaveCount(0);
    const st = await fp<any>(page, 'state');
    expect(st.upgrades[id!]).toBe(1);
    expect(st.pendingLevelUps).toBe(0);
    expect(st.signature).toBe('used');
  });

  test('never interrupts a rescue: the reserved challenge opens after the sequence', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'vocals');
    await page.evaluate(() => {
      const F = (window as any).__FP__;
      F.setHpFrac(0.5);
      F.hurt(5);
      F.rescue(); // rescue lands in the same frame
    });
    await page.waitForTimeout(700);
    await expect(page.locator('.screen.signature')).toHaveCount(0);
    let st = await fp<any>(page, 'state');
    expect(st.band).toHaveLength(2);
    expect(st.signature).toBe('reserved');
    expect(st.hp / st.maxHp).toBeGreaterThan(0.5); // the rescue heal did not cancel the reservation
    await expect(page.locator('.screen.signature')).toBeVisible({ timeout: 8_000 });
    st = await fp<any>(page, 'state');
    expect(st.band).toHaveLength(2); // the rescue was not lost
    expect((await fp<any>(page, 'audio')).active.sort()).toEqual([...st.band].sort());
  });

  test('quitting mid-challenge disposes it: no reward in the menu or the next run', async ({ page }) => {
    const errors = await boot(page);
    await quickRun(page, 'drums');
    await openSignature(page);
    for (let i = 1; i <= 7; i++) await page.keyboard.press(String(i));
    await page.keyboard.press('Escape');
    await page.locator('[data-act=sig-quit]').click();
    await expect(page.locator('.logo .fp')).toBeVisible();
    await page.waitForTimeout(1500);
    expect((await fp<any>(page, 'state')).phase).toBeUndefined();
    await quickRun(page, 'drums');
    const st = await fp<any>(page, 'state');
    expect(st.signature).toBe('available');
    expect(st.signaturesFired).toBe(0);
    expect((await fp<any>(page, 'modal')).timePaused).toBe(false);
    await page.waitForTimeout(1200);
    expect((await fp<any>(page, 'state')).signaturesFired).toBe(0);
    // listeners were removed: keys that drove the old overlay do nothing now
    await page.keyboard.press('8');
    expect(await fp<any>(page, 'sig')).toBeNull();
    // repeated runs do not stack listeners or effects
    for (let r = 0; r < 2; r++) {
      await openSignature(page);
      for (let i = 1; i <= 8; i++) await page.keyboard.press(String(i));
      await signatureClosed(page);
      await expect.poll(async () => (await fp<any>(page, 'state')).signaturesFired).toBe(1);
      await quickRun(page, 'drums');
    }
    expect(errors).toEqual([]);
  });

  test('lethal hits do not open it; the HUD shows readiness then USED', async ({ page }) => {
    await boot(page);
    await quickRun(page, 'lead');
    await page.evaluate(() => {
      const F = (window as any).__FP__;
      F.addMaxHp(200); // max-HP change alone: now below 50% with no damage event
    });
    await page.waitForTimeout(300);
    expect((await fp<any>(page, 'state')).signature).toBe('available');
    await page.evaluate(() => {
      const F = (window as any).__FP__;
      F.heal();
      F.setHpFrac(0.51);
      F._g().run.mods.hitCapFrac = 10;
      F.hurt(100000);
    });
    await expect(page.locator('.results > .big')).toContainText('HARVEST', { timeout: 15_000 });
    await expect(page.locator('.screen.signature')).toHaveCount(0);
    const st = await fp<any>(page, 'state');
    expect(st.phase).toBe('defeat');
    expect(st.signature).toBe('available');
  });
});
