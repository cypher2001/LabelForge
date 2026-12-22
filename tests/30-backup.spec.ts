import { test, expect, Page, Browser } from '@playwright/test';
import fs from 'fs';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning, draft, screenshot } from './helpers/app';

const ready = async (page: Page) => {
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};
const open = async (page: Page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await ready(page);
};
const elsewhere = async (browser: Browser, baseURL?: string) => (await browser.newContext({ baseURL })).newPage();

const text = (over = {}) => ({ type: 'text', id: 'a', zone: 0, x: 10, y: 10, width: 200, height: 40, rotation: 0, text: 'Hello', fontSize: 24, ...over });
const label = (words: string, over = {}) => ({ labelSize: { width: 50, height: 25 }, elements: [text({ text: words })], savedAt: 1700000000000, ...over });
const stored = (page: Page, key: string) => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
const put = (page: Page, values: Record<string, unknown>) => page.evaluate((all) => {
  for (const [key, value] of Object.entries(all)) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
}, values);

const backUp = async (page: Page) => {
  const download = page.waitForEvent('download');
  await page.click('#export-btn');
  await page.click('#backup-btn');
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^labelforge-backup-\d{4}-\d\d-\d\d\.json$/);
  return fs.readFileSync(await file.path());
};
const choose = async (page: Page, contents: Buffer | string) => {
  await page.click('#load-btn');
  await page.setInputFiles('#import-file-input', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(contents) });
};
const finish = async (page: Page) => {
  await page.click('#restore-start');
  await expect(page.locator('#restore-title')).toHaveText('Backup restored');
  const said = await page.locator('#restore-summary').textContent();
  await Promise.all([page.waitForEvent('load'), page.click('#restore-cancel')]);
  await ready(page);
  return said;
};

