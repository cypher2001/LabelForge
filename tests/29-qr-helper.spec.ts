import { test, expect, Page } from '@playwright/test';
import { waitForAppReady, dismissInfoDialog, dismissCompatibilityWarning, draft, screenshot } from './helpers/app';

const open = async (page: Page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await waitForAppReady(page);
  await dismissCompatibilityWarning(page);
  await dismissInfoDialog(page);
};

/** Fill the form for one kind of code */
const fill = async (page: Page, kind: string, answers: Record<string, string>) => {
  await page.click(`#qr-kinds [data-kind="${kind}"]`);
  for (const [key, value] of Object.entries(answers)) await page.fill(`#qr-field-${key}`, value);
};

test.describe('QR code helper', () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
  });

  test('writes each kind the way phones expect', async ({ page }) => {
    await page.click('#add-qr');
    const cases: [string, Record<string, string>, string][] = [
      ['link', { url: 'example.org/a?b=1' }, 'https://example.org/a?b=1'],
      ['phone', { number: '+1 (555) 010-0123' }, 'tel:+15550100123'],
      ['email', { to: 'me@example.org', subject: 'Low stock & more', body: 'Bin 4' }, 'mailto:me@example.org?subject=Low%20stock%20%26%20more&body=Bin%204'],
      ['wifi', { ssid: 'Cafe; "upstairs"', password: 'a:b,c\\d' }, 'WIFI:T:WPA;S:Cafe\\; \\"upstairs\\";P:a\\:b\\,c\\\\d;;'],
      ['text', { text: 'Shelf 3' }, 'Shelf 3'],
    ];
    for (const [kind, answers, expected] of cases) {
      await page.click('#qr-helper');
      await fill(page, kind, answers);
      if (kind === 'wifi') await screenshot(page, '29-qr-helper', 1, 'wifi');
      await page.click('#qr-form [type="submit"]');
      await expect(page.locator('#qr-dialog')).toBeHidden();
      await expect(page.locator('#prop-qr-data')).toHaveValue(expected);
    }

    await page.click('#qr-helper');
    await fill(page, 'contact', { first: 'Ada', last: 'Byron', company: 'Engines, Ltd', phone: '555 0100' });
    await page.click('#qr-form [type="submit"]');
    expect((await draft(page)).elements[0].qrData)
      .toBe('BEGIN:VCARD\nVERSION:3.0\nN:Byron;Ada\nFN:Ada Byron\nORG:Engines\\, Ltd\nTEL:555 0100\nEND:VCARD');
  });

  test('reads a code back into the form it came from', async ({ page }) => {
    const results = await page.evaluate(async () => {
      const { buildQRContent, parseQRContent } = await import('/qr-content.js?v=1' as string);
      const wifi = { ssid: ' odd;name\\ ', security: 'WPA', password: 'p:"w,;', hidden: true };
      const contact = { first: 'A;B', last: 'C\\D', company: '', phone: '1', email: 'x@y.z', website: '' };
      const email = { to: 'a@b.c', subject: '100% & up?', body: 'one\ntwo=2' };
      const again = (id: string, v: object) => parseQRContent(buildQRContent(id, v).content);
      return {
        wifi: [again('wifi', wifi), { kind: 'wifi', values: wifi }],
        contact: [again('contact', contact), { kind: 'contact', values: contact }],
        email: [again('email', email), { kind: 'email', values: email }],
        // Codes these forms cannot show in full stay as text, so nothing is lost
        login: parseQRContent('WIFI:T:WPA2-EAP;S:Work;E:PEAP;I:me;;').kind,
        twoPhones: parseQRContent('BEGIN:VCARD\nVERSION:3.0\nN:;A\nTEL:1\nTEL:2\nEND:VCARD').kind,
        copied: parseQRContent('mailto:a@b.c?cc=d@e.f').kind,
      };
    });
    for (const [got, wanted] of [results.wifi, results.contact, results.email]) expect(got).toEqual(wanted);
    expect(results.login).toBe('text');
    expect(results.twoPhones).toBe('text');
    expect(results.copied).toBe('text');
  });

  test('fields are left whole, so they can be filled in per label', async ({ page }) => {
    await page.click('#add-qr');
    await page.click('#qr-helper');
    await fill(page, 'wifi', { ssid: 'Room {{Room: no}}', password: '{{Pass}}' });
    await page.click('#qr-form [type="submit"]');
    await expect(page.locator('#prop-qr-data')).toHaveValue('WIFI:T:WPA;S:Room {{Room: no}};P:{{Pass}};;');

    await page.click('#qr-helper');
    await fill(page, 'link', { url: '{{Address}}' });
    await page.click('#qr-form [type="submit"]');
    await expect(page.locator('#prop-qr-data')).toHaveValue('{{Address}}');
  });

  test('says what is missing, and cancelling changes nothing', async ({ page }) => {
    await page.click('#add-qr');
    await page.click('#qr-helper');
    await fill(page, 'wifi', { ssid: 'Shop' });
    await page.click('#qr-form [type="submit"]');
    await expect(page.locator('#qr-error')).toHaveText('Password is empty');
    await expect(page.locator('#qr-field-password')).toBeFocused();

    await page.selectOption('#qr-field-security', 'nopass');
    await expect(page.locator('#qr-field-password')).toBeHidden();
    await fill(page, 'phone', { number: 'call me' });
    await page.click('#qr-form [type="submit"]');
    await expect(page.locator('#qr-error')).toContainText('Use only digits');

    await page.keyboard.press('Escape');
    await expect(page.locator('#qr-dialog')).toBeHidden();
    await expect(page.locator('#prop-qr-data')).toHaveValue('https://example.com');
  });

  test('a Wi-Fi label changes its printed name and password too, in one undo', async ({ page }) => {
    await page.click('#gallery-btn');
    await page.click('[data-key="starter:wifi"]');
    await page.click('#elements-btn');
    await page.locator('.element-list-item', { hasText: 'QR' }).click();
    await page.click('#qr-helper');
    await expect(page.locator('#qr-field-ssid')).toHaveValue('Your network');
    await fill(page, 'wifi', { ssid: 'Shop floor', password: 'hammer time' });
    await page.click('#qr-form [type="submit"]');

    const words = (d: any) => d.elements.map((e: any) => e.text ?? e.qrData).filter(Boolean);
    expect(words(await draft(page))).toEqual(['WIFI:T:WPA;S:Shop floor;P:hammer time;;', 'Shop floor', 'hammer time']);
    await page.click('#undo-btn');
    expect(words(await draft(page))).toEqual(['WIFI:T:WPA;S:Your network;P:your password;;', 'Your network', 'your password']);
  });
});

test('the phone editor opens the same form and shows the result', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.click('#mobile-add-qr');
  if (!await page.locator('#mobile-qr-helper').isVisible()) await page.click('#mobile-edit-btn, #mobile-props-btn');
  await page.click('#mobile-qr-helper');
  await fill(page, 'phone', { number: '555 0100' });
  await screenshot(page, '29-qr-helper', 2, 'phone');
  await page.click('#qr-form [type="submit"]');
  await expect(page.locator('#mobile-prop-value')).toHaveValue('tel:5550100');
});
