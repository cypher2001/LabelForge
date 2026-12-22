import { test, expect, Page } from '@playwright/test';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning } from './helpers/app';

const ready = async (page: Page) => {
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};
const open = async (page: Page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await ready(page);
};
const reload = async (page: Page) => {
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
};
/** Add a text element holding the given text, leaving it selected */
const addText = async (page: Page, text: string) => {
  await page.click('#add-text');
  // Adding text opens the inline editor, which writes its own value back when
  // it closes. Close it first, or it overwrites what is typed in the panel
  await expect(page.locator('#inline-text-editor')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#inline-text-editor')).toBeHidden();
  await page.fill('#prop-text-content', text);
  await page.waitForTimeout(100);
};
const elementNames = async (page: Page) => {
  await page.click('#elements-btn');
  const text = await page.locator('#elements-list').innerText();
  await page.click('#elements-btn');
  return text;
};
/** Wait out the autosave delay, then check the write went through */
const autosaved = async (page: Page) => {
  await page.waitForTimeout(700);
  await expect(page.locator('#draft-status')).toHaveText('Autosaved');
};

test.describe('Autosave', () => {
  test('a blank label on a first visit claims nothing', async ({ page }) => {
    await open(page);
    await page.waitForTimeout(700);
    await expect(page.locator('#draft-status')).toBeHidden();
    await expect(page.locator('#draft-status + span')).toBeHidden();
  });

  test('a label survives a reload', async ({ page }) => {
    await open(page);
    await addText(page, 'KEEP ME');
    await autosaved(page);
    await reload(page);

    await expect(page.locator('#canvas-empty')).toBeHidden();
    expect(await elementNames(page)).toContain('KEEP ME');
    await expect(page.locator('#status-message')).toHaveText('Picked up where you left off');
  });

  test('reloading straight after an edit keeps that edit', async ({ page }) => {
    await open(page);
    await addText(page, 'FIRST');
    await autosaved(page);
    // No pause: the reload lands inside the autosave delay
    await page.fill('#prop-text-content', 'LAST SECOND');
    await reload(page);
    expect(await elementNames(page)).toContain('LAST SECOND');
  });

  test('paper size comes back, preset and custom', async ({ page }) => {
    await open(page);
    await page.selectOption('#label-size', '50x25');
    await addText(page, 'A');
    await autosaved(page);
    await reload(page);
    await expect(page.locator('#label-size')).toHaveValue('50x25');
    await expect(page.locator('#print-size')).toContainText('50');

    await page.selectOption('#label-size', 'custom');
    await page.fill('#custom-width', '37');
    await page.locator('#custom-width').blur();
    await page.waitForTimeout(700);
    await reload(page);
    await expect(page.locator('#label-size')).toHaveValue('custom');
    await expect(page.locator('#custom-width')).toHaveValue('37');
    await expect(page.locator('#custom-width')).toBeVisible();
  });

  test('a multi-label roll comes back as one', async ({ page }) => {
    await open(page);
    await page.selectOption('#label-size', 'multi-label');
    await page.click('#multi-label-apply');
    await expect(page.locator('#zone-toolbar')).toBeVisible();
    await page.waitForTimeout(700);
    await reload(page);
    await expect(page.locator('#zone-toolbar')).toBeVisible();
    await expect(page.locator('#label-size')).toHaveValue('multi-label');
  });

  test('generated serial numbers and the rows ticked for printing come back', async ({ page }) => {
    await open(page);
    await addText(page, '{{SN}}');
    await page.evaluate(() => (document.querySelector('#prop-text-content') as HTMLElement).blur());
    await page.click('#template-toolbar-btn');
    await page.click('#template-manage-data');
    await page.click('#template-generate-series');
    await page.fill('#series-count', '4');
    await page.click('#series-generate');
    await page.waitForTimeout(400);
    await page.locator('#template-data-dialog input[type="checkbox"]:visible').nth(1).click();
    await page.waitForTimeout(700);
    const before = await page.locator('#template-data-dialog input[type="checkbox"]:visible')
      .evaluateAll(els => els.map(e => (e as HTMLInputElement).checked));
    expect(before).toContain(false);

    await reload(page);
    await expect(page.locator('#template-toolbar-label')).toHaveText('Template (4)');
    await page.click('#template-toolbar-btn');
    await page.click('#template-manage-data');
    const after = await page.locator('#template-data-dialog input[type="checkbox"]:visible')
      .evaluateAll(els => els.map(e => (e as HTMLInputElement).checked));
    expect(after).toEqual(before);
  });

  test('two tabs keep their own labels, and a new tab opens the latest', async ({ context }) => {
    const a = await context.newPage();
    await open(a);
    const b = await context.newPage();
    await open(b);

    await addText(a, 'TAB A');
    await autosaved(a);
    await addText(b, 'TAB B');
    await autosaved(b);

    await reload(a);
    expect(await elementNames(a)).toContain('TAB A');
    await reload(b);
    expect(await elementNames(b)).toContain('TAB B');

    const c = await context.newPage();
    await open(c);
    expect(await elementNames(c)).toContain('TAB B');
  });

  test('New clears the label after asking, and a reload stays clear', async ({ page }) => {
    await open(page);
    await page.selectOption('#label-size', '50x25');
    await addText(page, 'OLD');

    page.once('dialog', d => d.dismiss());
    await page.click('#new-btn');
    await expect(page.locator('#canvas-empty')).toBeHidden();

    page.once('dialog', d => d.accept());
    await page.click('#new-btn');
    await expect(page.locator('#canvas-empty')).toBeVisible();
    await expect(page.locator('#label-size')).toHaveValue('50x25');

    await page.waitForTimeout(700);
    await reload(page);
    await expect(page.locator('#canvas-empty')).toBeVisible();

    // And undoable, until then: this is the only destructive button in the group
    await addText(page, 'BACK');
    page.once('dialog', d => d.accept());
    await page.click('#new-btn');
    await page.click('#undo-btn');
    expect(await elementNames(page)).toContain('BACK');
  });

  test('says so when the browser will not keep a draft', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', {
        value: { open() { throw new DOMException('blocked', 'SecurityError'); } },
      });
    });
    await open(page);
    await addText(page, 'FRAGILE');
    await expect(page.locator('#draft-status')).toHaveText('Not autosaved');

    // The rest of the app is unaffected, and leaving now asks first
    let asked = false;
    page.once('dialog', d => { asked = d.type() === 'beforeunload'; d.accept(); });
    await page.reload();
    expect(asked).toBe(true);
  });

  test('leaving does not nag when the label is safely stored', async ({ page }) => {
    await open(page);
    await addText(page, 'SAFE');
    await autosaved(page);
    let asked = false;
    page.on('dialog', d => { asked = true; d.accept(); });
    await reload(page);
    expect(asked).toBe(false);
  });

  test('a damaged draft is ignored', async ({ page }) => {
    await open(page);
    await addText(page, 'X');
    await autosaved(page);
    await page.evaluate(() => new Promise<void>(resolve => {
      const req = indexedDB.open('phomymo');
      req.onsuccess = () => {
        const store = req.result.transaction('drafts', 'readwrite').objectStore('drafts');
        store.getAll().onsuccess = (e: any) => {
          e.target.result.forEach((d: any) => store.put({ ...d, json: '{"elements": 5' }));
          store.transaction.oncomplete = () => resolve();
        };
      };
    }));
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await reload(page);
    await expect(page.locator('#canvas-empty')).toBeVisible();
    await addText(page, 'STILL WORKS');
    await autosaved(page);
    expect(errors).toEqual([]);
  });
});
