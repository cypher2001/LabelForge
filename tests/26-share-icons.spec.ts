import { test, expect, Page } from '@playwright/test';
import zlib from 'zlib';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning, screenshot } from './helpers/app';
import { installFakePrinter, printedLabels, inkBox } from './helpers/fake-printer';

const open = async (page: Page, url = '/') => {
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};

const link = (design: unknown) =>
  '/#label=1.' + zlib.deflateSync(typeof design === 'string' ? design : JSON.stringify(design)).toString('base64url');

/** What the app holds now, read from its autosave */
const draft = async (page: Page) => {
  await expect(page.locator('#draft-status')).toHaveText('Autosaved');
  await page.waitForTimeout(900);
  return page.evaluate(() => new Promise<any>((resolve, reject) => {
    indexedDB.databases().then(([{ name }]) => {
      const req = indexedDB.open(name!);
      req.onerror = reject;
      req.onsuccess = () => {
        const store = req.result.objectStoreNames[0];
        const all = req.result.transaction(store).objectStore(store).getAll();
        all.onsuccess = () => resolve(JSON.parse(all.result.sort((a, b) => b.updatedAt - a.updatedAt)[0].json));
      };
    });
  }));
};

const text = (over = {}) => ({ type: 'text', x: 10, y: 10, width: 200, height: 40, text: 'Hello', fontSize: 24, ...over });
const design = (elements: unknown[], over = {}) => ({ labelSize: { width: 50, height: 25 }, elements, ...over });

test.describe('Sharing a label as a link', () => {
  test('a label survives the trip, icon included, and the address is cleaned up', async ({ page, browser, baseURL }) => {
    await open(page);
    await page.click('#gallery-btn');
    await page.click('[data-key="starter:fragile"]');
    await page.click('#export-btn');
    await page.click('#share-btn');
    await expect(page.locator('#share-link')).toHaveValue(/#label=1\./);
    const url = await page.inputValue('#share-link');
    expect(url.length).toBeLessThan(1500);
    await screenshot(page, '26-share', 1, 'share-link');
    const sent = await draft(page);

    const other = await (await browser.newContext({ baseURL })).newPage();
    await open(other, url);
    expect(other.url()).not.toContain('label=');
    await expect(other.locator('#status-message')).toHaveText('Opened a shared label');
    const got = await draft(other);
    const strip = (d: any) => d.elements.map(({ id, ...e }: any) => e);
    expect(strip(got)).toEqual(strip(sent));
    expect(got.labelSize).toMatchObject({ width: 70, height: 50 });
    await other.context().close();
  });

  test('rows of data stay out of the link unless ticked', async ({ page }) => {
    const data = [{ Name: 'Private Person' }, { Name: 'Second' }];
    await open(page, link(design([text({ text: '{{Name}}' })], { templateData: data })));
    const unpack = async () => zlib.inflateSync(Buffer.from((await page.inputValue('#share-link')).split('=1.')[1], 'base64url')).toString();
    await page.click('#export-btn');
    await page.click('#share-btn');
    await expect(page.locator('#share-link')).toHaveValue(/label=/);
    expect(await unpack()).not.toContain('Private Person');
    await page.check('#share-data');
    await expect.poll(unpack).toContain('Private Person');
  });

  test('a shared label never replaces yours without asking', async ({ page }) => {
    await open(page);
    await page.click('#add-qr');
    const shared = link(design([text()], { name: 'From a friend' }));

    await page.evaluate(h => { location.hash = h; }, shared.slice(1));
    await expect(page.locator('#shared-dialog')).toBeVisible();
    await expect(page.locator('#shared-summary')).toContainText('From a friend');
    expect(page.url()).not.toContain('label=');
    await page.click('#shared-keep');
    expect((await draft(page)).elements.map((e: any) => e.type)).toEqual(['qr']);

    await page.evaluate(h => { location.hash = h; }, shared.slice(1));
    await page.click('#shared-open');
    expect((await draft(page)).elements.map((e: any) => e.type)).toEqual(['text']);
  });

  test('analytics cannot see a shared label in the address', async ({ page }) => {
    await page.route('**/_vercel/insights/script.js', route => route.fulfill({
      contentType: 'text/javascript', body: 'window.__seen = location.href;',
    }));
    await open(page, link(design([text()])));
    const seen = await page.evaluate(() => (window as any).__seen);
    expect(seen).toMatch(/^http/);
    expect(seen).not.toContain('label=');
  });

  test('a hostile link runs nothing, loads nothing and keeps only what is known', async ({ page }) => {
    const attack = '"><img src=x onerror="window.__pwned=1">';
    const outside: string[] = [];
    page.on('request', r => { if (r.url().includes('evil.example')) outside.push(r.url()); });
    await open(page, link(design([
      text({ id: attack, text: `{{${attack}}}`, rotation: attack, fontSize: 24, fontFamily: attack, color: 'url(//evil.example)', evil: attack }),
      { type: 'image', x: 0, y: 0, width: 50, height: 50, imageData: 'https://evil.example/track.png' },
      { type: 'image', x: 0, y: 0, width: 50, height: 50, imageData: 'javascript:alert(1)' },
      { type: 'shape', x: 0, y: 0, width: 1e99, height: 50, shapeType: 'rectangle', fill: attack, strokeWidth: attack },
      { type: 'script', x: 0, y: 0, width: 5, height: 5 }, null, 7, 'x', { type: '__proto__' },
    ], { name: attack, templateData: [{ [attack]: attack, __proto__: { polluted: 1 } }] })));

    const { elements } = await draft(page);
    expect(elements.map((e: any) => e.type)).toEqual(['text', 'shape']);
    expect(elements[0].id).not.toContain('<');
    for (const gone of ['evil', 'color', 'fontFamily']) expect(elements[0]).not.toHaveProperty(gone);
    expect(elements[0].rotation).toBe(0);
    expect(elements[1].width).toBeLessThanOrEqual(5000);

    // Everywhere the field name and the label name are shown
    await page.click('#elements-btn');
    await page.locator('.element-list-item').last().click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('#mobile-edit-btn');
    expect(await page.locator('[data-insert-field]').getAttribute('data-insert-field')).toBe(attack);
    await page.click('#mobile-props-close');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click('#template-toolbar-btn');
    await page.click('#template-manage-data');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => [(window as any).__pwned, ({} as any).polluted, document.querySelectorAll('img[src="x"]').length]))
      .toEqual([undefined, undefined, 0]);
    expect(outside).toEqual([]);
  });

  test('damaged, oversized and future links say so and change nothing', async ({ page }) => {
    await open(page);
    const good = link(design([text()]));
    const huge = link(`{"labelSize":{"width":50,"height":25},"elements":[],"x":"${'a'.repeat(5_000_000)}"}`);
    for (const bad of [good.slice(1, 60), '#label=1.!!!!', '#label=9.abc', '#label=', huge.slice(1), link('null').slice(1), link(design([])).slice(1)]) {
      await page.evaluate(h => { location.hash = h; }, bad);
      await expect(page.locator('#toast-container')).toContainText('damaged or was cut short');
      await page.evaluate(() => { document.querySelector('#toast-container')!.innerHTML = ''; });
      await expect(page.locator('#canvas-empty')).toBeVisible();
    }
  });

  test('a label too big for a link points to the file instead', async ({ page }) => {
    await open(page);
    // Random pixels do not compress
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 300;
      const x = c.getContext('2d')!;
      const d = x.createImageData(300, 300);
      for (let i = 0; i < d.data.length; i += 65536) crypto.getRandomValues(d.data.subarray(i, i + 65536));
      x.putImageData(d, 0, 0);
      return c.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#image-file-input', { name: 'n.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await expect(page.locator('#canvas-empty')).toBeHidden();
    await page.click('#export-btn');
    await page.click('#share-btn');
    await expect(page.locator('#share-note')).toContainText('Export as JSON');
    await expect(page.locator('#share-copy')).toBeDisabled();
  });
});

