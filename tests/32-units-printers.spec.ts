import { test, expect, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning, draft, screenshot } from './helpers/app';

const open = async (page: Page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};
const setUnits = async (page: Page, unit: string) => {
  await page.click('#print-settings-btn');
  await page.selectOption('#display-units', unit);
  await page.click('#print-settings-save');
};
const type = async (page: Page, box: string, value: string) => {
  await page.fill(box, value);
  await page.press(box, 'Tab');
};
const box = async (page: Page) => {
  const { x, y, width, height } = (await draft(page)).elements[0];
  return { x, y, width, height };
};

test.describe('Position and size in real units', () => {
  test('millimetres, then inches, without moving anything', async ({ page }) => {
    await open(page);
    await page.click('#add-qr');
    await type(page, '#prop-x', '2.5');
    await type(page, '#prop-y', '3');
    await type(page, '#prop-width', '12.7');
    await type(page, '#prop-height', '12.7');
    const placed = await box(page);
    expect(placed.x).toBeCloseTo(20, 6); // 8 pixels to the millimetre
    expect(placed.width).toBeCloseTo(101.6, 6);

    await setUnits(page, 'in');
    await expect(page.locator('#prop-width')).toHaveValue('0.5');
    await expect(page.locator('#prop-x')).toHaveValue('0.098');
    await expect(page.locator('#prop-units')).toHaveText('inches');
    // Every digit fits its box
    expect(await page.$$eval('.lf-length', all => all.map((el: any) => el.scrollWidth <= el.clientWidth))).toEqual([true, true, true, true]);
    await screenshot(page, '32-units', 1, 'inches');
    // Showing them in inches must not round what is stored
    expect(await box(page)).toEqual(placed);

    await type(page, '#prop-x', '0.25');
    expect((await box(page)).x).toBeCloseTo(50.8, 6);
    await setUnits(page, 'mm');
    await expect(page.locator('#prop-x')).toHaveValue('6.35');
  });

  test('a mistyped size is put back, a tiny one is raised, and it can be undone', async ({ page }) => {
    await open(page);
    await page.click('#add-qr');
    const before = await box(page);
    const shown = await page.inputValue('#prop-width');
    await type(page, '#prop-width', '');
    await expect(page.locator('#prop-width')).toHaveValue(shown);
    expect(await box(page)).toEqual(before);
    await type(page, '#prop-width', '0.1');
    await expect(page.locator('#prop-width')).toHaveValue('1.25');
    await page.click('#undo-btn');
    expect(await box(page)).toEqual(before);
  });

  test('a 4x6 label can be filled to its full height', async ({ page }) => {
    await open(page);
    await page.click('#add-qr');
    await type(page, '#prop-height', '152.4');
    expect((await box(page)).height).toBeCloseTo(1219.2, 6);
  });

  test('the phone editor uses them too', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await page.click('#mobile-add-qr');
    if (!await page.locator('#mobile-prop-x').count()) await page.click('#mobile-edit-btn, #mobile-props-btn');
    await expect(page.locator('#mobile-props-panel')).toContainText('Position & Size (mm)');
    await type(page, '#mobile-prop-x', '5');
    expect((await box(page)).x).toBeCloseTo(40, 6);
    await type(page, '#mobile-prop-x', '');
    await expect(page.locator('#mobile-prop-x')).toHaveValue('5');
  });
});

test.describe('Which printers work', () => {
  test('lists every built-in printer, and marks only reported ones', async ({ page }) => {
    await open(page);
    await page.click('#info-btn');
    await page.click('#info-printers');
    const { printers, reports } = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/web/printers.json'), 'utf-8'));
    await expect(page.locator('#printers-list li')).toHaveCount(printers.length);
    await expect(page.locator('.printer-confirmed')).toHaveCount(reports.length);
    await expect(page.locator('#printers-list li', { hasText: 'Q485 over Bluetooth' })).toContainText('M102');
    await expect(page.locator('#printers-report')).toHaveAttribute('href', /issues\/new\?title=Printer\+report%3A\+.*works/);
    await screenshot(page, '32-units', 2, 'printers');
    await page.click('#printers-close');
    await expect(page.locator('#printers-dialog')).toBeHidden();
  });

  test('every report names a printer the app has, and says where it came from', () => {
    const { printers, reports } = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/web/printers.json'), 'utf-8'));
    const ids = printers.map((p: any) => p.id);
    for (const report of reports) {
      expect(ids).toContain(report.printer);
      expect(['Bluetooth', 'USB']).toContain(report.connection);
      expect(report.model).toBeTruthy();
      expect(report.link).toMatch(/^https:\/\/github\.com\/cypher2001\/LabelForge\/(issues|pull)\/\d+$/);
    }
  });
});
