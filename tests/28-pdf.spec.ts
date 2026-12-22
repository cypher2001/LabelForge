import { test, expect, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning } from './helpers/app';

const FIXTURES = path.join(__dirname, 'fixtures');

const open = async (page: Page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};

/** How much of the label is black on screen, 0 to 1. Around it the canvas is see-through */
const labelInk = (page: Page) => page.evaluate(() => {
  const canvas = document.querySelector('#preview-canvas') as HTMLCanvasElement;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  let dark = 0, label = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] <= 200) continue;
    label++;
    if (data[i] + data[i + 1] + data[i + 2] < 150) dark++;
  }
  return dark / label;
});

test.describe('PDF', () => {
  test('an exported label is the right size, and opens again', async ({ page, browser }, info) => {
    await open(page);
    await page.click('#add-qr');
    await page.click('#export-btn');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export-pdf-btn')]);
    const file = info.outputPath('label.pdf');
    await download.saveAs(file);

    const box = fs.readFileSync(file, 'latin1').match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)!;
    expect(Number(box[1]) / 72 * 25.4).toBeCloseTo(40, 1);
    expect(Number(box[2]) / 72 * 25.4).toBeCloseTo(30, 1);

    // Somewhere the first label is not restored from the autosave
    const other = await (await browser.newContext()).newPage();
    await open(other);
    expect(await labelInk(other)).toBeLessThan(0.001);
    await other.setInputFiles('#image-file-input', file);
    await expect(other.locator('#props-image')).toBeVisible();
    await expect.poll(() => labelInk(other)).toBeGreaterThan(0.02);
    await other.context().close();
  });

  // Each needs a decoder that is loaded separately. Without it the page is blank
  for (const kind of ['jpeg2000', 'jbig2']) {
    test(`a scan stored as ${kind} is not blank`, async ({ page }) => {
      await open(page);
      const before = await labelInk(page);
      await page.setInputFiles('#image-file-input', path.join(FIXTURES, `${kind}.pdf`));
      await expect.poll(() => labelInk(page)).toBeGreaterThan(before + 0.05);
    });
  }
});
