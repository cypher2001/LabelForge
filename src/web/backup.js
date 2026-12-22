/**
 * Everything LabelForge keeps in this browser, as one file
 *
 * A backup is read as carefully as a shared link: only known things survive,
 * each checked. Restoring adds. A saved design is never replaced by one from
 * a backup, and a numbered run never goes back to numbers already printed.
 */

import { STORAGE_KEYS, MULTI_LABEL, LABEL, PRINT } from './constants.js?v=106';
import { FILE_LIMITS, cleanDesign } from './share.js?v=2';
import { clampOffset } from './print-offset.js?v=1';
import { extractFields } from './templates.js?v=105';
import { UNITS } from './units.js?v=3';
import { getAvailableLabelPresets, getAvailableProtocols } from './printer.js?v=136';

const APP = 'LabelForge';
const VERSION = 1;

const KEYS = {
  designs: STORAGE_KEYS.DESIGNS,
  presets: STORAGE_KEYS.MULTI_LABEL_PRESETS,
  printers: STORAGE_KEYS.CUSTOM_PRINTERS,
  printSettings: 'phomymo_print_settings',
  devices: STORAGE_KEYS.DEVICE_MAPPING,
  grid: 'phomymo_grid',
  series: 'phomymo_series',
  theme: 'phomymo_theme',
  colorway: 'phomymo_colorway',
};

const isObject = v => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v, max = 100) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
const inRange = (v, min, max) => typeof v === 'number' && v >= min && v <= max;
const isWhole = (v, min, max) => Number.isInteger(v) && inRange(v, min, max);

/** Entries of an untrusted map, without the one name that is not just a name */
const entries = map => (isObject(map) ? Object.entries(map).filter(([name]) => name !== '__proto__') : []);

/** The properties of `source` whose check says yes */
function keep(source, checks) {
  const out = {};
  if (!isObject(source)) return out;
  for (const [key, check] of Object.entries(checks)) {
    if (Object.hasOwn(source, key) && check(source[key])) out[key] = source[key];
  }
  return out;
}

function read(key) {
  const stored = localStorage.getItem(key);
  if (stored === null) return undefined;
  try {
    return JSON.parse(stored);
  } catch {
    // The theme and colorway are bare words
    return stored;
  }
}

/** What a design holds, leaving out ids and dates, to tell whether two are the same */
function fingerprint(design) {
  const clean = cleanDesign(design, FILE_LIMITS);
  if (!clean) return null;
  const groups = [];
  const elements = clean.elements.map(({ id, groupId, ...element }) => {
    if (groupId && !groups.includes(groupId)) groups.push(groupId);
    return { ...element, group: groupId ? groups.indexOf(groupId) : -1 };
  });
  return JSON.stringify({ ...clean, name: undefined, elements });
}

/**
 * Collect everything
 * @param {Object|null} open - The label on screen, as buildDesignData produces, plus `name`
 * @returns {{json: string, designs: number}}
 */
export function createBackup(open = null) {
  const backup = { app: APP, kind: 'backup', version: VERSION, createdAt: new Date().toISOString() };
  for (const [name, key] of Object.entries(KEYS)) backup[name] = read(key);

  // The label on screen may not have been saved yet
  if (open?.elements.length > 0) {
    const print = fingerprint(open);
    if (!Object.values(backup.designs || {}).some(design => fingerprint(design) === print)) backup.openLabel = open;
  }
  return {
    json: JSON.stringify(backup),
    designs: Object.keys(backup.designs || {}).length + (backup.openLabel ? 1 : 0),
  };
}

/** Whether parsed JSON says it is a backup, readable or not */
export function isBackup(data) {
  return isObject(data) && data.app === APP && data.kind === 'backup';
}

