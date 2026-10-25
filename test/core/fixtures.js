import { RETAINED, createMask } from "../../web/core/mask.js";
import { createRectangularFrameMask } from "../../web/core/frame.js";
import { placeSlatHighlights } from "../../web/core/slat-highlights.js";

/** Synthetic diagonal bars meeting solid letterbox material on an 800 mm sheet. */
export function diagonalSlatSpanFixture({ angleDeg = -55, varyingWidth = false } = {}) {
  const sheet = { widthMm: 800, heightMm: 800 };
  const mask = createMask(1600, 1600);
  const bounds = { left: 30, top: 150, right: 770, bottom: 650 };
  const angle = angleDeg * Math.PI / 180;
  const along = { x: Math.cos(angle), y: Math.sin(angle) };
  const across = { x: -along.y, y: along.x };
  const pitchMm = 14;
  const corners = [[0, 0], [800, 0], [800, 800], [0, 800]];
  const offsets = corners.map(([x, y]) => x * across.x + y * across.y);
  const first = Math.floor(Math.min(...offsets) / pitchMm) * pitchMm;
  const pattern = { origin: { x: across.x * first, y: across.y * first },
    pitchMm, count: Math.ceil((Math.max(...offsets) - first) / pitchMm) + 1 };
  for (let y = 0; y < mask.height; y += 1) for (let x = 0; x < mask.width; x += 1) {
    const px = (x + 0.5) / 2; const py = (y + 0.5) / 2;
    const offset = px * across.x + py * across.y;
    const inArtwork = px >= bounds.left && px < bounds.right && py >= bounds.top && py < bounds.bottom;
    const width = 5 + (varyingWidth ? 2 * (0.5 + 0.5 * Math.sin(py / 40)) : 0);
    mask.data[y * mask.width + x] = !inArtwork || Math.abs(offset - Math.round(offset / pitchMm) * pitchMm) <= width / 2 ? 1 : 0;
  }
  // Independent analytic line/rectangle intersections for testing coverage.
  const segments = [];
  for (let bar = 0; bar < pattern.count; bar += 1) {
    const offset = first + bar * pitchMm;
    const center = { x: across.x * offset, y: across.y * offset };
    let minimum = -Infinity; let maximum = Infinity;
    for (const [axis, low, high] of [['x', bounds.left, bounds.right], ['y', bounds.top, bounds.bottom]]) {
      const firstHit = (low - center[axis]) / along[axis];
      const lastHit = (high - center[axis]) / along[axis];
      minimum = Math.max(minimum, Math.min(firstHit, lastHit));
      maximum = Math.min(maximum, Math.max(firstHit, lastHit));
    }
    if (maximum > minimum) segments.push({ acrossMm: offset, minimumAlongMm: minimum, maximumAlongMm: maximum });
  }
  const anchorMask = createRectangularFrameMask(mask.width, mask.height, { thicknessMm: 30 }, sheet);
  const config = { sheet, anchorMask, widthMm: 6, minimumWebMm: 3, barAngleDeg: angleDeg,
    slatPitchMm: pitchMm, slatPattern: pattern, maximumUnsupportedSpanMm: 250, organicVariation: 0.75 };
  return { mask, sheet, anchorMask, config, along, across, segments };
}

