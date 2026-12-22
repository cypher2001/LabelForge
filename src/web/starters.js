/**
 * Built-in starter designs
 *
 * Each starter is a factory rather than a literal, so elements are built by
 * the same constructors the app uses everywhere else and cannot drift out of
 * step with the element schema. Positions are in canvas pixels at 8 px/mm,
 * matching the label size each starter declares.
 */

import {
  createTextElement,
  createQRElement,
  createBarcodeElement,
  createShapeElement,
} from './elements.js?v=102';
import { createIconElement } from './icons.js?v=1';

const MM = 8; // canvas pixels per millimetre

export const STARTERS = [
  {
    id: 'asset-tag',
    name: 'Asset tag',
    description: 'Numbered tag with a matching QR code',
    labelSize: { width: 50, height: 25 },
    build: () => [
      createTextElement('ASSET', {
        x: 4 * MM, y: 3 * MM, width: 22 * MM, height: 5 * MM,
        fontSize: 13, fontWeight: 'bold', align: 'left', verticalAlign: 'middle',
      }),
      createTextElement('{{SN}}', {
        x: 4 * MM, y: 9 * MM, width: 26 * MM, height: 10 * MM,
        fontSize: 30, fontWeight: 'bold', align: 'left', verticalAlign: 'middle',
      }),
      createQRElement('{{SN}}', {
        x: 32 * MM, y: 4 * MM, width: 16 * MM, height: 16 * MM,
      }),
    ],
  },
  {
    id: 'shipping',
    name: 'Shipping label',
    description: 'Address block over a tracking barcode',
    labelSize: { width: 101.6, height: 152.4 },
    build: () => [
      createTextElement('SHIP TO', {
        x: 8 * MM, y: 8 * MM, width: 40 * MM, height: 6 * MM,
        fontSize: 14, fontWeight: 'bold',
      }),
      createTextElement('Name\nStreet address\nCity, State ZIP', {
        x: 8 * MM, y: 16 * MM, width: 84 * MM, height: 28 * MM,
        fontSize: 22, verticalAlign: 'top',
      }),
      createShapeElement('line', {
        x: 8 * MM, y: 100 * MM, width: 84 * MM, height: 1,
      }),
      createBarcodeElement('1Z9999999999999999', {
        x: 8 * MM, y: 108 * MM, width: 84 * MM, height: 28 * MM,
        barcodeFormat: 'CODE128',
      }),
    ],
  },
  {
    id: 'cable',
    name: 'Cable label',
    description: 'Short identifier for a narrow flag label',
    labelSize: { width: 40, height: 12 },
    build: () => [
      createTextElement('{{SN}}', {
        x: 2 * MM, y: 2 * MM, width: 36 * MM, height: 8 * MM,
        fontSize: 26, fontWeight: 'bold', align: 'center', verticalAlign: 'middle',
        noWrap: true,
      }),
    ],
  },
  {
    id: 'storage-jar',
    name: 'Storage jar',
    description: 'Contents and a date stamped at print time',
    labelSize: { width: 50, height: 30 },
    build: () => [
      createTextElement('Contents', {
        x: 4 * MM, y: 4 * MM, width: 42 * MM, height: 10 * MM,
        fontSize: 28, fontWeight: 'bold', align: 'center', verticalAlign: 'middle',
      }),
      createTextElement('[[date]]', {
        x: 4 * MM, y: 18 * MM, width: 42 * MM, height: 7 * MM,
        fontSize: 16, align: 'center', verticalAlign: 'middle',
      }),
    ],
  },
  {
    id: 'freezer',
    name: 'Freezer',
    description: 'What it is and the day you froze it',
    labelSize: { width: 50, height: 30 },
    build: () => [
      createIconElement('frozen', { x: 2 * MM, y: 3 * MM, width: 12 * MM, height: 12 * MM }),
      createTextElement('Chicken soup', {
        x: 15 * MM, y: 3 * MM, width: 33 * MM, height: 12 * MM,
        fontSize: 26, fontWeight: 'bold', verticalAlign: 'middle', autoScale: true,
      }),
      createShapeElement('line', { x: 3 * MM, y: 17 * MM, width: 44 * MM, height: 2 }),
      createTextElement('Frozen [[date]]', {
        x: 3 * MM, y: 19 * MM, width: 44 * MM, height: 8 * MM,
        fontSize: 20, align: 'center', verticalAlign: 'middle',
      }),
    ],
  },
  {
    id: 'price-tag',
    name: 'Price tag',
    description: 'Product, price and a UPC-A barcode',
    labelSize: { width: 50, height: 30 },
    build: () => [
      createTextElement('Product name', {
        x: 2 * MM, y: 1 * MM, width: 46 * MM, height: 6 * MM,
        fontSize: 18, align: 'center', verticalAlign: 'middle',
      }),
      createTextElement('$9.99', {
        x: 2 * MM, y: 6.5 * MM, width: 46 * MM, height: 9 * MM,
        fontSize: 46, fontWeight: 'bold', align: 'center', verticalAlign: 'middle',
      }),
      createBarcodeElement('036000291452', {
        x: 8 * MM, y: 17 * MM, width: 34 * MM, height: 12 * MM,
        barcodeFormat: 'UPC',
      }),
    ],
  },
  {
    id: 'fragile',
    name: 'Fragile',
    description: 'Handling symbols for a parcel',
    labelSize: { width: 70, height: 50 },
    build: () => [
      createShapeElement('rectangle', {
        x: 2 * MM, y: 2 * MM, width: 66 * MM, height: 46 * MM,
        fill: 'none', stroke: 'black', strokeWidth: 6, cornerRadius: 16,
      }),
      createIconElement('fragile', { x: 5 * MM, y: 6 * MM, width: 19 * MM, height: 19 * MM }),
      createIconElement('this-way-up', { x: 26 * MM, y: 6 * MM, width: 19 * MM, height: 19 * MM }),
      createIconElement('keep-dry', { x: 46 * MM, y: 6 * MM, width: 19 * MM, height: 19 * MM }),
      createTextElement('FRAGILE', {
        x: 5 * MM, y: 26 * MM, width: 60 * MM, height: 13 * MM,
        fontSize: 76, fontWeight: 'bold', align: 'center', verticalAlign: 'middle', noWrap: true,
      }),
      createTextElement('Handle with care', {
        x: 5 * MM, y: 39 * MM, width: 60 * MM, height: 6 * MM,
        fontSize: 26, align: 'center', verticalAlign: 'middle',
      }),
    ],
  },
  {
    id: 'breaker',
    name: 'Electrical panel',
    description: 'Breaker number and what it feeds',
    labelSize: { width: 40, height: 12 },
    build: () => [
      createIconElement('bolt', { x: 0.5 * MM, y: 2 * MM, width: 8 * MM, height: 8 * MM }),
      createTextElement('12', {
        x: 8.5 * MM, y: 1 * MM, width: 10 * MM, height: 10 * MM,
        fontSize: 44, fontWeight: 'bold', align: 'center', verticalAlign: 'middle', noWrap: true,
      }),
      createTextElement('Kitchen outlets', {
        x: 19.5 * MM, y: 1 * MM, width: 20 * MM, height: 10 * MM,
        fontSize: 22, verticalAlign: 'middle',
      }),
    ],
  },
  {
    id: 'high-voltage',
    name: 'High voltage',
    description: 'Warning for an enclosure or a door',
    labelSize: { width: 50, height: 30 },
    build: () => [
      createShapeElement('rectangle', { x: 1 * MM, y: 1 * MM, width: 48 * MM, height: 10 * MM }),
      createTextElement('DANGER', {
        x: 1 * MM, y: 1 * MM, width: 48 * MM, height: 10 * MM, color: 'white',
        fontSize: 48, fontWeight: 'bold', align: 'center', verticalAlign: 'middle', noWrap: true,
      }),
      createIconElement('high-voltage', { x: 2 * MM, y: 12 * MM, width: 17 * MM, height: 17 * MM }),
      createTextElement('High voltage', {
        x: 20 * MM, y: 12 * MM, width: 28 * MM, height: 17 * MM,
        fontSize: 42, fontWeight: 'bold', verticalAlign: 'middle',
      }),
    ],
  },
  {
    id: 'wifi',
    name: 'Guest Wi-Fi',
    description: 'Scan to join, once you fill in your details',
    labelSize: { width: 60, height: 40 },
    build: () => [
      createQRElement('WIFI:T:WPA;S:Your network;P:your password;;', {
        x: 2 * MM, y: 6 * MM, width: 28 * MM, height: 28 * MM,
      }),
      createIconElement('wifi', { x: 38 * MM, y: 3 * MM, width: 13 * MM, height: 13 * MM }),
      createTextElement('Your network', {
        x: 31 * MM, y: 16 * MM, width: 28 * MM, height: 9 * MM,
        fontSize: 20, fontWeight: 'bold', align: 'center', verticalAlign: 'middle',
      }),
      createTextElement('your password', {
        x: 31 * MM, y: 25 * MM, width: 28 * MM, height: 9 * MM,
        fontSize: 18, align: 'center', verticalAlign: 'middle',
      }),
    ],
  },
  {
    id: 'parts-bin',
    name: 'Parts bin',
    description: 'Size, type and a QR code to reorder',
    labelSize: { width: 50, height: 25 },
    build: () => [
      createIconElement('screw', { x: 1.5 * MM, y: 2 * MM, width: 9 * MM, height: 9 * MM }),
      createTextElement('M3 x 12', {
        x: 11 * MM, y: 2 * MM, width: 20 * MM, height: 9 * MM,
        fontSize: 32, fontWeight: 'bold', verticalAlign: 'middle', noWrap: true,
      }),
      createTextElement('Socket head\nstainless', {
        x: 2 * MM, y: 12 * MM, width: 29 * MM, height: 11 * MM,
        fontSize: 22, verticalAlign: 'middle',
      }),
      createQRElement('https://example.com/m3x12', {
        x: 32 * MM, y: 4 * MM, width: 17 * MM, height: 17 * MM,
      }),
    ],
  },
  {
    id: 'name-badge',
    name: 'Name badge',
    description: 'Hello, my name is...',
    labelSize: { width: 70, height: 50 },
    build: () => [
      createShapeElement('rectangle', { x: 1 * MM, y: 1 * MM, width: 68 * MM, height: 18 * MM, cornerRadius: 12 }),
      createTextElement('HELLO', {
        x: 1 * MM, y: 2 * MM, width: 68 * MM, height: 10 * MM, color: 'white',
        fontSize: 58, fontWeight: 'bold', align: 'center', verticalAlign: 'middle', noWrap: true,
      }),
      createTextElement('my name is', {
        x: 1 * MM, y: 12 * MM, width: 68 * MM, height: 6 * MM, color: 'white',
        fontSize: 26, align: 'center', verticalAlign: 'middle',
      }),
      createTextElement('{{Name}}', {
        x: 3 * MM, y: 21 * MM, width: 64 * MM, height: 26 * MM,
        fontSize: 80, fontWeight: 'bold', align: 'center', verticalAlign: 'middle', autoScale: true, noWrap: true,
      }),
    ],
  },
];

/**
 * Look up a starter by id
 * @param {string} id - Starter id
 * @returns {Object|undefined}
 */
export function getStarter(id) {
  return STARTERS.find(s => s.id === id);
}