function cleanPrinter(source) {
  const protocols = getAvailableProtocols().map(p => p.value);
  const labels = getAvailableLabelPresets().map(p => p.value);
  const printer = keep(source, {
    id: v => typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v),
    name: v => isText(v),
    group: v => isText(v),
    description: v => typeof v === 'string' && v.length <= 300,
    protocol: v => protocols.includes(v),
    widthBytes: v => v === null || isWhole(v, 1, 1000),
    dpi: v => isWhole(v, 50, 1200),
    alignment: v => ['left', 'center', 'right'].includes(v),
    verticalOffsetDots: v => isWhole(v, 0, 200),
    rotated: v => typeof v === 'boolean',
    tape: v => typeof v === 'boolean',
    tapeWidths: v => v === null || (Array.isArray(v) && v.every(w => isWhole(w, 1, 200))),
    defaultTapeWidth: v => v === null || isWhole(v, 1, 200),
    namePatterns: v => Array.isArray(v) && v.length <= 100 && v.every(p => isText(p)),
    labelPresets: v => labels.includes(v),
  });
  return printer.id && printer.name && printer.protocol ? { group: 'Custom Printers', ...printer, builtin: false } : null;
}

const cleanPreset = source => {
  const preset = keep(source, {
    labelWidth: v => inRange(v, 1, LABEL.MAX_WIDTH),
    labelHeight: v => inRange(v, 1, LABEL.MAX_HEIGHT),
    labelsAcross: v => isWhole(v, MULTI_LABEL.MIN_LABELS_ACROSS, MULTI_LABEL.MAX_LABELS_ACROSS),
    gapMm: v => inRange(v, 0, 50),
  });
  return Object.keys(preset).length === 4 ? preset : null;
};

function cleanSettings(data) {
  const settings = {};

  const print = keep(data.printSettings, {
    density: v => isWhole(v, 1, 8),
    copies: v => isWhole(v, PRINT.MIN_COPIES, PRINT.MAX_COPIES),
    feed: v => isWhole(v, 0, 1000),
    printerModel: v => isText(v),
    units: v => Object.values(UNITS).includes(v),
    offsetX: v => clampOffset(v) === v,
    offsetY: v => clampOffset(v) === v,
  });
  if (Object.keys(print).length > 0) settings.printSettings = print;

  const devices = entries(data.devices)
    .filter(([, model]) => isText(model) || (isObject(model) && isWhole(model.tapeWidth, 1, 200)))
    .map(([name, model]) => [name, isObject(model) ? { tapeWidth: model.tapeWidth } : model]);
  if (devices.length > 0) settings.devices = Object.fromEntries(devices);

  const grid = keep(data.grid, {
    enabled: v => typeof v === 'boolean',
    snap: v => typeof v === 'boolean',
    rulers: v => typeof v === 'boolean',
    sizeMm: v => inRange(v, 0.5, 50),
  });
  if (Object.keys(grid).length > 0) settings.grid = grid;

  if (['light', 'dark'].includes(data.theme)) settings.theme = data.theme;
  if (['ember', 'ocean', 'forest', 'orchid', 'graphite'].includes(data.colorway)) settings.colorway = data.colorway;
  return settings;
}

/** How each numbered field was set up, and where its last run ended */
function cleanSeries(data) {
  if (!isObject(data)) return null;
  const config = entries(data.config).map(([field, source]) => [field, keep(source, {
    mode: v => ['number', 'fixed'].includes(v),
    start: Number.isFinite,
    step: Number.isFinite,
    pad: v => isWhole(v, 0, 12),
    prefix: v => typeof v === 'string' && v.length <= 1000,
    suffix: v => typeof v === 'string' && v.length <= 1000,
    value: v => typeof v === 'string' && v.length <= 10000,
  })]);
  const memory = entries(data.memory)
    .map(([field, source]) => [field, keep(source, { last: Number.isFinite, next: Number.isFinite, updatedAt: Number.isFinite })])
    .filter(([, run]) => Object.keys(run).length === 3);
  return config.length + memory.length > 0
    ? { config: Object.fromEntries(config), memory: Object.fromEntries(memory) }
    : null;
}

/**
 * Check a backup and say what is in it
 * @param {*} data - Parsed JSON for which isBackup is true
 * @returns {Object} { createdAt, designs: [[name, design]], printers, presets, settings, series, unreadable }
 * @throws If it was made by a newer version
 */