/** A synthetic tone pattern with narrow light bars and narrow dark slots. */
export function unsafeSlatFixture(angleDeg = -55) {
  const mask = createMask(240, 160);
  const sheet = { widthMm: 120, heightMm: 80 };
  const angle = angleDeg * Math.PI / 180;
  const nx = -Math.sin(angle); const ny = Math.cos(angle);
  const corners = [[0, 0], [120, 0], [120, 80], [0, 80]];
  const minAcross = Math.min(...corners.map(([x, y]) => nx * x + ny * y)) - 5;
  const count = Math.ceil((Math.max(...corners.map(([x, y]) => nx * x + ny * y)) - minAcross) / 10) + 1;
  const pattern = { origin: { x: nx * minAcross, y: ny * minAcross }, pitchMm: 10, count,
    minimumWebMm: 3, minimumOpeningMm: 3, footprint: corners.map(([x, y]) => ({ x, y })) };
  for (let y = 0; y < mask.height; y += 1) for (let x = 0; x < mask.width; x += 1) {
    const px = (x + 0.5) / 2; const py = (y + 0.5) / 2;
    const across = nx * px + ny * py - minAcross;
    const along = Math.cos(angle) * px + Math.sin(angle) * py;
    const width = 1.5 + 7 * (0.5 + 0.5 * Math.sin(along / 11)) ** 2;
    mask.data[y * mask.width + x] = Math.abs(across - Math.round(across / 10) * 10) < width / 2 ? 1 : 0;
  }
  const highlights = { version: 1, coordinateSpace: 'normalized-source', angleDeg, regions: [],
    pattern: { origin: [pattern.origin.x / 120, pattern.origin.y / 80], pitch: 10 / 120,
      count, minimumWeb: 3 / 120, minimumOpening: 3 / 120 } };
  return { mask, sheet, highlights, guide: { coordinateSpace: 'sheet-mm', angleDeg, regions: [], pattern } };
}

/**
 * Creates a semantic mask from readable rows. `#` is retained material and
 * every other character is removed material.
 *
 * @param {string[] | string} source
 */
export function maskFromAscii(source) {
  const rows = Array.isArray(source)
    ? source
    : source.trim().split(/\r?\n/).map((row) => row.trim());
  if (rows.length === 0 || rows[0].length === 0 || rows.some((row) => row.length !== rows[0].length)) {
    throw new Error("ASCII fixture rows must form a non-empty rectangle");
  }
  const mask = createMask(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((value, x) => {
      if (value === "#") mask.data[y * mask.width + x] = RETAINED;
    });
  });
  return mask;
}

/**
 * A thick outer frame, a solid central payload, and a one-cell material bridge.
 * It is connected initially but the bridge disappears under modest erosion.
 */
export function narrowBridgeFixture() {
  const mask = createMask(15, 15);
  for (let y = 0; y < 15; y += 1) {
    for (let x = 0; x < 15; x += 1) {
      const frame = x < 3 || y < 3 || x >= 12 || y >= 12;
      const payload = x >= 6 && x <= 8 && y >= 6 && y <= 8;
      const bridge = x === 7 && y >= 9 && y <= 11;
      if (frame || payload || bridge) mask.data[y * mask.width + x] = RETAINED;
    }
  }
  return mask;
}

/** @param {Array<[number, number, number, number]>} pixels */
export function rgbaFixture(pixels) {
  const data = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach((pixel, index) => data.set(pixel, index * 4));
  return { width: pixels.length, height: 1, data };
}

export function mixedSlatFixture() {
  const mask = createMask(320, 240);
  const sheet = { widthMm: 192, heightMm: 144 };
  const angle = -55 * Math.PI / 180;
  const cosine = Math.cos(angle); const sine = Math.sin(angle);
  const along = (x, y) => cosine * (x - 96) + sine * (y - 72);
  for (let y = 0; y < mask.height; y += 1) {
    for (let x = 0; x < mask.width; x += 1) {
      const px = (x + 0.5) * 0.6; const py = (y + 0.5) * 0.6;
      const t = along(px, py);
      const across = -sine * (px - 96) + cosine * (py - 72);
      const width = t < -10 ? 3 : 9 + 1.5 * Math.sin(t * 1.3) + 0.5 * Math.cos(t * 3);
      const frame = x < 12 || y < 12 || x >= mask.width - 12 || y >= mask.height - 12;
      mask.data[y * mask.width + x] = frame || Math.abs(across) < width / 2 ? 1 : 0;
    }
  }
  const region = [];
  for (const [across, t] of [[-20, -150], [20, -150], [20, -12], [-20, -12]]) {
    region.push((96 - sine * across + cosine * t) / 192, (72 + cosine * across + sine * t) / 144);
  }
  const highlights = { version: 1, coordinateSpace: 'normalized-source', angleDeg: -55, regions: [region] };
  const placed = placeSlatHighlights(highlights, { width: 320, height: 240 },
    { x: 0, y: 0, width: 320, height: 240 },
    { xMm: 0, yMm: 0, widthMm: 192, heightMm: 144, rotationDeg: 0 });
  return { mask, sheet, highlights, placed, along };
}
