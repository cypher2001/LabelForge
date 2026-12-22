import { test, expect, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning, draft, screenshot } from './helpers/app';

const FIXTURES = path.join(__dirname, 'fixtures');

/** Drag files from outside the browser over the page, and let go of them */
async function drop(page: Page, files: { name: string; type: string; body: string | Buffer }[], { at = [5, 5], hold = false } = {}) {
  const list = files.map(f => ({ ...f, body: Buffer.from(f.body as string).toString('base64') }));
  await page.evaluate(({ list, at, hold }) => {
    const data = new DataTransfer();
    for (const { name, type, body } of list) {
      data.items.add(new File([Uint8Array.from(atob(body), c => c.charCodeAt(0))], name, { type }));
    }
    const target = document.elementFromPoint(at[0], at[1]) || document.body;
    const fire = (kind: string) => target.dispatchEvent(new DragEvent(kind, { dataTransfer: data, bubbles: true, cancelable: true, clientX: at[0], clientY: at[1] }));
    fire('dragenter');
    // A drop the page does not claim makes the browser leave to show the file
    if (fire('dragover')) throw new Error('dragover was not claimed');
    if (!hold && fire('drop')) throw new Error('drop was not claimed');
  }, { list, at, hold });
}

const picture = { name: 'p.png', type: 'image/png', body: fs.readFileSync(path.join(FIXTURES, 'sample-image.png')) };
const saved = (words: string) => ({
  name: 'label.json', type: 'application/json',
  body: JSON.stringify({ name: 'From a file', labelSize: { width: 50, height: 25 }, elements: [{ type: 'text', x: 10, y: 10, width: 200, height: 40, text: words, fontSize: 24 }] }),
});

test.beforeEach(async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
});

test('a picture lands where it is dropped', async ({ page }) => {
  const box = (await page.locator('#preview-canvas').boundingBox())!;
  await drop(page, [picture], { hold: true });
  await expect(page.locator('#drop-overlay')).toBeVisible();
  await screenshot(page, '31-drop', 1, 'overlay');

  const at = [Math.round(box.x + box.width / 2 + 40), Math.round(box.y + box.height / 2 - 20)];
  const middle = async () => {
    const [e] = (await draft(page)).elements.slice(-1);
    return [e.x + e.width / 2, e.y + e.height / 2];
  };
  await drop(page, [picture], { at });
  await expect(page.locator('#drop-overlay')).toBeHidden();
  await expect(page.locator('#prop-image-dither')).toBeVisible();
  const [x, y] = await middle();
  // Beside the label it goes in the middle instead
  await drop(page, [picture]);
  await expect.poll(async () => (await draft(page)).elements.length).toBe(2);
  const [cx, cy] = await middle();
  expect(x).toBeGreaterThan(cx + 5);
  expect(y).toBeLessThan(cy - 3);
});

test('a PDF and several pictures at once', async ({ page }) => {
  const pdf = { name: 'j.pdf', type: 'application/pdf', body: fs.readFileSync(path.join(FIXTURES, 'jpeg2000.pdf')) };
  await drop(page, [picture, pdf, picture]);
  await expect.poll(async () => (await draft(page)).elements.map((e: any) => e.type), { timeout: 15_000 }).toEqual(['image', 'image', 'image']);
});

test('a saved label opens, but asks before replacing one', async ({ page }) => {
  await drop(page, [saved('first')]);
  await expect(page.locator('#status-message')).toHaveText('Opened "From a file"');
  await drop(page, [saved('second')]);
  await expect(page.locator('#shared-title')).toHaveText('Open the label in this file?');
  await screenshot(page, '31-drop', 2, 'ask');
  await page.click('#shared-keep');
  expect((await draft(page)).elements[0].text).toBe('first');
  await drop(page, [saved('second')]);
  await page.click('#shared-open');
  await expect.poll(async () => (await draft(page)).elements[0].text).toBe('second');
});

test('a CSV fills the fields, or says which ones the label needs', async ({ page }) => {
  const csv = { name: 'stock.csv', type: 'text/csv', body: 'Name,Bin\nBolt,A1\nNut,B2\n' };
  await drop(page, [csv]);
  await expect(page.locator('#toast-container')).toContainText('Type {{Name}}, {{Bin}} into a text, then drop it again');
  expect((await draftOrNull(page))?.templateData).toBeUndefined();

  await drop(page, [saved('{{name}}')]);
  await drop(page, [csv]);
  await expect(page.locator('#toast-container')).toContainText('2 rows from stock.csv');
  await expect.poll(async () => (await draft(page)).templateData).toEqual([{ name: 'Bolt' }, { name: 'Nut' }]);

  // Data already there is only replaced with a yes
  const again = { ...csv, body: 'Name\nWasher\n' };
  page.once('dialog', dialog => dialog.dismiss());
  await drop(page, [again]);
  expect((await draft(page)).templateData).toHaveLength(2);
  page.once('dialog', dialog => dialog.accept());
  await drop(page, [again]);
  await expect.poll(async () => (await draft(page)).templateData).toEqual([{ name: 'Washer' }]);
});

test('a backup opens the restore dialog, and other files are refused', async ({ page }) => {
  await drop(page, [{ name: 'notes.docx', type: 'application/msword', body: 'x' }]);
  await expect(page.locator('#toast-container')).toContainText('Drop a picture, a PDF, a CSV or a saved label');

  const { body } = saved('x');
  await drop(page, [{ name: 'b.json', type: 'application/json', body: JSON.stringify({ app: 'LabelForge', kind: 'backup', version: 1, designs: { A: JSON.parse(body) } }) }]);
  await expect(page.locator('#restore-dialog')).toBeVisible();

  // An open dialog is not reached behind
  await drop(page, [saved('behind')]);
  await expect(page.locator('#toast-container')).toContainText('Close this window first');
  await expect(page.locator('#restore-dialog')).toBeVisible();
});

test('dragging something other than a file is left alone', async ({ page }) => {
  const claimed = await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', 'words');
    return !document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }));
  });
  expect(claimed).toBe(false);
  await expect(page.locator('#drop-overlay')).toBeHidden();
});

/** The draft, when there may be nothing worth saving yet */
async function draftOrNull(page: Page) {
  return await page.locator('#draft-status').isVisible() ? draft(page) : null;
}
