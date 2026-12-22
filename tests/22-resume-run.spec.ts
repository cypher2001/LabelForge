import { test, expect, Page } from '@playwright/test';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning, screenshot } from './helpers/app';
import { installFakePrinter, printedLabels } from './helpers/fake-printer';

const open = async (page: Page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};

/** A small label numbered SN-1 to SN-n, with the data dialog closed */
const numberedLabel = async (page: Page, count: number) => {
  await page.click('#add-text');
  await expect(page.locator('#inline-text-editor')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#inline-text-editor')).toBeHidden();
  await page.fill('#prop-text-content', '{{SN}}');
  await page.locator('#prop-text-content').blur();
  await page.click('#template-toolbar-btn');
  await page.click('#template-manage-data');
  await page.click('#template-generate-series');
  await page.fill('#series-count', String(count));
  await page.locator('.series-field .series-prefix').fill('SN-');
  await page.click('#series-generate');
  await expect(page.locator('#template-toolbar-label')).toHaveText(`Template (${count})`);
  await page.click('#template-data-close');
};

const dropAfter = (page: Page, n: number) => page.evaluate(n => { (window as any).__printer.dropAfter = n; }, n);
const printAll = (page: Page) => page.click('#template-quick-print');
const count = async (page: Page) => (await printedLabels(page)).length;
const lastSerial = (page: Page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem('phomymo_series') || '{}').memory?.SN?.last);

/** Print 5 labels on a printer that drops out after 2 */
const stopAtTwo = async (page: Page) => {
  await numberedLabel(page, 5);
  await dropAfter(page, 2);
  await printAll(page);
  await expect(page.locator('#resume-dialog')).toBeVisible({ timeout: 20_000 });
};

