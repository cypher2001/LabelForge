import { test, expect, Page } from '@playwright/test';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning } from './helpers/app';
import { installFakePrinter, printedLabels, inkBox } from './helpers/fake-printer';

const open = async (page: Page, name = 'M110') => {
  await installFakePrinter(page, name);
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};

const printed = async (page: Page, n: number) => {
  await expect.poll(async () => (await printedLabels(page)).length, { timeout: 20_000 }).toBe(n);
  await expect.poll(async () => {
    const { widthBytes, rows, data } = (await printedLabels(page))[n - 1];
    return data.length >= widthBytes * rows;
  }, { timeout: 20_000 }).toBe(true);
  await expect(page.locator('#print-btn')).toBeEnabled();
  return inkBox((await printedLabels(page))[n - 1]);
};

const setPosition = async (page: Page, x: string, y: string) => {
  await page.click('#print-settings-btn');
  await page.fill('#print-offset-x', x);
  await page.fill('#print-offset-y', y);
  await page.click('#print-settings-save');
};

test.describe('Print position', () => {
  test('moving a raster keeps its size, and what leaves an edge does not come back', async ({ page }) => {
    await page.goto('/');
    const failures = await page.evaluate(async () => {
      const { shiftRaster } = await import('/print-offset.js?v=1' as string);
      const widthBytes = 4, heightLines = 20;
      const data = new Uint8Array(widthBytes * heightLines).map((_, i) => (i * 73 + 41) & 255);
      const bit = (d: Uint8Array, x: number, y: number) =>
        x < 0 || y < 0 || x >= 32 || y >= 20 ? 0 : (d[y * 4 + (x >> 3)] >> (7 - (x & 7))) & 1;
      const bad: string[] = [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [8, 0], [-8, 3], [13, -5], [-13, 7], [40, 0], [-40, 0], [0, 25], [0, -25]]) {
        const out = shiftRaster({ data, widthBytes, heightLines }, dx, dy);
        if (out.data.length !== data.length || out.widthBytes !== 4 || out.heightLines !== 20) bad.push(`size ${dx},${dy}`);
        for (let y = 0; y < 20; y++) for (let x = 0; x < 32; x++) {
          if (bit(out.data, x, y) !== bit(data, x - dx, y - dy)) { bad.push(`${dx},${dy} at ${x},${y}`); x = 32; y = 20; }
        }
      }
      return bad;
    });
    expect(failures).toEqual([]);
  });

  // M110 centres the label on a wide head, M02 Pro prints 300 dpi, D30 feeds it sideways
  for (const [name, dots] of [['M110', 8], ['M02 Pro', 8 * 300 / 203], ['D30', 8]] as const) {
    test(`a saved position moves what ${name} prints, and survives a reload`, async ({ page }) => {
      await open(page, name);
      await page.click('#add-qr');
      await page.click('#print-btn');
      const before = await printed(page, 1);

      await setPosition(page, '2', '-1');
      await page.click('#print-btn');
      const after = await printed(page, 2);

      const moved = [after.left - before.left, after.right - before.right, after.top - before.top, after.bottom - before.bottom];
      const right = Math.round(2 * dots), up = -Math.round(dots);
      // D30 turns the label by a quarter, so its rows and columns swap
      expect(moved).toEqual(name === 'D30' ? [-up, -up, right, right] : [right, right, up, up]);

      await page.reload({ waitUntil: 'networkidle' });
      await page.click('#print-settings-btn');
      await expect(page.locator('#print-offset-x')).toHaveValue('2');
      await expect(page.locator('#print-offset-y')).toHaveValue('-1');
    });
  }

  test('switching units and back does not drift, and Reset clears it', async ({ page }) => {
    await open(page);
    await setPosition(page, '1.3', '0');
    await page.click('#print-settings-btn');
    await page.selectOption('#display-units', 'in');
    await expect(page.locator('#print-offset-x')).toHaveValue('0.05');
    await expect(page.locator('.offset-unit').first()).toHaveText('in');
    await page.click('#print-settings-save');
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('phomymo_print_settings')!).offsetX);
    expect(await saved()).toBe(1.3);

    await page.click('#print-settings-btn');
    await page.click('#print-settings-reset');
    await expect(page.locator('#print-offset-x')).toHaveValue('0');
    await page.click('#print-settings-save');
    expect(await saved()).toBe(0);
  });

  test('the test frame sits 2 mm in, and tries the numbers before they are saved', async ({ page }) => {
    await open(page);
    await page.click('#print-settings-btn');
    await page.click('#print-position-test');
    const plain = await printed(page, 1);
    const [label] = await printedLabels(page);
    expect(plain.top).toBe(16);
    expect(label.rows - 1 - plain.bottom).toBe(16);
    expect(plain.right - plain.left + 1).toBe(40 * 8 - 32);

    await expect(page.locator('#print-position-test')).toBeEnabled();
    await expect(page.locator('#print-settings-dialog')).toBeVisible();
    await page.fill('#print-offset-x', '1');
    await page.click('#print-position-test');
    expect((await printed(page, 2)).left - plain.left).toBe(8);
    expect(await page.evaluate(() => localStorage.getItem('phomymo_print_settings'))).toBeNull();
  });
});

