import { test, expect, Page } from '@playwright/test';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning } from './helpers/app';

/** Everything written on the canvases since the last call */
const written = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as any).__text.splice(0));

const enter = async (page: Page, data: string) => {
  await written(page);
  await page.fill('#prop-barcode-data', data);
  await page.waitForTimeout(500);
  return written(page);
};

test.describe('UPC-A', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const log: string[] = (window as any).__text = [];
      const original = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text: string, ...rest: any[]) {
        log.push(String(text));
        return (original as any).call(this, text, ...rest);
      };
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    await waitForAppReady(page);
    await dismissCompatibilityWarning(page);
    await dismissInfoDialog(page);
    await page.click('#add-barcode');
    await page.selectOption('#prop-barcode-format', { label: 'UPC-A' });
  });

  test('a full number is drawn, and the format is kept', async ({ page }) => {
    expect(await enter(page, '036000291452')).toContain('036000291452');
    await expect(page.locator('#prop-barcode-data')).not.toHaveClass(/border-red-300/);

    await page.waitForTimeout(700);
    await page.reload({ waitUntil: 'networkidle' });
    await waitForAppReady(page);
    await dismissCompatibilityWarning(page);
    const box = (await page.locator('#preview-canvas').boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('#prop-barcode-format')).toHaveValue('UPC');
  });

  test('with 11 digits the check digit is added, in the bars and below them', async ({ page }) => {
    expect(await enter(page, '03600029145')).toContain('036000291452');
    await expect(page.locator('#prop-barcode-data')).not.toHaveClass(/border-red-300/);
  });

  test('a wrong number says so instead of loading forever', async ({ page }) => {
    for (const bad of ['036000291453', '12345', 'ABC']) {
      const text = await enter(page, bad);
      expect(text, bad).toContain('Not a valid UPC-A');
      expect(text, bad).not.toContain('Loading...');
      await expect(page.locator('#prop-barcode-data')).toHaveClass(/border-red-300/);
    }
  });

  test('a field is not treated as a mistake', async ({ page }) => {
    expect(await enter(page, '{{UPC}}')).toContain('{{UPC}}');
    await expect(page.locator('#prop-barcode-data')).not.toHaveClass(/border-red-300/);
  });
});
