/**
 * Labels as links
 *
 * The whole design travels in the part of the address after the #, which
 * browsers never send to a server. Nothing is uploaded and nothing expires.
 *
 * A link can come from anyone, so decoding trusts none of it: only known
 * properties survive, each checked for type and range, with fresh ids.
 */

import { generateId } from './elements.js?v=102';
import { LABEL, MULTI_LABEL } from './constants.js?v=106';
import { getIcon, iconDataUrl } from './icons.js?v=1';

const PREFIX = '#label=1.';

/** Past this, some chat apps and forums cut the link short */
export const LONG_LINK = 4000;
/** Past this, a file is the better way to send it */
export const MAX_LINK = 60000;

const MAX_JSON_BYTES = 2_000_000;

/** What a label from a link may hold: enough for any real one, not enough to hang the page */
const LINK_LIMITS = { elements: 200, records: 2000, fields: 40, text: 3000 };
/** A file is the user's own, so nothing they could have made should be cut */
export const FILE_LIMITS = { elements: 5000, records: 50000, fields: 500, text: 100000 };
const IMAGE_SOURCE = /^data:image\/(png|jpeg|gif|webp|bmp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

// ---------------------------------------------------------------------------
// Checking
// ---------------------------------------------------------------------------

const number = (min, max) => v => {
  const n = typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : undefined;
};
const text = v => (typeof v === 'string' ? v : undefined);
const flag = v => (typeof v === 'boolean' ? v : undefined);
const oneOf = (...allowed) => v => (allowed.includes(v) ? v : undefined);
const matching = pattern => v => (typeof v === 'string' && pattern.test(v) ? v : undefined);

const COMMON = {
  zone: number(0, MULTI_LABEL.MAX_LABELS_ACROSS - 1),
  x: number(-5000, 5000),
  y: number(-5000, 5000),
  width: number(1, 5000),
  height: number(1, 5000),
  rotation: number(-360, 360),
};

const BY_TYPE = {
  text: {
    text,
    fontSize: number(1, 1000),
    color: oneOf('black', 'white'),
    align: oneOf('left', 'center', 'right'),
    verticalAlign: oneOf('top', 'middle', 'bottom'),
    fontFamily: matching(/^[\p{L}\p{N} ,'"_.()+-]{1,200}$/u),
    fontWeight: oneOf('normal', 'bold'),
    fontStyle: oneOf('normal', 'italic'),
    textDecoration: oneOf('none', 'underline'),
    background: oneOf('transparent', 'white', 'black'),
    noWrap: flag,
    clipOverflow: flag,
    autoScale: flag,
  },
  image: {
    imageData: matching(IMAGE_SOURCE),
    iconName: matching(/^[a-z0-9-]{1,40}$/),
    naturalWidth: number(1, 20000),
    naturalHeight: number(1, 20000),
    lockAspectRatio: flag,
    dither: oneOf('auto', 'none', 'threshold', 'floyd-steinberg', 'atkinson', 'ordered'),
    brightness: number(-100, 100),
    contrast: number(-100, 100),
  },
  barcode: {
    barcodeData: text,
    barcodeFormat: oneOf('CODE128', 'EAN13', 'UPC', 'CODE39'),
    showText: flag,
    textFontSize: number(1, 200),
    textBold: flag,
  },
  qr: { qrData: text },
  shape: {
    shapeType: oneOf('rectangle', 'ellipse', 'line', 'triangle'),
    fill: matching(/^(none|white|black|dither-(\d{1,2}|light|medium|dark))$/),
    stroke: oneOf('none', 'black', 'white'),
    strokeWidth: number(0, 200),
    cornerRadius: number(0, 1000),
  },
};

// Without these an element cannot be drawn
const REQUIRED = {
  text: ['text', 'fontSize'],
  image: ['imageData'],
  barcode: ['barcodeData'],
  qr: ['qrData'],
  shape: ['shapeType'],
};

const isObject = v => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The properties of `source` that pass their check */
function pick(source, checks) {
  const out = {};
  for (const [key, check] of Object.entries(checks)) {
    const value = Object.hasOwn(source, key) ? check(source[key]) : undefined;
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function cleanElement(source, groups, limits) {
  if (!isObject(source) || !Object.hasOwn(BY_TYPE, source.type)) return null;

  const element = { type: source.type, zone: 0, rotation: 0, ...pick(source, { ...COMMON, ...BY_TYPE[source.type] }) };

  for (const key of ['text', 'barcodeData', 'qrData']) {
    if (element[key]) element[key] = element[key].slice(0, limits.text);
  }

  // Icons travel by name, which keeps the link short
  if (element.iconName) {
    if (getIcon(element.iconName)) element.imageData = iconDataUrl(element.iconName);
    else delete element.iconName;
  }

  const required = ['x', 'y', 'width', 'height', ...REQUIRED[element.type]];
  if (required.some(key => element[key] === undefined)) return null;

  if (typeof source.groupId === 'string') {
    if (!groups.has(source.groupId)) groups.set(source.groupId, generateId());
    element.groupId = groups.get(source.groupId);
  }
  return { id: generateId(), ...element };
}

function cleanRecord(source, limits) {
  if (!isObject(source)) return null;
  // fromEntries defines plain properties, so a "__proto__" field stays data
  return Object.fromEntries(Object.entries(source)
    .slice(0, limits.fields)
    .map(([key, value]) => [key.slice(0, 100), (text(typeof value === 'number' ? String(value) : value) ?? '').slice(0, limits.text)]));
}

/**
 * A design that is safe to open, from anything
 * @param {*} source - Parsed JSON of unknown origin
 * @param {Object} limits - LINK_LIMITS or FILE_LIMITS
 * @returns {Object|null} As buildDesignData produces, plus `name`; null if there is no label in it
 */
export function cleanDesign(source, limits = LINK_LIMITS) {
  if (!isObject(source) || !Array.isArray(source.elements) || !isObject(source.labelSize)) return null;

  const labelSize = pick(source.labelSize, {
    // Rolls and tape run past the longest preset
    width: number(5, LABEL.MAX_WIDTH * 2),
    height: number(5, LABEL.MAX_HEIGHT * 3),
    round: flag,
    continuous: flag,
  });
  if (!labelSize.width || !labelSize.height) return null;

  const groups = new Map();
  const elements = source.elements.slice(0, limits.elements).map(e => cleanElement(e, groups, limits)).filter(Boolean);
  if (elements.length === 0) return null;

  const design = { elements, labelSize };
  if (typeof source.name === 'string' && source.name.trim()) design.name = source.name.trim().slice(0, 100);

  if (Array.isArray(source.templateData)) {
    const records = source.templateData.slice(0, limits.records).map(r => cleanRecord(r, limits)).filter(Boolean);
    if (records.length > 0) design.templateData = records;
  }

  if (isObject(source.multiLabel) && source.multiLabel.enabled === true) {
    const multi = pick(source.multiLabel, {
      labelWidth: number(1, LABEL.MAX_WIDTH),
      labelHeight: number(1, LABEL.MAX_HEIGHT),
      labelsAcross: v => {
        const n = number(MULTI_LABEL.MIN_LABELS_ACROSS, MULTI_LABEL.MAX_LABELS_ACROSS)(v);
        return n === undefined ? undefined : Math.round(n);
      },
      gapMm: number(0, 50),
      cloneMode: flag,
    });
    if (multi.labelWidth && multi.labelHeight && multi.labelsAcross) {
      design.multiLabel = { gapMm: 0, cloneMode: true, ...multi, enabled: true };
    }
  }
  return design;
}

// ---------------------------------------------------------------------------
// Packing
// ---------------------------------------------------------------------------

const through = (bytes, transform) => new Blob([bytes]).stream().pipeThrough(transform);

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

/** Unpack, giving up on anything that would swell to an unreasonable size */
async function inflate(bytes) {
  const reader = through(bytes, new DecompressionStream('deflate')).getReader();
  const decoder = new TextDecoder();
  let json = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return json + decoder.decode();
    size += value.length;
    if (size > MAX_JSON_BYTES) {
      await reader.cancel();
      throw new Error('Shared label is too large');
    }
    json += decoder.decode(value, { stream: true });
  }
}

/**
 * Make a link that opens this design
 * @param {Object} design - As buildDesignData produces, plus `name`
 * @param {Object} options
 * @param {boolean} options.includeData - Also send the rows of data
 * @param {string} options.base - Address of the app
 * @returns {Promise<string>}
 */
export async function createShareLink(design, { includeData = false, base }) {
  const packed = {
    name: design.name || undefined,
    labelSize: design.labelSize,
    multiLabel: design.multiLabel,
    templateData: includeData ? design.templateData : undefined,
    elements: design.elements.map(({ id, imageData, ...element }) => {
      for (const key of ['x', 'y', 'width', 'height', 'rotation']) {
        if (typeof element[key] === 'number') element[key] = Math.round(element[key] * 100) / 100;
      }
      return element.iconName && getIcon(element.iconName) ? element : { ...element, imageData };
    }),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(packed));
  const deflated = await new Response(through(bytes, new CompressionStream('deflate'))).arrayBuffer();
  return `${base}${PREFIX}${toBase64Url(new Uint8Array(deflated))}`;
}

/** Whether an address fragment holds a label */
export function isShareHash(hash) {
  return typeof hash === 'string' && hash.startsWith('#label=');
}

/**
 * Read the label out of an address fragment
 * @param {string} hash - location.hash
 * @returns {Promise<Object>} A checked design
 * @throws If it is damaged, cut short, too large or not a label
 */
export async function readShareHash(hash) {
  if (!hash.startsWith(PREFIX)) throw new Error('This link needs a newer version of LabelForge');
  const design = cleanDesign(JSON.parse(await inflate(fromBase64Url(hash.slice(PREFIX.length)))));
  if (!design) throw new Error('There is no label in this link');
  return design;
}