test.describe('Did it print OK?', () => {
  const SECRET = 'PRIVATE-TEXT';

  test('asks once per printer, and the report leaves out the label and the serial', async ({ page }) => {
    await open(page, 'Q199E3420570031');
    await page.click('#add-text');
    await page.keyboard.press('Escape');
    await page.fill('#prop-text-content', SECRET);
    await page.click('#print-btn');
    await printed(page, 1);
    // An unknown name is asked about first, and the card waits its turn
    if (await page.locator('#printer-model-prompt').isVisible()) {
      await expect(page.locator('#feedback-card')).toBeHidden();
      await page.selectOption('#prompt-model-select', { index: 1 });
      await page.click('#prompt-model-confirm');
      await expect(page.locator('#printer-model-prompt')).toBeHidden();
      await page.click('#print-btn');
    }
    await expect(page.locator('#feedback-card')).toBeVisible({ timeout: 20_000 });
    const soFar = (await printedLabels(page)).length;

    await expect(page.locator('#feedback-donate')).toBeHidden();
    await page.click('#feedback-yes');
    await expect(page.locator('#feedback-donate')).toBeVisible();
    await expect(page.locator('#feedback-donate')).toHaveAttribute('href', 'https://ko-fi.com/hackerhomelab');
    const url = new URL((await page.locator('#feedback-report').getAttribute('href'))!);
    expect(url.origin + url.pathname).toBe('https://github.com/cypher2001/LabelForge/issues/new');
    const report = url.searchParams.get('title') + '\n' + url.searchParams.get('body');
    expect(report).toContain('works');
    expect(report).toContain('Q199...');
    expect(report).toContain('| Connection | Bluetooth |');
    expect(report).toMatch(/\| Label \| 40 x \d+ mm \|/);
    expect(report).not.toContain('Q199E');
    expect(report).not.toContain('0570031');
    expect(report).not.toContain(SECRET);

    await page.click('#feedback-close');
    await expect(page.locator('#feedback-card')).toBeHidden();
    await page.click('#print-btn');
    await printed(page, soFar + 1);
    await expect(page.locator('#feedback-card')).toBeHidden();
  });

  test('No leads to the position settings or a problem report', async ({ page }) => {
    await open(page);
    await page.click('#add-qr');
    await page.click('#print-btn');
    await page.click('#feedback-no', { timeout: 20_000 });
    await expect(page.locator('#feedback-donate')).toBeHidden();
    expect(decodeURIComponent((await page.locator('#feedback-report').getAttribute('href'))!)).toContain('problem');
    await page.click('#feedback-position');
    await expect(page.locator('#print-position-test')).toBeInViewport();
    await expect(page.locator('#feedback-card')).toBeHidden();
  });

  test('the phone menu has a donate link', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await page.click('#mobile-menu-btn');
    await page.locator('#mobile-donate').scrollIntoViewIfNeeded();
    await expect(page.locator('#mobile-donate')).toBeInViewport();
    await expect(page.locator('#mobile-donate')).toHaveAttribute('href', 'https://ko-fi.com/hackerhomelab');
  });

  test('a print that failed is not asked about', async ({ page }) => {
    await open(page);
    await page.click('#add-qr');
    await page.evaluate(() => { (window as any).__printer.dropAfter = 0; });
    await page.click('#print-btn');
    await expect(page.locator('#print-btn')).toBeEnabled({ timeout: 20_000 });
    await expect(page.locator('#feedback-card')).toBeHidden();
  });
});