test.describe('Finishing a stopped run', () => {
  test.beforeEach(async ({ page }) => {
    await installFakePrinter(page);
    await open(page);
  });

  test('a whole run leaves nothing to resume', async ({ page }) => {
    await numberedLabel(page, 3);
    await printAll(page);
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(3);
    await expect(page.locator('#print-progress-modal')).toBeHidden();
    await expect(page.locator('#run-bar')).toBeHidden();
    expect(await lastSerial(page)).toBe(3);
  });

  test('a lost connection offers the rest, and Continue prints only that', async ({ page }) => {
    await stopAtTwo(page);
    await expect(page.locator('#resume-reason')).toContainText('disconnected');
    await expect(page.locator('#connect-btn')).toHaveText('Connect');
    await expect(page.locator('#resume-summary')).toContainText('2 of 5 labels');
    await expect(page.locator('#resume-from')).toHaveValue('3');
    await expect(page.locator('#resume-name')).toHaveText('SN-3');
    await screenshot(page, '22-resume-run', 1, 'finish-run');

    await page.click('#resume-continue');
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(5);
    await expect(page.locator('#print-progress-modal')).toBeHidden();
    await expect(page.locator('#run-bar')).toBeHidden();
    expect(await lastSerial(page)).toBe(5);
  });

  test('it can go back to a label that was sent but never came out', async ({ page }) => {
    await stopAtTwo(page);
    await page.fill('#resume-from', '2');
    await expect(page.locator('#resume-name')).toHaveText('SN-2');
    await expect(page.locator('#resume-continue')).toHaveText('Print 4 labels');
    await page.fill('#resume-from', '9');
    await expect(page.locator('#resume-continue')).toBeDisabled();
    await page.fill('#resume-from', '2');
    await page.click('#resume-continue');
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(6);
  });

  test('a stopped run is still there after a reload', async ({ page }) => {
    await stopAtTwo(page);
    await page.click('#resume-close');
    await expect(page.locator('#run-bar-text')).toHaveText('Print run stopped: 2 of 5 done. Next is SN-3.');
    await page.waitForTimeout(1200);
    await page.reload({ waitUntil: 'networkidle' });
    await waitForAppReady(page);

    await page.click('#run-bar-continue');
    await page.click('#resume-continue');
    // The page is new, so the printer has only seen the last three
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(3);
    await expect(page.locator('#run-bar')).toBeHidden();
  });

  test('cancelling keeps the place, and Print All asks before repeating labels', async ({ page }) => {
    await numberedLabel(page, 6);
    await printAll(page);
    await expect.poll(() => count(page), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.click('#progress-cancel');
    await expect(page.locator('#run-bar')).toBeVisible();
    const printed = await count(page);
    expect(printed).toBeLessThan(6);
    expect(await lastSerial(page)).toBe(printed);

    await printAll(page);
    await expect(page.locator('#resume-dialog')).toBeVisible();
    expect(await count(page)).toBe(printed);
    await page.click('#resume-start-over');
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(printed + 6);
  });

  test('copies already printed of a label are not repeated', async ({ page }) => {
    await page.click('#print-settings-btn');
    await page.locator('#print-copies').fill('3');
    await page.locator('#print-copies').dispatchEvent('input');
    await page.click('#print-settings-save');
    await numberedLabel(page, 2);
    await dropAfter(page, 2);
    await printAll(page);
    await expect(page.locator('#resume-copies')).toHaveText('Copies of this label already printed: 2', { timeout: 20_000 });
    await page.click('#resume-continue');
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(6);
    await expect(page.locator('#print-progress-modal')).toBeHidden();
    expect(await count(page)).toBe(6);
  });

  test('new data or a new label ends the run', async ({ page }) => {
    await stopAtTwo(page);
    await page.click('#resume-close');
    await expect(page.locator('#run-bar')).toBeVisible();
    page.once('dialog', d => d.accept());
    await page.click('#new-btn');
    await expect(page.locator('#run-bar')).toBeHidden();
  });

  test('the run can be forgotten', async ({ page }) => {
    await stopAtTwo(page);
    await page.click('#resume-close');
    page.once('dialog', d => d.dismiss());
    await page.click('#run-bar-discard');
    await expect(page.locator('#run-bar')).toBeVisible();
    page.once('dialog', d => d.accept());
    await page.click('#run-bar-discard');
    await expect(page.locator('#run-bar')).toBeHidden();
  });

  test('deleting rows never shifts the run onto the wrong label', async ({ page }) => {
    const r = await page.evaluate(async () => {
      const m: any = await import('/print-run.js?v=1');
      const rows = ['A', 'B', 'C', 'D', 'E'].map(SN => ({ SN }));
      const at = (deleted: number[]) => {
        const run = m.createRun(rows);
        m.finishRecords(run, 1); m.finishRecords(run, 1);
        const synced = m.syncRun(run, rows.filter((_, i) => !deleted.includes(i)));
        return synced && synced.records[synced.done].SN;
      };
      const run = m.createRun(rows);
      m.finishRecords(run, 3);
      m.moveTo(run, 1);
      const table = [{ SN: 'new' }, ...rows];
      const back = m.restoreRun(JSON.parse(JSON.stringify(m.serializeRun(run, table))), table);
      const cmp = (...i: number[]) => m.compareToRun(run, i.map(n => rows[n]));
      return {
        printedGone: at([0]), nextGone: at([2]), restGone: at([2, 3, 4]), allPrintedGone: at([0, 1]),
        reached: back.reached, next: back.records[back.done].SN,
        bad: m.restoreRun({ records: [99], done: 1, copiesDone: 0, reached: 1 }, table),
        all: cmp(0, 1, 2, 3, 4), reprint: cmp(0), rest: cmp(1, 2, 3, 4),
      };
    });
    expect(r).toEqual({
      printedGone: 'C', nextGone: 'D', restGone: null, allPrintedGone: null,
      reached: 3, next: 'B', bad: null,
      all: 'overlap', reprint: 'reprint', rest: 'separate',
    });
  });
});

test.describe('300 DPI printers', () => {
  test('a batch label is the same size as a single one', async ({ page }) => {
    await installFakePrinter(page, 'M02 PRO');
    await open(page);
    await numberedLabel(page, 2);

    await page.click('#print-btn');
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(1);
    await expect(page.locator('#print-btn')).toBeEnabled({ timeout: 20_000 });
    await printAll(page);
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(3);
    await expect(page.locator('#print-progress-modal')).toBeHidden();

    await page.click('#template-quick-preview');
    await page.locator('#preview-dialog canvas').first().click();
    await page.click('#full-preview-print');
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(4);

    const [single, ...others] = await printedLabels(page);
    // 30 mm at 300 DPI, not at 203
    expect(single.rows).toBeGreaterThan(340);
    for (const label of others) expect(label).toEqual(single);
  });
});
