#!/usr/bin/env node
/**
 * Renders the dev-only skin contact sheet (tools/skin-sheet.html) in a real
 * browser and writes docs/skins-comparison.png.
 *
 *   node scripts/capture-skins.mjs [--parts <dir>]
 *
 * Starts its own Vite dev server on port 5191 (never 5173/5180), waits for
 * the sheet to finish painting, prints its clipping report as JSON and exits
 * non-zero if any frame is clipped, empty, or failed to paint.
 * `--parts <dir>` additionally writes one zoomable PNG per band member.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 5191;
const OUT = join(ROOT, 'docs', 'skins-comparison.png');
const partsAt = process.argv.indexOf('--parts');
const PARTS = partsAt > 0 && process.argv[partsAt + 1] ? resolve(process.argv[partsAt + 1]) : null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  for (let attempt = 1; ; attempt++) {
    try {
      return await chromium.launch();
    } catch (err) {
      // The browser download may still be in flight on a fresh checkout.
      if (attempt >= 6 || !/Executable doesn't exist/.test(String(err))) throw err;
      console.error(`chromium not installed yet, retrying in 20s (${attempt}/5)`);
      await sleep(20000);
    }
  }
}

let server;
let browser;
let code = 1;
try {
  server = await createServer({
    root: ROOT,
    logLevel: 'error',
    server: { port: PORT, strictPort: true, host: '127.0.0.1', open: false },
  });
  await server.listen();
  browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.goto(`http://127.0.0.1:${PORT}/tools/skin-sheet.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__SHEET__ && window.__SHEET__.ready === true, null, { timeout: 60000 });
  const sheet = await page.evaluate(() => window.__SHEET__);
  const errors = [...sheet.errors, ...pageErrors];

  mkdirSync(dirname(OUT), { recursive: true });
  await page.locator('#sheet').screenshot({ path: OUT });
  if (PARTS) {
    mkdirSync(PARTS, { recursive: true });
    const box = await page.locator('#sheet').boundingBox();
    for (const [member, b] of Object.entries(sheet.blocks)) {
      await page.screenshot({
        path: join(PARTS, `skins-${member}.png`),
        fullPage: true,
        clip: { x: box.x + b.x, y: box.y + b.y, width: b.w, height: b.h },
      });
    }
  }

  const result = { frame: sheet.frame, clipped: sheet.clipped, empty: sheet.empty, errors, image: OUT };
  console.log(JSON.stringify(result, null, 2));
  code = sheet.clipped.length || sheet.empty.length || errors.length ? 1 : 0;
} catch (err) {
  console.error(err);
  code = 1;
} finally {
  await browser?.close().catch(() => {});
  await server?.close().catch(() => {});
}
process.exit(code);