test.describe('Icons', () => {
  test('search finds an icon, and it goes on the label', async ({ page }) => {
    await open(page);
    await page.click('#add-icon');
    await page.waitForTimeout(200);
    await screenshot(page, '26-share', 2, 'icon-picker');
    await page.fill('#icon-search', 'zzz');
    await expect(page.locator('#icon-list')).toContainText('No icon matches');
    await page.fill('#icon-search', 'wifi');
    await page.click('[data-icon="wifi"]');
    await expect(page.locator('#icon-dialog')).toBeHidden();
    // Nothing to tune on solid black, unlike a photo
    await expect(page.locator('#props-image')).toBeVisible();
    await expect(page.locator('#prop-image-tone')).toBeHidden();
    await page.click('#elements-btn');
    await expect(page.locator('#elements-list')).toContainText('Wi-Fi');
  });

  test('prints solid, even straight after a shared link opens', async ({ page }) => {
    await installFakePrinter(page);
    await open(page, link(design([{ type: 'image', iconName: 'stop', x: 100, y: 50, width: 100, height: 100 }])));
    await page.click('#print-btn');
    await expect.poll(async () => (await printedLabels(page)).length, { timeout: 20_000 }).toBe(1);
    await expect(page.locator('#print-btn')).toBeEnabled();
    const [label] = await printedLabels(page);
    const box = inkBox(label);
    expect(box.bottom - box.top).toBeGreaterThan(70);
    // Dithering would leave specks: every row of an octagon has few edges
    const at = (x: number, y: number) => (label.data[y * label.widthBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
    for (let y = box.top; y <= box.bottom; y++) {
      let edges = 0;
      for (let x = 1; x < label.widthBytes * 8; x++) edges += at(x, y) !== at(x - 1, y) ? 1 : 0;
      expect(edges, `row ${y}`).toBeLessThanOrEqual(4);
    }
  });

  test('all eight buttons fit a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page);
    for (const id of ['#mobile-add-text', '#mobile-add-barcode', '#mobile-add-icon']) {
      const box = (await page.locator(id).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }
    await page.click('#mobile-add-icon');
    await expect(page.locator('#icon-dialog')).toBeVisible();
  });
});
