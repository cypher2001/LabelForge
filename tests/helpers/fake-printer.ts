import { Page } from '@playwright/test';

/**
 * A Bluetooth printer that exists only in the page
 *
 * It stands in for navigator.bluetooth, so everything above it is the real
 * app: pairing, the protocol, chunking and the print lock. Each raster header
 * it receives is one label. window.__printer:
 *   labels       [{ widthBytes, rows }] in the order they arrived
 *   dropAfter    lose the connection once this many labels have started
 */
export async function installFakePrinter(page: Page, name = 'M110') {
  await page.addInitScript((name) => {
    // The protocols wait for paper to move; there is none here
    const realTimeout = window.setTimeout;
    (window as any).setTimeout = (fn: any, ms = 0, ...args: any[]) =>
      realTimeout(fn, ms >= 1500 ? ms / 5 : ms / 20, ...args);

    const printer: any = { labels: [], dropAfter: Infinity };
    (window as any).__printer = printer;

    const write = async (buffer: ArrayBuffer) => {
      if (!device.gatt.connected) throw new Error('GATT Server is disconnected');
      const b = new Uint8Array(buffer);
      // GS v 0 m xL xH yL yH
      if (b.length >= 8 && b[0] === 0x1d && b[1] === 0x76 && b[2] === 0x30) {
        if (printer.labels.length >= printer.dropAfter) {
          printer.dropAfter = Infinity;
          device.gatt.connected = false;
          device.dispatchEvent(new Event('gattserverdisconnected'));
          throw new Error('GATT Server is disconnected');
        }
        printer.labels.push({ widthBytes: b[4] | (b[5] << 8), rows: b[6] | (b[7] << 8) });
      }
    };

    const characteristic = () => Object.assign(new EventTarget(), {
      properties: { write: true, writeWithoutResponse: true, read: false, notify: true },
      writeValue: write,
      writeValueWithoutResponse: write,
      startNotifications: async () => {},
      stopNotifications: async () => {},
    });
    const device: any = Object.assign(new EventTarget(), {
      name,
      id: 'fake',
      gatt: {
        connected: false,
        connect: async () => {
          device.gatt.connected = true;
          return { getPrimaryService: async () => ({ getCharacteristic: async () => characteristic() }) };
        },
        disconnect: () => { device.gatt.connected = false; },
      },
    });
    Object.defineProperty(navigator, 'bluetooth', {
      configurable: true,
      value: { requestDevice: async () => device, getDevices: async () => [], getAvailability: async () => true },
    });
  }, name);
}

/** What the printer has received so far */
export const printedLabels = (page: Page): Promise<{ widthBytes: number; rows: number }[]> =>
  page.evaluate(() => (window as any).__printer.labels);
