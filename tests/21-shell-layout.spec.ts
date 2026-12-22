import { test, expect, Page } from '@playwright/test';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning } from './helpers/app';

const WAYS = ['ember', 'ocean', 'forest', 'orchid', 'graphite'];

const open = async (page: Page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};

/** WCAG contrast between two token values, resolved by the browser */
const contrast = (page: Page, fg: string, bg: string) => page.evaluate(([fg, bg]) => {
  const probe = document.body.appendChild(document.createElement('i'));
  const lum = (value: string) => {
    probe.style.color = value;
    const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number).map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(fg), lum(bg)];
  probe.remove();
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}, [fg, bg]);

test.describe('Coloured shell', () => {
  test.beforeEach(async ({ page }) => { await open(page); });

  test('a swatch recolours the window and stays in step with Print Settings', async ({ page }) => {
    const shell = () => page.evaluate(() => getComputedStyle(document.body).backgroundImage);
    const seen = new Set<string>();
    for (const way of WAYS) {
      await page.click(`#colorway-swatches [data-way="${way}"]`);
      seen.add(await shell());
      await expect(page.locator('#colorway-swatches [aria-pressed="true"]')).toHaveAttribute('data-way', way);
      await expect(page.locator('#colorway-select')).toHaveValue(way);
    }
    expect(seen.size).toBe(WAYS.length);

    await page.click('#print-settings-btn');
    await page.selectOption('#colorway-select', 'forest');
    await expect(page.locator('#colorway-swatches [aria-pressed="true"]')).toHaveAttribute('data-way', 'forest');
  });

  test('text on the shell and on Print is readable in every combination', async ({ page }) => {
    for (const theme of ['light', 'dark']) {
      for (const way of WAYS) {
        await page.evaluate(([t, w]) => {
          document.documentElement.setAttribute('data-theme', t);
          document.documentElement.setAttribute('data-colorway', w);
        }, [theme, way]);
        const label = `${theme}/${way}`;
        // 3:1 is the bar for large text (the wordmark), 4.5:1 for small
        expect(await contrast(page, '#fff', 'var(--lf-shell-a)'), `${label} wordmark`).toBeGreaterThan(3);
        expect(await contrast(page, '#fff', 'var(--lf-shell-b)'), `${label} status bar`).toBeGreaterThan(4.5);
        expect(await contrast(page, 'var(--lf-cta-fg)', 'var(--lf-cta)'), `${label} print`).toBeGreaterThan(4.5);
      }
    }
  });

  test('disabled toolbar buttons look disabled', async ({ page }) => {
    const opacity = (id: string) => page.locator(id).evaluate(el => Number(getComputedStyle(el).opacity));
    expect(await opacity('#duplicate-btn')).toBeLessThan(0.6);
    expect(await opacity('#add-text')).toBe(1);
  });

  test('the toolbar fits one row on a laptop, with the template button showing', async ({ page }) => {
    await page.click('#gallery-btn');
    await page.locator('.gallery-card').first().click();
    await expect(page.locator('#template-toolbar-btn')).toBeVisible();
    const middle = (id: string) => page.locator(id).evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    expect(Math.abs(await middle('#template-toolbar-btn') - await middle('#add-text'))).toBeLessThan(4);
  });

  test('the toolbar fits one row at 1280 wide', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    // Polled: the spacing eases into place after a resize
    await expect.poll(() => page.locator('.lf-toolbar .toolbar-btn:visible').evaluateAll(els => {
      const middles = els.map(el => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2);
      return Math.max(...middles) - Math.min(...middles);
    })).toBeLessThan(4);
  });

  test('the area around the label is clear, and the label is still white', async ({ page }) => {
    const px = await page.evaluate(() => {
      const c = document.querySelector('#preview-canvas') as HTMLCanvasElement;
      const at = (x: number, y: number) => Array.from(c.getContext('2d')!.getImageData(x, y, 1, 1).data);
      return { corner: at(2, 2), centre: at(c.width / 2, c.height / 2) };
    });
    expect(px.corner[3]).toBe(0);
    expect(px.centre).toEqual([255, 255, 255, 255]);
  });

  test('the empty-label card holds its buttons, on a phone too', async ({ page }) => {
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(200);
      const overflow = await page.evaluate(() => {
        const card = document.querySelector('#canvas-empty > div')!.getBoundingClientRect();
        return Array.from(document.querySelectorAll('#canvas-empty button')).filter(b => {
          const r = b.getBoundingClientRect();
          return r.left < card.left || r.right > card.right || r.bottom > card.bottom;
        }).map(b => b.textContent!.trim());
      });
      expect(overflow, `${size.width}px`).toEqual([]);
    }
  });
});