export function readBackup(data) {
  if (!(data.version <= VERSION)) throw new Error('This backup needs a newer version of LabelForge');

  let unreadable = 0;
  const checked = (list, clean) => list.map(([name, source]) => [name, clean(source)]).filter(([, value]) => {
    if (!value) unreadable++;
    return value;
  });

  const checkDesign = (source) => {
    const design = cleanDesign(source, FILE_LIMITS);
    if (!design) return null;
    unreadable += source.elements.length - design.elements.length;
    delete design.name;
    const templateFields = extractFields(design.elements);
    if (templateFields.length > 0) Object.assign(design, { isTemplate: true, templateFields });
    return { ...design, savedAt: inRange(source.savedAt, 0, Date.now()) ? source.savedAt : Date.now() };
  };

  const designs = checked(entries(data.designs), checkDesign);
  if (isObject(data.openLabel)) {
    const name = isText(data.openLabel.name) ? `${data.openLabel.name} (unsaved changes)` : 'Unsaved label';
    designs.push(...checked([[name, data.openLabel]], checkDesign));
  }

  return {
    createdAt: Number.isNaN(Date.parse(data.createdAt)) ? null : new Date(data.createdAt),
    designs,
    printers: checked((Array.isArray(data.printers) ? data.printers : []).map(p => [p?.id, p]), cleanPrinter).map(([, p]) => p),
    presets: checked(entries(data.presets), cleanPreset),
    settings: cleanSettings(data),
    series: cleanSeries(data.series),
    unreadable,
  };
}

/** Add named items without replacing any: the same one is left, a different one gets a new name */
function addNamed(existing, incoming, isSame) {
  const all = { ...existing };
  let added = 0;
  let renamed = 0;
  for (const [name, item] of incoming) {
    let free = name;
    for (let n = 1; Object.hasOwn(all, free); n++) {
      if (isSame(all[free], item)) {
        free = null;
        break;
      }
      free = n === 1 ? `${name} (restored)` : `${name} (restored ${n})`;
    }
    if (free === null) continue;
    all[free] = item;
    added++;
    if (free !== name) renamed++;
  }
  return { all, added, renamed };
}

/**
 * Put a backup into this browser
 *
 * All of it or none of it: running out of space part way leaves everything
 * as it was.
 *
 * @param {Object} backup - From readBackup
 * @param {Object} options
 * @param {boolean} options.withSettings - Also replace the settings
 * @returns {{designs: number, renamed: number, printers: number}} How many were added
 * @throws If the browser has no room for it
 */
export function restoreBackup(backup, { withSettings }) {
  const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const designs = addNamed(read(KEYS.designs), backup.designs, (a, b) => fingerprint(a) === fingerprint(b));
  const presets = addNamed(read(KEYS.presets), backup.presets, sameJson);

  // A printer changed on this computer stays as it is here
  const here = read(KEYS.printers) || [];
  const printers = backup.printers.filter(p => !here.some(h => h.id === p.id));

  const changes = [];
  if (designs.added > 0) changes.push([KEYS.designs, designs.all]);
  if (presets.added > 0) changes.push([KEYS.presets, presets.all]);
  if (printers.length > 0) changes.push([KEYS.printers, [...here, ...printers]]);

  if (withSettings) {
    const { printSettings, grid, devices, theme, colorway } = backup.settings;
    if (printSettings) changes.push([KEYS.printSettings, { ...read(KEYS.printSettings), ...printSettings }]);
    if (grid) changes.push([KEYS.grid, { ...read(KEYS.grid), ...grid }]);
    if (devices) changes.push([KEYS.devices, { ...read(KEYS.devices), ...devices }]);
    if (theme) changes.push([KEYS.theme, theme]);
    if (colorway) changes.push([KEYS.colorway, colorway]);
  }

  if (backup.series) {
    const current = read(KEYS.series) || {};
    const memory = { ...current.memory };
    for (const [field, run] of Object.entries(backup.series.memory)) {
      if (!(memory[field]?.updatedAt >= run.updatedAt)) memory[field] = run;
    }
    changes.push([KEYS.series, { config: { ...backup.series.config, ...current.config }, memory }]);
  }

  const before = changes.map(([key]) => [key, localStorage.getItem(key)]);
  try {
    for (const [key, value] of changes) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch {
    // Make room first, so putting the old values back cannot fail too
    for (const [key] of before) localStorage.removeItem(key);
    for (const [key, value] of before) if (value !== null) localStorage.setItem(key, value);
    throw new Error('This browser does not have room for the backup. Nothing was changed');
  }
  return { designs: designs.added, renamed: designs.renamed, printers: printers.length };
}
