/**
 * Print position adjustment
 *
 * Printers differ in where they start a label, sometimes by a millimetre or
 * more. The finished raster is shifted rather than the design, so the label on
 * screen stays as drawn and every kind of element moves together.
 */

export const MAX_OFFSET_MM = 10;

/** Width the test frame keeps from each edge of the label */
export const TEST_FRAME_MM = 2;

/**
 * A usable offset from whatever was stored or typed
 * @param {*} mm
 * @returns {number} Millimetres, 0 if it is not a number
 */
export function clampOffset(mm) {
  const value = Number(mm);
  if (!Number.isFinite(value)) return 0;
  return Math.max(-MAX_OFFSET_MM, Math.min(MAX_OFFSET_MM, value));
}

/**
 * Move a 1-bit raster within its own bounds
 *
 * The size stays the same, so the printer still feeds exactly one label.
 * What is pushed past an edge is lost, and the space left behind is blank.
 * @param {Object} raster - { data, widthBytes, heightLines }
 * @param {number} right - Dots to the right, negative for left
 * @param {number} down - Dots down, negative for up
 * @returns {Object} A raster of the same size
 */
export function shiftRaster(raster, right, down) {
  if (!right && !down) return raster;

  const { data, widthBytes, heightLines } = raster;
  const out = new Uint8Array(data.length);
  const bytes = Math.floor(right / 8);
  const bits = right - bytes * 8;

  for (let y = 0; y < heightLines; y++) {
    const from = y - down;
    if (from < 0 || from >= heightLines) continue;

    for (let x = 0; x < widthBytes; x++) {
      const at = x - bytes;
      const here = at >= 0 && at < widthBytes ? data[from * widthBytes + at] : 0;
      const before = at >= 1 && at <= widthBytes ? data[from * widthBytes + at - 1] : 0;
      out[y * widthBytes + x] = bits ? (here >> bits) | (before << (8 - bits)) : here;
    }
  }

  return { ...raster, data: out };
}
