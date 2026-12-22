import { Page } from '@playwright/test';

/**
 * A Bluetooth printer that exists only in the page
 *
 * It stands in for navigator.bluetooth, so everything above it is the real
 * app: pairing, the protocol, chunking and the print lock. Each raster header
 * it receives is one label. window.__printer:
 *   labels       [{ widthBytes, rows, data }] in the order they arrived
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
      const sent = new Uint8Array(buffer);
      // Some protocols put a reset (ESC @) in front of the header
      const b = sent[0] === 0x1b && sent[1] === 0x40 ? sent.slice(2) : sent;
      // GS v 0 m xL xH yL yH
      if (b.length >= 8 && b[0] === 0x1d && b[1] === 0x76 && b[2] === 0x30) {
        if (printer.labels.length >= printer.dropAfter) {
          printer.dropAfter = Infinity;
          device.gatt.connected = false;
          device.dispatchEvent(new Event('gattserverdisconnected'));
          throw new Error('GATT Server is disconnected');
        }
        printer.labels.push({ widthBytes: b[4] | (b[5] << 8), rows: b[6] | (b[7] << 8), data: [...b.slice(8)] });
        return;
      }
      // What follows a header is the picture, until it is all there
      const label = printer.labels.at(-1);
      if (label && label.data.length < label.widthBytes * label.rows) label.data.push(...sent);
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
export const printedLabels = (page: Page): Promise<{ widthBytes: number; rows: number; data: number[] }[]> =>
  page.evaluate(() => (window as any).__printer.labels);

/** Where the black of a printed label starts and ends, in dots */
export function inkBox({ widthBytes, rows, data }: { widthBytes: number; rows: number; data: number[] }) {
  const box = { left: Infinity, top: Infinity, right: -1, bottom: -1 };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < widthBytes * 8; x++) {
      if (!(data[y * widthBytes + (x >> 3)] & (0x80 >> (x & 7)))) continue;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
    }
  }
  return box;
}
