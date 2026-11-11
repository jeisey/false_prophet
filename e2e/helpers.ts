import { expect, type CDPSession, type Page } from '@playwright/test';

export async function boot(page: Page, query = 'debug'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?${query}`);
  await expect(page.locator('.plate.big')).toBeVisible({ timeout: 30_000 });
  return errors;
}

export const fp = <T>(page: Page, fn: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(([f, a]) => (window as any).__FP__[f as string](...(a as unknown[])), [fn, args] as const) as Promise<T>;

export async function startViaMenus(page: Page, member: string): Promise<void> {
  await page.locator('.plate.big').click();
  await page.locator(`.card[data-id=${member}]`).click();
  await page.locator('[data-act=start]').click();
  await page.locator('[data-act=skip]').click();
  await expect.poll(async () => (await fp<any>(page, 'state')).started, { timeout: 30_000 }).toBe(true);
}

/** Start a run directly (debug hook), skipping menus and intro. */
export async function quickRun(page: Page, member: string): Promise<void> {
  await fp(page, 'startRun', member, true);
  await expect.poll(async () => (await fp<any>(page, 'state')).started, { timeout: 30_000 }).toBe(true);
}

export interface Pt {
  x: number;
  y: number;
}

/**
 * Real multi-touch input through the DevTools protocol: these arrive in the
 * page as genuine touch + pointer events (not synthetic JS events), so they
 * exercise the same paths as fingers on a phone.
 */
export class Touches {
  private pts = new Map<number, Pt>();
  private constructor(private cdp: CDPSession) {}

  static async on(page: Page): Promise<Touches> {
    return new Touches(await page.context().newCDPSession(page));
  }

  private list() {
    return [...this.pts].map(([id, p]) => ({ id, x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }));
  }

  async down(id: number, p: Pt): Promise<void> {
    this.pts.set(id, { ...p });
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: this.list() });
  }

  async move(id: number, p: Pt): Promise<void> {
    this.pts.set(id, { ...p });
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: this.list() });
  }

  /** Move in several small steps (like a real drag). */
  async glide(id: number, to: Pt, steps = 6): Promise<void> {
    const from = this.pts.get(id)!;
    for (let i = 1; i <= steps; i++) {
      await this.move(id, { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
    }
  }

  /**
   * Lift one finger. The protocol releases a single point by sending the
   * remaining points as a touchMove (a touchEnd releases everything).
   */
  async up(id: number): Promise<void> {
    this.pts.delete(id);
    if (this.pts.size > 0) await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: this.list() });
    else await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  async cancel(): Promise<void> {
    this.pts.clear();
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  }

  async tap(p: Pt, id = 9): Promise<void> {
    await this.down(id, p);
    await this.up(id);
  }
}

export async function centerOf(page: Page, selector: string): Promise<Pt> {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`no box for ${selector}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Arm and open the starter's SIGNATURE through the real damage path; waits for the input window. */
export async function openSignature(page: Page): Promise<void> {
  await page.evaluate(() => {
    const F = (window as any).__FP__;
    F.setHpFrac(0.5);
    F.hurt(5);
  });
  await expect(page.locator('.screen.signature')).toBeVisible();
  await expect.poll(async () => (await fp<any>(page, 'sig'))?.phase, { timeout: 5_000 }).toBe('input');
}

export async function signatureClosed(page: Page): Promise<any> {
  await expect(page.locator('.screen.signature')).toHaveCount(0, { timeout: 10_000 });
  return fp<any>(page, 'state');
}
