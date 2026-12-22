import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning } from './helpers/app';

const WEB = path.join(__dirname, '..', 'src', 'web');
const read = (file: string) => fs.readFileSync(path.join(WEB, file), 'utf-8');

const precache = () => {
  const list = read('sw.js').match(/const PRECACHE = \[([\s\S]*?)\n\];/)![1];
  return [...list.matchAll(/^ {2}'([^']+)'/gm)].map(m => m[1]);
};

test.describe('Offline', () => {
  test('the offline list matches what the app loads', () => {
    const html = read('index.html');
    const wanted = new Set<string>();
    const follow = (url: string) => {
      if (wanted.has(url)) return;
      wanted.add(url);
      const file = url.split('?')[0];
      for (const m of read(file).matchAll(/from\s+'(\.{1,2}\/[^']+)'/g)) {
        follow(path.posix.join(path.posix.dirname(file), m[1]));
      }
    };
    follow(html.match(/src="(app\.js\?v=\d+)"/)![1]);
    for (const m of html.matchAll(/["'](?:\.\/)?(vendor\/[^"']+)["']/g)) wanted.add(m[1]);
    // The PDF reader fetches its decoders by name, from the folder it is in
    const pdf = path.posix.dirname(html.match(/workerSrc = '([^']+)'/)![1]);
    for (const f of fs.readdirSync(path.join(WEB, pdf))) if (f.endsWith('.wasm')) wanted.add(`${pdf}/${f}`);

    const listed = precache();
    expect(listed.filter(f => !f.startsWith('vendor/fonts/') && !/^(manifest|icons\/)/.test(f)).sort())
      .toEqual([...wanted].sort());
    for (const file of listed) {
      expect(fs.existsSync(path.join(WEB, file.split('?')[0])), `${file} is missing`).toBe(true);
    }
  });

  test('every font file exists, and nothing is loaded from another site', () => {
    const css = read('vendor/fonts.css');
    for (const m of css.matchAll(/url\(([^)]+)\)/g)) {
      expect(fs.existsSync(path.join(WEB, 'vendor', m[1])), m[1]).toBe(true);
    }
    expect(read('index.html')).not.toMatch(/(?:src|from|workerSrc =)\s*=?\s*["']https?:/);
    expect(read('index.html')).not.toMatch(/<link[^>]+rel="stylesheet"[^>]+https?:|<link[^>]+https?:[^>]+rel="stylesheet"/);
  });

  test('works with the network gone, and picks up where you left off', async ({ page, context }) => {
    const outside: string[] = [];
    page.on('request', r => { if (/^https?:\/\/(?!localhost|127\.0\.0\.1)/.test(r.url())) outside.push(r.url()); });
    await page.goto('/?pwa', { waitUntil: 'networkidle' });
    await waitForAppReady(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 20_000 }).toBe(true);
    await dismissCompatibilityWarning(page);
    await dismissInfoDialog(page);
    await page.click('#add-qr');
    await page.waitForTimeout(1000);

    await context.setOffline(true);
    expect(await page.evaluate(() => fetch('/nothing-here').then(() => 'online', () => 'offline'))).toBe('offline');
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.reload();
    await waitForAppReady(page);
    await expect(page.locator('#status-message')).toHaveText('Picked up where you left off');
    await dismissCompatibilityWarning(page);

    // Barcodes, fonts, styles and the printer list all came from the kept copy
    await page.click('#add-barcode');
    expect(await page.locator('#printer-model option').count()).toBeGreaterThan(10);
    expect(await page.evaluate(async () => {
      await document.fonts.load('16px Oswald');
      return [typeof (window as any).JsBarcode, typeof (window as any).QRCode, typeof (window as any).jspdf,
        typeof (window as any).pdfjsLib, document.fonts.check('16px Oswald')];
    })).toEqual(['function', 'object', 'object', 'object', true]);
    expect(errors).toEqual([]);
    expect(outside).toEqual([]);
  });

  test('a new version online is shown at once, and does not spoil the kept copy', async ({ page, context }) => {
    await page.goto('/?pwa', { waitUntil: 'networkidle' });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 20_000 }).toBe(true);
    const app = read('index.html').match(/app\.js\?v=\d+/)![0];
    const kept = () => page.evaluate(async () => {
      const name = (await caches.keys()).find(n => n.startsWith('labelforge-'))!;
      return (await (await caches.open(name)).match('./'))!.text();
    });

    const newer = read('index.html').replace(app, 'app.js?v=99999').replace('<title>', '<title>NEW ');
    await context.route(/\/(\?pwa)?$/, route => route.fulfill({ contentType: 'text/html', body: newer }));
    await page.reload();
    expect(await page.title()).toMatch(/^NEW /);
    await page.waitForTimeout(500);
    expect(await kept()).toContain(app);
    expect(await kept()).not.toContain('99999');
  });

  test('the Install button shows only when the browser offers it', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await waitForAppReady(page);
    await dismissCompatibilityWarning(page);
    await dismissInfoDialog(page);
    await expect(page.locator('#install-btn')).toBeHidden();
    await page.evaluate(() => {
      const e: any = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = () => { (window as any).__asked = true; };
      window.dispatchEvent(e);
    });
    await page.click('#install-btn');
    expect(await page.evaluate(() => (window as any).__asked)).toBe(true);
    await expect(page.locator('#install-btn')).toBeHidden();
  });
});