test('everything moves to another computer', async ({ page, browser, baseURL }) => {
  await open(page);
  const rich = {
    labelSize: { width: 40, height: 40, round: true },
    savedAt: 1700000000000,
    isTemplate: true,
    templateFields: ['SN'],
    // Longer than a shared link may carry, which a backup must not cut
    templateData: Array.from({ length: 2500 }, (_, i) => ({ SN: String(i) })),
    elements: [
      text({ text: `{{SN}} ${'x'.repeat(4000)}`, fontFamily: 'Fira Code (Beta), monospace', autoScale: true, groupId: 'g1' }),
      { type: 'qr', id: 'b', zone: 0, x: 1, y: 2, width: 90, height: 90, rotation: 45, qrData: 'BEGIN:VCARD\nN:;A\nEND:VCARD', groupId: 'g1' },
      { type: 'barcode', id: 'c', zone: 0, x: 1, y: 2, width: 90, height: 40, rotation: 0, barcodeData: '036000291452', barcodeFormat: 'UPC', showText: true, textFontSize: 12, textBold: false },
      { type: 'shape', id: 'd', zone: 0, x: 1, y: 2, width: 90, height: 40, rotation: 0, shapeType: 'ellipse', fill: 'dither-25', stroke: 'black', strokeWidth: 3, cornerRadius: 0 },
      { type: 'image', id: 'e', zone: 0, x: 1, y: 2, width: 10, height: 10, rotation: 0, imageData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', naturalWidth: 1, naturalHeight: 1, lockAspectRatio: true, dither: 'atkinson', brightness: 5, contrast: -5 },
    ],
  };
  const printer = { id: 'mine', name: 'My printer', group: 'Custom Printers', description: '', protocol: 'm110', widthBytes: 48, dpi: 203, alignment: 'center', rotated: false, tape: false, tapeWidths: null, defaultTapeWidth: null, namePatterns: ['XY1'], labelPresets: 'm-series', builtin: false };
  const values = {
    phomymo_designs: { 'Rich <b>one</b>': rich, 'Roll of four': label('up', { multiLabel: { enabled: true, labelWidth: 10, labelHeight: 20, labelsAcross: 4, gapMm: 2, cloneMode: false } }) },
    phomymo_custom_printers: [printer],
    phomymo_multi_label_presets: { Rings: { labelWidth: 12, labelHeight: 18, labelsAcross: 3, gapMm: 1.5 } },
    phomymo_print_settings: { density: 3, copies: 2, feed: 16, printerModel: 'mine', units: 'in', offsetX: 1.5, offsetY: -0.5 },
    phomymo_device_models: { 'XY1-123': 'mine' },
    phomymo_series: { config: { SN: { mode: 'number', start: 1, step: 2, pad: 4, prefix: 'A', suffix: '', value: '' } }, memory: { SN: { last: 99, next: 101, updatedAt: 1700000000000 } } },
    phomymo_theme: 'dark',
    phomymo_colorway: 'ocean',
  };
  await put(page, values);
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await page.click('#gallery-btn');
  await page.click('[data-key="starter:fragile"]'); // on screen, never saved
  await draft(page);
  const file = await backUp(page);

  const other = await elsewhere(browser, baseURL);
  await open(other);
  await choose(other, file);
  await expect(other.locator('#restore-summary')).toContainText('Holds 3 labels, 1 printer you set up, 1 roll preset, your numbering.');
  await expect(other.locator('#restore-settings')).toBeChecked();
  await screenshot(other, '30-backup', 1, 'restore');
  expect(await finish(other)).toContain('Added 3 labels');

  const strip = (d: any) => {
    const groups: string[] = [];
    return { ...d, elements: d.elements.map(({ id, groupId, ...e }: any) => {
      if (groupId && !groups.includes(groupId)) groups.push(groupId);
      return { ...e, group: groupId && groups.indexOf(groupId) };
    }) };
  };
  const got = await stored(other, 'phomymo_designs');
  expect(Object.keys(got).sort()).toEqual(['Rich <b>one</b>', 'Roll of four', 'Unsaved label']);
  for (const [name, before] of Object.entries(values.phomymo_designs)) expect(strip(got[name])).toEqual(strip(before));
  for (const key of ['phomymo_custom_printers', 'phomymo_multi_label_presets', 'phomymo_print_settings', 'phomymo_device_models', 'phomymo_series']) {
    expect(await stored(other, key)).toEqual((values as any)[key]);
  }
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(other.locator('html')).toHaveAttribute('data-colorway', 'ocean');

  // Names are shown as typed, not as markup
  await other.click('#load-btn');
  await expect(other.locator('.design-item', { hasText: 'Rich <b>one</b>' })).toHaveCount(1);
  await screenshot(other, '30-backup', 2, 'load');
  await other.locator('.design-item', { hasText: 'Rich <b>one</b>' }).click();
  expect((await draft(other)).elements).toHaveLength(5);
  await other.context().close();
});

test('restoring never replaces a label, and never takes numbering back', async ({ page }) => {
  await open(page);
  await put(page, {
    phomymo_designs: { Same: label('same'), Changed: label('new wording') },
    phomymo_print_settings: { density: 7 },
    phomymo_series: { config: {}, memory: { SN: { last: 50, next: 51, updatedAt: 1800000000000 }, Old: { last: 1, next: 2, updatedAt: 1500000000000 } } },
  });
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  const backup = {
    app: 'LabelForge', kind: 'backup', version: 1, createdAt: '2026-01-02T03:04:05Z',
    designs: { Same: label('same', { savedAt: 1 }), Changed: label('old wording'), Extra: label('extra') },
    printSettings: { density: 2 },
    series: { config: {}, memory: { SN: { last: 10, next: 11, updatedAt: 1700000000000 }, Old: { last: 8, next: 9, updatedAt: 1700000000000 } } },
  };
  await choose(page, JSON.stringify(backup));
  await expect(page.locator('#restore-settings')).not.toBeChecked(); // there are settings here already
  expect(await finish(page)).toContain('Added 2 labels');

  const designs = await stored(page, 'phomymo_designs');
  expect(Object.fromEntries(Object.entries<any>(designs).map(([name, d]) => [name, d.elements[0].text])))
    .toEqual({ Same: 'same', Changed: 'new wording', 'Changed (restored)': 'old wording', Extra: 'extra' });
  expect((await stored(page, 'phomymo_print_settings')).density).toBe(7);
  const { memory } = await stored(page, 'phomymo_series');
  expect([memory.SN.next, memory.Old.next]).toEqual([51, 9]);

  // A second time there is nothing left to add
  await choose(page, JSON.stringify(backup));
  expect(await finish(page)).toBe('You already had every label in it.');
  expect(Object.keys(await stored(page, 'phomymo_designs'))).toHaveLength(4);
});

test('a backup that does not fit changes nothing', async ({ page }) => {
  await open(page);
  await put(page, { phomymo_designs: { Mine: label('mine') } });
  const backup = {
    app: 'LabelForge', kind: 'backup', version: 1,
    designs: { Huge: label('x', { templateData: Array.from({ length: 700 }, () => ({ A: 'y'.repeat(9000) })) }) },
    presets: { P: { labelWidth: 12, labelHeight: 18, labelsAcross: 3, gapMm: 1 } },
  };
  await choose(page, JSON.stringify(backup));
  await page.click('#restore-start');
  await expect(page.locator('#toast-container')).toContainText('Nothing was changed');
  expect(await stored(page, 'phomymo_designs')).toEqual({ Mine: label('mine') });
  expect(await stored(page, 'phomymo_multi_label_presets')).toBeNull();
});

test('damaged and foreign files are turned away or cleaned', async ({ page }) => {
  await open(page);
  const toast = page.locator('#toast-container');
  await choose(page, 'not json');
  await expect(toast).toContainText('is not a LabelForge file');
  await page.click('#load-cancel');
  await choose(page, '{"elements":[],"labelSize":{"width":10,"height":10}}');
  await expect(toast).toContainText('There is no label in backup.json');
  await page.click('#load-cancel');
  await choose(page, '{"app":"LabelForge","kind":"backup","version":9}');
  await expect(toast).toContainText('needs a newer version');

  await choose(page, JSON.stringify({
    app: 'LabelForge', kind: 'backup', version: 1,
    designs: { '<img src=x onerror=window.hit=1>': label('ok'), Broken: { elements: 3 }, 'Half good': label('x', { elements: [text(), { type: 'script' }] }) },
    printers: [{ id: 'x"><img src=x onerror=window.hit=1>', name: 'bad', protocol: 'm110' }, { id: 'ok', name: '<img src=x onerror=window.hit=1>', protocol: 'm110', namePatterns: [] }],
    printSettings: { density: 99, units: 'miles', copies: 3 },
  }));
  await expect(page.locator('#restore-summary')).toContainText('3 damaged parts will be left out');
  await page.check('#restore-settings');
  await finish(page);
  expect(await stored(page, 'phomymo_print_settings')).toEqual({ copies: 3 });
  await page.click('#load-btn');
  await expect(page.locator('.design-item')).toHaveCount(2);
  await page.click('#load-cancel');
  await page.click('#print-settings-btn');
  await page.click('#manage-printers-btn');
  await expect(page.locator('#printer-defs-list')).toContainText('<img src=x');
  expect(await page.evaluate(() => (window as any).hit)).toBeUndefined();
});
