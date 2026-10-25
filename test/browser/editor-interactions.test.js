import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';

import { chromium } from 'playwright';

import { AuthService } from '../../server/auth.js';
import { initDatabase } from '../../server/db.js';
import { createApp } from '../../server/index.js';
import { mixedSlatFixture, unsafeSlatFixture } from '../core/fixtures.js';
import {
  CANDIDATE_PAYLOAD_VERSION,
  applyRasterLayers,
  buildDesignMask,
  createMask,
  createProject,
  encodeMask,
  maskFingerprint,
  serializeProject,
} from '../../web/core/index.js';

const projectRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kerfloom-browser-'));
const database = initDatabase(new DatabaseSync(':memory:'));
const auth = new AuthService(database, {
  adminToken: 'browser-test-admin-token',
  publicBaseUrl: 'http://127.0.0.1',
});
const app = createApp({
  db: database,
  auth,
  webDir: path.join(projectRoot, 'web'),
  shareDirectory: path.join(temporaryRoot, 'shares'),
  projectDirectory: path.join(temporaryRoot, 'projects'),
  projectEncryptionKey: 'browser-test-project-key'.repeat(4),
});

let browser;
let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
  await new Promise((resolve) => server?.close(resolve));
  database.close();
  fs.rmSync(temporaryRoot, { recursive: true, force: true });
});

function patternedMask(width, height, variant = 0) {
  const mask = createMask(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const stripe = variant === 0
        ? (x + Math.floor(y / 3)) % 9 < 4
        : (y + Math.floor(x / 4)) % 11 < 5;
      mask.data[y * width + x] = stripe ? 1 : 0;
    }
  }
  return mask;
}

function syntheticProject() {
  const sheet = { widthMm: 420, heightMm: 297 };
  const initialMask = patternedMask(96, 68, 0);
  const candidateMask = patternedMask(96, 68, 1);
  const candidateLayers = {
    painted: { keep: [0, 1, 2], remove: [95, 191] },
    manufacturingRepairs: {
      keep: [300, 301],
      remove: [400],
      enabled: true,
      stale: false,
      summary: { strategy: 'balanced', repairCount: 3 },
    },
  };
  const candidateSource = applyRasterLayers(candidateMask, candidateLayers);
  const candidateDesign = buildDesignMask(candidateSource, {
    sheet,
    frame: { enabled: false },
    bridges: [],
  }).mask;
  const commonControls = {
    cutStyle: 'line-art',
    threshold: '24',
    'measurement-unit': 'mm',
    'panel-width': '420',
    'panel-height': '297',
    'frame-width': '0',
    anchorEdge: [],
    'fit-artwork': false,
    'artwork-scale': '100',
    'artwork-rotation': '0',
    'artwork-offset-x': '0',
    'artwork-offset-y': '0',
  };
  return serializeProject(createProject({
    id: 'synthetic-browser-project',
    name: 'Synthetic browser fixture',
    sheet,
    frame: { enabled: false, thicknessMm: 0, sides: { top: false, right: false, bottom: false, left: false } },
    raster: { sourceMask: encodeMask(initialMask), baseMask: encodeMask(initialMask) },
    editor: {
      controls: commonControls,
      styleSettings: {},
      painted: { keep: [], remove: [] },
      manualEdits: [],
      manufacturingRepairs: { keep: [], remove: [], enabled: true, stale: false, summary: null },
      candidates: [{
        payloadVersion: CANDIDATE_PAYLOAD_VERSION,
        id: 'candidate-browser',
        name: 'Synthetic alternate',
        createdAt: '2026-09-01T12:00:00.000Z',
        controls: { ...commonControls, threshold: '72' },
        styleSettings: {},
        vectorDots: null,
        baseMask: encodeMask(candidateMask),
        painted: candidateLayers.painted,
        manualEdits: [],
        paintedFor: '96x68',
        manufacturingRepairs: candidateLayers.manufacturingRepairs,
        bridges: [],
        geometry: {
          sourceRasterKey: '96x68',
          designFingerprint: maskFingerprint(candidateDesign),
        },
        thumbnail: null,
        automaticSupportsStale: false,
      }],
      selectedCandidateId: null,
      automaticSupportsStale: false,
      projectSummary: {
        thumbnail: null,
        cutStyle: 'line-art',
        status: 'needs-validation',
        lastValidatedAt: null,
        lastExportedAt: null,
      },
    },
  }));
}

async function openEditor({ viewport = { width: 1280, height: 900 }, importProject = true, projectText = null } = {}) {
  const invite = auth.createInvite('Browser interaction test');
  const context = await browser.newContext({ viewport, serviceWorkers: 'block', acceptDownloads: true });
  const page = await context.newPage();
  const unexpectedRequests = [];
  const browserErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  page.on('pageerror', (error) => browserErrors.push(error.message));
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseUrl) await route.continue();
    else {
      unexpectedRequests.push(url.href);
      await route.abort('blockedbyclient');
    }
  });
  await page.goto(`${baseUrl}/#invite=${encodeURIComponent(invite.code)}`);
  await page.getByLabel('Name this device').fill('K01 browser');
  await page.getByRole('button', { name: 'Open Kerfspan' }).click();
  await page.locator('#app-main').waitFor({ state: 'visible' });
  await page.waitForFunction(() => typeof window.stencilCncIsBusy === 'function');
  if (importProject) {
    await page.locator('#file-input').setInputFiles({
      name: 'synthetic.stencil.json',
      mimeType: 'application/json',
      buffer: Buffer.from(projectText ?? syntheticProject()),
    });
    await page.locator('[data-candidate-id="candidate-browser"]').waitFor({ state: 'attached', timeout: 10_000 }).catch(async (error) => {
      const status = await page.locator('#app-status').textContent().catch(() => 'missing status');
      const notices = await page.locator('.toast').allTextContents().catch(() => []);
      const candidates = await page.locator('#candidate-list').textContent().catch(() => 'missing candidates');
      error.message += `\nApp status: ${status}\nNotices: ${notices.join(' | ')}\nCandidates: ${candidates}\nBrowser errors: ${browserErrors.join(' | ')}`;
      throw error;
    });
  }
  return {
    context,
    page,
    unexpectedRequests,
    async close() {
      assert.deepEqual(unexpectedRequests, [], 'the isolated browser fixture must never contact an external origin');
      await context.close();
    },
  };
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`empty-state import opens the file picker at ${viewport.width}px`, async () => {
    const fixture = await openEditor({ viewport, importProject: false });
    try {
      const renders = [];
      await fixture.page.route('**/api/analizeaza', async (route) => {
        const request = route.request();
        const form = await new Response(request.postDataBuffer(), {
          headers: { 'content-type': request.headers()['content-type'] },
        }).formData();
        renders.push(form);
        await route.fulfill({
          json: { sourceMask: encodeMask(patternedMask(96, 68)), info: { material: 0.5 } },
        });
      });
      const imageData = await fixture.page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 68;
        const context = canvas.getContext('2d');
        context.fillStyle = 'white';
        context.fillRect(0, 0, 96, 68);
        context.fillStyle = 'black';
        context.fillRect(24, 16, 48, 36);
        return canvas.toDataURL('image/png').split(',')[1];
      });
      const chooserPromise = fixture.page.waitForEvent('filechooser', { timeout: 3_000 });
      await fixture.page.getByRole('button', { name: 'Choose an image', exact: true }).click();
      const chooser = await chooserPromise;
      assert.equal(await chooser.element().getAttribute('id'), 'file-input');
      await chooser.setFiles({
        name: 'synthetic.png',
        mimeType: 'image/png',
        buffer: Buffer.from(imageData, 'base64'),
      });
      await fixture.page.waitForFunction(() => document.querySelector('#source-name').textContent === 'synthetic.png');
      await fixture.page.locator('#empty-state').waitFor({ state: 'hidden' });
      assert.match(await fixture.page.locator('#source-meta').textContent(), /96 × 68/);
      await fixture.page.waitForFunction(() => document.querySelector('#style-status').textContent.startsWith('Rendered'));
      const fitting = await fixture.page.evaluate(() => {
        return {
          tolerance: Number(document.querySelector('#curve-tolerance').value),
          disabled: document.querySelector('#curve-tolerance').disabled,
          broadSimplification: document.querySelector('#export-simplify').checked,
        };
      });
      assert.equal(fitting.disabled, true);
      assert.equal(fitting.broadSimplification, false, 'slats must not simplify shadow contours automatically');
      assert.equal(fitting.tolerance, 0.2);
      const lightWidth = fixture.page.getByLabel('Light-area bar width', { exact: false });
      assert.equal(await lightWidth.inputValue(), '');
      assert.equal(renders.at(-1).has('latime_lumina_lamele_mm'), false, 'Auto must keep the original curve');
      const customRender = fixture.page.waitForResponse((response) => response.url().endsWith('/api/analizeaza') &&
        response.request().postData()?.includes('latime_lumina_lamele_mm'));
      await lightWidth.fill('2');
      await customRender;
      assert.equal(renders.at(-1).get('latime_lumina_lamele_mm'), '3');
      assert.equal(await lightWidth.inputValue(), '3', 'Slats must raise an undersized light width before rendering');
      assert.equal(renders.at(-1).get('punte_min_mm'), '3', 'the cutting-profile minimum stays unchanged');
      assert.match(await fixture.page.locator('#style-guidance-reason').textContent(),
        /Light-area bars use 3 mm; Validate still checks the 3 mm minimum/);
      const autoRender = fixture.page.waitForResponse((response) => response.url().endsWith('/api/analizeaza') &&
        !response.request().postData()?.includes('latime_lumina_lamele_mm'));
      await lightWidth.fill('');
      await autoRender;
      assert.equal(renders.at(-1).has('latime_lumina_lamele_mm'), false);
    } finally {
      await fixture.close();
    }
  });
}

test('Slat light width survives project download and unit conversion; older candidates restore Auto', async () => {
  const project = JSON.parse(mixedHighlightProject());
  project.editor.controls['style-slat-light-width'] = '3.5';
  const fixture = await openEditor({ projectText: JSON.stringify(project) });
  const { page } = fixture;
  try {
    const width = page.locator('#style-slat-light-width');
    assert.equal(await width.inputValue(), '3.5');
    await page.getByRole('tab', { name: /Panel/ }).click();
    await page.locator('#measurement-unit').selectOption('in');
    assert.ok(Math.abs(Number(await width.inputValue()) * 25.4 - 3.5) < 0.013);
    await page.locator('#measurement-unit').selectOption('mm');
    assert.equal(await width.inputValue(), '3.5');
    await page.getByRole('tab', { name: /Export/ }).click();
    const download = page.waitForEvent('download');
    await page.locator('#btn-download-project').click();
    const saved = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
    assert.equal(saved.editor.controls['style-slat-light-width'], '3.5');
    await page.getByRole('tab', { name: /Prepare/ }).click();
    await page.getByRole('button', { name: 'Restore Synthetic alternate' }).click();
    assert.equal(await width.inputValue(), '', 'old candidates must not inherit a width from the current render');
    await page.locator('#file-input').setInputFiles({
      name: 'synthetic-width.stencil.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)),
    });
    await page.waitForFunction(() => document.querySelector('#style-slat-light-width').value === '3.5');
  } finally {
    await fixture.close();
  }
});

async function canvasChecksum(page) {
  return page.locator('#editor-canvas').evaluate((canvas) => {
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    for (let offset = 0; offset < pixels.length; offset += 97) {
      hash ^= pixels[offset];
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
  });
}

function straightSlatProject() {
  const project = JSON.parse(syntheticProject());
  const mask = createMask(320, 240);
  const angle = -55 * Math.PI / 180;
  const sine = Math.sin(angle); const cosine = Math.cos(angle);
  const centre = -sine * 160 + cosine * 120;
  const halfWidth = (3 / 0.6 + 2 * (Math.abs(sine) + Math.abs(cosine))) / 2;
  for (let y = 0; y < mask.height; y += 1) {
    for (let x = 0; x < mask.width; x += 1) {
      mask.data[y * mask.width + x] = Math.abs(-sine * (x + 0.5) + cosine * (y + 0.5) - centre) < halfWidth ? 1 : 0;
    }
  }
  project.sheet = { widthMm: 192, heightMm: 144 };
  project.raster = { sourceMask: encodeMask(mask), baseMask: encodeMask(mask) };
  Object.assign(project.editor.controls, {
    'panel-width': '192', 'panel-height': '144', 'min-web': '3', 'min-opening': '2',
    kerf: '1.2', 'export-simplify': true, 'curve-tolerance': '0.85',
  });
  return JSON.stringify(project);
}

function mixedHighlightProject() {
  const project = JSON.parse(straightSlatProject());
  const { mask, highlights } = mixedSlatFixture();
  project.raster = { sourceMask: encodeMask(mask), baseMask: encodeMask(mask) };
  project.editor.slatHighlights = highlights;
  project.manufacturing.minimumWebMm = 2;
  project.manufacturing.profile.limits.minimumWebMm = 2;
  Object.assign(project.editor.controls, {
    cutStyle: 'lamele', 'export-simplify': false, 'min-web': '2',
    'stabilize-slats': false, 'stabilizer-version': '2',
  });
  const candidate = project.editor.candidates[0];
  Object.assign(candidate, {
    baseMask: encodeMask(mask), slatHighlights: highlights, controls: { ...project.editor.controls },
    painted: { keep: [], remove: [] }, manualEdits: [], manufacturingRepairs: null, geometry: null,
  });
  return JSON.stringify(project);
}

function repairHighlightProject() {
  const project = JSON.parse(mixedHighlightProject());
  const { mask } = mixedSlatFixture();
  // A real undersized opening in the frame, away from the light/shadow detail.
  mask.data[4 * mask.width + 4] = 0;
  project.raster = { sourceMask: encodeMask(mask), baseMask: encodeMask(mask) };
  return JSON.stringify(project);
}

test('Slats span coverage blocks cutting export until the proposed interior ties are accepted and checked', async () => {
  const project = JSON.parse(syntheticProject());
  const mask = createMask(320, 240);
  for (let y = 0; y < mask.height; y += 1) for (let x = 0; x < mask.width; x += 1) {
    const across = (x + 0.5) / 2 - 6;
    mask.data[y * mask.width + x] = Math.abs(across - Math.round(across / 12) * 12) <= 2.5 ? 1 : 0;
  }
  project.sheet = { widthMm: 160, heightMm: 120 };
  project.frame = { enabled: true, thicknessMm: 6, insetMm: 0,
    sides: { top: true, right: true, bottom: true, left: true } };
  project.manufacturing.minimumWebMm = 2;
  project.manufacturing.minimumOpeningMm = 2;
  project.manufacturing.profile.limits.minimumWebMm = 2;
  project.manufacturing.profile.limits.minimumOpeningMm = 2;
  project.manufacturing.profile.limits.maximumUnsupportedSpanMm = 25;
  project.raster = { sourceMask: encodeMask(mask), baseMask: encodeMask(mask) };
  project.editor.slatHighlights = { version: 1, coordinateSpace: 'normalized-source', angleDeg: 90, regions: [],
    pattern: { origin: [162 / 160, 0], pitch: 12 / 160, count: 14,
      minimumWeb: 2 / 160, minimumOpening: 2 / 160 } };
  Object.assign(project.editor.controls, { cutStyle: 'lamele', 'panel-width': '160', 'panel-height': '120',
    'frame-width': '6', anchorEdge: ['top', 'right', 'bottom', 'left'], 'style-pitch': '12', 'style-slat-angle': '90',
    'min-web': '2', 'min-opening': '2', 'bridge-width': '3', 'max-cantilever': '25',
    'export-simplify': false, 'stabilize-slats': true, 'stabilizer-version': '2' });
  const fixture = await openEditor({ projectText: JSON.stringify(project) });
  const { page } = fixture;
  try {
    await page.getByRole('tab', { name: /Support/ }).click();
    assert.match(await page.locator('#slat-span-status').textContent(), /Run smart supports or all checks/);
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    await page.waitForFunction(() => document.querySelector('#slat-span-status').dataset.state === 'warning', null, { timeout: 10_000 }).catch(async (error) => {
      throw new Error(`Span status: ${await page.locator('#slat-span-status').textContent()}\nStyle status: ${await page.locator('#style-status').textContent()}\nNotices: ${(await page.locator('.toast').allTextContents()).join(' | ')}`, { cause: error });
    });
    assert.equal(await page.locator('#filter-count-error').textContent(), '0', 'all slats already meet the frame');
    assert.match(await page.locator('#health-summary').textContent(), /Slat supports required/);
    assert.equal(await page.locator('#btn-export-svg').isDisabled(), true);
    await page.getByRole('tab', { name: /Support/ }).click();
    await page.locator('#btn-auto-bridge').click();
    await page.locator('#btn-accept-support-proposal').waitFor({ timeout: 15_000 });
    assert.match(await page.locator('#slat-span-status').textContent(), /Proposed: .*Span target met/);
    assert.ok(Number(await page.locator('#support-proposal-count').textContent()) > 10);
    assert.equal(await page.locator('#btn-export-svg').isDisabled(), true, 'a proposal does not alter the cutting geometry');
    await page.locator('#btn-accept-support-proposal').click();
    assert.match(await page.locator('#slat-span-status').textContent(), /Span target met/);
    assert.equal(await page.locator('#btn-export-svg').isDisabled(), true, 'acceptance still requires geometry validation');
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    await page.waitForFunction(() => !document.querySelector('#btn-export-svg').disabled);
    assert.equal(await page.locator('#slat-span-status').getAttribute('data-state'), 'ok');
    await page.getByRole('tab', { name: /Export/ }).click();
    const download = page.waitForEvent('download');
    await page.locator('#btn-export-svg').click();
    assert.match((await download).suggestedFilename(), /\.svg$/);
  } finally {
    await fixture.close();
  }
});

for (const minimum of [3, 2]) {
test(`Slats generation enforces the configured ${minimum} mm profile before validation and export`, async () => {
  const project = JSON.parse(syntheticProject());
  const { mask, sheet, highlights } = unsafeSlatFixture();
  highlights.pattern.minimumWeb = minimum / sheet.widthMm;
  highlights.pattern.minimumOpening = minimum / sheet.widthMm;
  project.sheet = sheet;
  project.frame = { enabled: true, thicknessMm: 6, insetMm: 0, sides: { top: true, right: true, bottom: true, left: true } };
  project.manufacturing.minimumWebMm = minimum;
  project.manufacturing.minimumOpeningMm = minimum;
  project.manufacturing.profile.limits.minimumWebMm = minimum;
  project.manufacturing.profile.limits.minimumOpeningMm = minimum;
  project.raster = { sourceMask: encodeMask(mask), baseMask: encodeMask(mask) };
  project.editor.slatHighlights = highlights;
  Object.assign(project.editor.controls, { cutStyle: 'lamele', 'panel-width': '120', 'panel-height': '80',
    'frame-width': '6', anchorEdge: ['top', 'right', 'bottom', 'left'], 'style-pitch': '10',
    'min-web': String(minimum), 'min-opening': String(minimum), 'export-simplify': false, 'stabilize-slats': false, 'stabilizer-version': '2' });
  const fixture = await openEditor({ projectText: JSON.stringify(project) });
  const { page } = fixture;
  try {
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    const layer = page.locator('#vector-cut-layer[data-checked="true"]:not([hidden])');
    await layer.waitFor();
    assert.equal(await page.locator('#filter-count-error').textContent(), '0');
    const path = await layer.locator('path').getAttribute('d');
    await page.getByRole('tab', { name: /Export/ }).click();
    const download = page.waitForEvent('download');
    await page.locator('#btn-export-svg').click();
    const svg = fs.readFileSync(await (await download).path(), 'utf8');
    const exported = await page.evaluate((xml) => new DOMParser().parseFromString(xml, 'image/svg+xml')
      .querySelector('[data-stencil-role="retained-material"]').getAttribute('d'), svg);
    assert.equal(exported, path);
    await page.getByRole('tab', { name: /Panel/ }).click();
    await page.locator('#artwork-scale').evaluate((node) => {
      node.value = '50';
      node.dispatchEvent(new Event('input', { bubbles: true }));
      node.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForFunction(() => document.querySelector('#style-status').textContent.includes('Re-render Slats'));
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    assert.equal(await page.locator('#btn-export-svg').isDisabled(), true,
      'shrinking below the configured profile must keep the draft editable and block cutting export');
  } finally {
    await fixture.close();
  }
});
}

test('regenerating a no-change Slats repair preview keeps the same straight paths and blocker count', async () => {
  const fixture = await openEditor({ projectText: repairHighlightProject() });
  const { page } = fixture;
  try {
    const layer = page.locator('#vector-cut-layer');
    await layer.locator('path').waitFor();
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    await page.waitForFunction(() => document.querySelector('#filter-count-error').textContent === '1');
    const before = await layer.locator('path').getAttribute('d');
    const vertices = await layer.getAttribute('data-vertices');
    await page.locator('#repair-category-slivers').uncheck();
    await page.locator('#repair-category-webs').uncheck();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const previousKey = await layer.getAttribute('data-key');
      await page.locator('#btn-preview-repairs').click();
      await page.waitForFunction((key) => {
        const layer = document.querySelector('#vector-cut-layer');
        return layer.dataset.repairPreview === 'true' && layer.dataset.key !== key && !layer.hasAttribute('hidden');
      }, previousKey);
      assert.equal(await layer.locator('path').getAttribute('d'), before);
      assert.equal(await layer.getAttribute('data-vertices'), vertices);
      assert.equal(await page.locator('#editor-canvas').evaluate((canvas) => getComputedStyle(canvas).visibility), 'hidden');
      assert.equal(await page.locator('#repair-before-errors').textContent(), '1');
      assert.equal(await page.locator('#repair-after-errors').textContent(), '1');
      assert.equal(await page.locator('#btn-apply-repairs').isDisabled(), true);
    }
    await page.getByRole('button', { name: 'Back-lit', exact: true }).click();
    assert.equal(await layer.locator('path').getAttribute('d'), before);
    assert.equal(await page.locator('#geometry-preview-state-label').textContent(), 'Repair preview');
    await page.locator('#btn-discard-repairs').click();
    assert.equal(await layer.locator('path').getAttribute('d'), before);
    assert.equal(await layer.getAttribute('data-repair-preview'), 'false');
  } finally {
    await fixture.close();
  }
});

test('applied Slats repairs export exactly the straight paths shown in their preview', async () => {
  const fixture = await openEditor({ projectText: repairHighlightProject() });
  const { page } = fixture;
  try {
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    await page.waitForFunction(() => document.querySelector('#filter-count-error').textContent === '1');
    await page.locator('#btn-preview-repairs').click();
    const layer = page.locator('#vector-cut-layer[data-repair-preview="true"]:not([hidden])');
    await layer.waitFor();
    const preview = await layer.locator('path').getAttribute('d');
    assert.equal(await page.locator('#repair-after-errors').textContent(), '0');
    assert.equal(await page.locator('#btn-apply-repairs').isEnabled(), true);
    await page.locator('#btn-apply-repairs').click();
    const accepted = page.locator('#vector-cut-layer[data-checked="true"][data-repair-preview="false"]:not([hidden])');
    await accepted.waitFor();
    assert.equal(await accepted.locator('path').getAttribute('d'), preview);
    await page.getByRole('tab', { name: /Export/ }).click();
    const downloaded = page.waitForEvent('download');
    await page.locator('#btn-export-svg').click();
    const svg = fs.readFileSync(await (await downloaded).path(), 'utf8');
    const exported = await page.evaluate((xml) => new DOMParser().parseFromString(xml, 'image/svg+xml')
      .querySelector('[data-stencil-role="retained-material"]').getAttribute('d'), svg);
    assert.equal(exported, preview);
    await page.locator('#export-simplify').check();
    await page.locator('#vector-cut-layer[data-checked="false"]:not([hidden])').waitFor();
    assert.equal(await page.locator('#btn-export-svg').isDisabled(), true,
      'switching from fitted Slats to whole-artwork simplification must invalidate its geometry checks');
  } finally {
    await fixture.close();
  }
});

test('Slats straighten only the light runs and retain the same detailed paths after candidate restoration', async () => {
  const fixture = await openEditor({ projectText: mixedHighlightProject() });
  const { page } = fixture;
  try {
    const layer = page.locator('#vector-cut-layer');
    await layer.locator('path').waitFor();
    assert.equal(await page.locator('#export-simplify').isChecked(), false);
    assert.ok(Number(await layer.getAttribute('data-vertices')) > 200, 'fine shadow contours must remain');
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    await page.locator('#vector-cut-layer[data-checked="true"]:not([hidden])').waitFor({ timeout: 15_000 });
    assert.match(await page.locator('#vector-simplification-status').textContent(), /light runs straightened.*shadow contour points preserved/);
    const preview = await layer.locator('path').getAttribute('d');
    await page.getByRole('tab', { name: /Export/ }).click();
    const downloaded = page.waitForEvent('download');
    await page.locator('#btn-export-svg').click();
    const svg = fs.readFileSync(await (await downloaded).path(), 'utf8');
    const exported = await page.evaluate((xml) => new DOMParser().parseFromString(xml, 'image/svg+xml')
      .querySelector('[data-stencil-role="retained-material"]').getAttribute('d'), svg);
    assert.equal(exported, preview);
    await page.getByRole('tab', { name: /Prepare/ }).click();
    await page.getByRole('button', { name: 'Restore Synthetic alternate' }).click();
    await page.locator('#vector-cut-layer[data-checked="false"]:not([hidden])').waitFor();
    assert.equal(await layer.locator('path').getAttribute('d'), preview);
    assert.equal(await page.locator('#export-simplify').isChecked(), false);
  } finally {
    await fixture.close();
  }
});

test('checked vector preview is identical to SVG export and updates when fitting is disabled', async () => {
  const fixture = await openEditor({ projectText: straightSlatProject() });
  const { page } = fixture;
  try {
    const paths = page.locator('#vector-cut-layer');
    await paths.locator('path').waitFor();
    assert.equal(await paths.getAttribute('data-checked'), 'false');
    assert.equal(await page.locator('#geometry-preview-state-label').textContent(), 'Vector draft');
    assert.equal(await page.locator('#editor-canvas').evaluate((canvas) => getComputedStyle(canvas).visibility), 'hidden');

    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    await page.locator('#vector-cut-layer[data-checked="true"]:not([hidden])').waitFor({ timeout: 15_000 });
    const checkedPath = await paths.locator('path').getAttribute('d');
    const vertices = Number(await paths.getAttribute('data-vertices'));
    assert.ok(vertices <= 12, `straight slat should have a few vertices, got ${vertices}`);
    assert.equal(await page.locator('#geometry-preview-state-label').textContent(), 'Export path preview');
    await page.locator('#btn-zoom-reset').click();
    for (let step = 0; step < 4; step += 1) await page.locator('#btn-zoom-in').click();
    assert.equal(await paths.locator('path').getAttribute('d'), checkedPath, 'zoom must preserve the exported geometry');

    await page.getByRole('tab', { name: /Export/ }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#btn-export-svg').click();
    const download = await downloadPromise;
    const svg = fs.readFileSync(await download.path(), 'utf8');
    const exportedPath = await page.evaluate((xml) => new DOMParser().parseFromString(xml, 'image/svg+xml')
      .querySelector('[data-stencil-role="retained-material"]').getAttribute('d'), svg);
    assert.equal(exportedPath, checkedPath, 'preview and SVG must use the exact same fitted path commands');

    const dxfPromise = page.waitForEvent('download');
    await page.locator('#btn-export-dxf').click();
    const dxfDownload = await dxfPromise;
    const dxf = fs.readFileSync(await dxfDownload.path(), 'utf8').trim().split('\n');
    const dxfPoints = [];
    for (let index = 0; index < dxf.length - 1; index += 2) {
      if (dxf[index] !== '0' || dxf[index + 1] !== 'VERTEX') continue;
      const point = {};
      for (let field = index + 2; field < dxf.length && dxf[field] !== '0'; field += 2) {
        if (dxf[field] === '10') point.x = Number(dxf[field + 1]);
        if (dxf[field] === '20') point.y = 144 - Number(dxf[field + 1]);
      }
      dxfPoints.push(point);
    }
    const previewPoints = [...checkedPath.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)]
      .map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
    assert.equal(dxfPoints.length, previewPoints.length);
    for (let index = 0; index < previewPoints.length; index += 1) {
      assert.ok(Math.hypot(dxfPoints[index].x - previewPoints[index].x, dxfPoints[index].y - previewPoints[index].y) < 0.000002,
        'DXF must contain the displayed vertices with its Y-axis conversion');
    }

    await page.locator('#export-simplify').uncheck();
    await page.locator('#vector-cut-layer[data-checked="true"]:not([hidden])').waitFor();
    const exactPath = await paths.locator('path').getAttribute('d');
    assert.notEqual(exactPath, checkedPath);
    assert.ok(Number(await paths.getAttribute('data-vertices')) > vertices * 20);

    await page.getByRole('button', { name: 'Back-lit', exact: true }).click();
    assert.equal(await paths.locator('path').getAttribute('d'), exactPath, 'changing lighting must preserve cutting geometry');
    assert.equal(await paths.locator('path').getAttribute('fill'), '#141c21');
    await page.getByRole('button', { name: 'Artwork', exact: true }).click();
    assert.equal(await paths.getAttribute('hidden'), '', 'raw artwork view must not retain the export overlay');
    assert.equal(await page.locator('#editor-canvas').evaluate((canvas) => getComputedStyle(canvas).visibility), 'visible');

    await page.getByRole('button', { name: 'Material', exact: true }).click();
    const beforeEditKey = await paths.getAttribute('data-key');
    await page.getByRole('tab', { name: /Panel/ }).click();
    await page.locator('#panel-width').fill('194');
    await page.locator('#panel-width').press('Tab');
    await page.locator('#vector-cut-layer[data-checked="false"]:not([hidden])').waitFor();
    assert.notEqual(await paths.getAttribute('data-key'), beforeEditKey, 'geometry edits must discard the checked paths');
    assert.equal(await page.locator('#btn-export-svg').isDisabled(), true);
    assert.equal(await page.locator('#geometry-preview-state-label').textContent(), 'Vector draft');
  } finally {
    await fixture.close();
  }
});

test('a rejected fit shows the same exact fallback contours that SVG exports', async () => {
  const fixture = await openEditor({ projectText: straightSlatProject() });
  const { page } = fixture;
  try {
    await page.locator('#vector-cut-layer:not([hidden]) path').waitFor();
    // Inject a manufacturing failure at the worker boundary: the display
    // must fall back together with export, never show an unexportable fit.
    await page.route('**/workers/geometry.js', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `import { executeGeometryJob } from '/core/geometry-jobs.js';
        self.onmessage = ({ data: { id, type, payload } }) => {
          const value = executeGeometryJob(type, payload);
          if (type === 'vector-prepare' && value.changesRasterResult) {
            value.postFitValidation = { valid: false, issues: [
              { code: 'SYNTHETIC_POST_FIT_ERROR', severity: 'error', details: {} }
            ] };
          }
          self.postMessage({ id, kind: 'result', result: { value, durationMs: 0 } });
        };`,
    }));
    await page.getByRole('tab', { name: /Validate/ }).click();
    await page.locator('#btn-validate').click();
    await page.locator('#vector-cut-layer[data-checked="true"]:not([hidden])').waitFor({ timeout: 15_000 });
    assert.equal(await page.locator('#vector-simplification-status').getAttribute('data-state'), 'fallback');
    assert.match(await page.locator('#geometry-preview-state-copy').textContent(), /fallback/);
    const fallbackPath = await page.locator('#vector-cut-layer path').getAttribute('d');
    assert.ok(Number(await page.locator('#vector-cut-layer').getAttribute('data-vertices')) > 200);

    await page.getByRole('tab', { name: /Export/ }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#btn-export-svg').click();
    const download = await downloadPromise;
    const svg = fs.readFileSync(await download.path(), 'utf8');
    const pathData = await page.evaluate((xml) => new DOMParser().parseFromString(xml, 'image/svg+xml')
      .querySelector('[data-stencil-role="retained-material"]').getAttribute('d'), svg);
    assert.equal(pathData, fallbackPath);
  } finally {
    await fixture.close();
  }
});

test('candidate restoration applies the saved recipe and redraws its geometry', async () => {
  const fixture = await openEditor();
  try {
    const before = await canvasChecksum(fixture.page);
    assert.equal(await fixture.page.locator('#threshold').inputValue(), '24');

    await fixture.page.getByRole('button', { name: 'Restore Synthetic alternate' }).click();
    await fixture.page.locator('[data-candidate-id="candidate-browser"].is-selected').waitFor();

    assert.equal(await fixture.page.locator('#threshold').inputValue(), '72');
    assert.notEqual(await canvasChecksum(fixture.page), before, 'restoring a different mask must redraw the canvas');
    assert.match(await fixture.page.locator('#style-status').textContent(), /Synthetic alternate restored/);
  } finally {
    await fixture.close();
  }
});

test('accepting smart supports preserves active manufacturing repairs and requires validation', async () => {
  const fixture = await openEditor();
  try {
    await fixture.page.getByRole('button', { name: 'Restore Synthetic alternate' }).click();
    await fixture.page.locator('[data-candidate-id="candidate-browser"].is-selected').waitFor();
    assert.equal(await fixture.page.locator('#repair-layer-title').textContent(), 'Manufacturing repair layer active');

    await fixture.page.getByRole('tab', { name: /Support/ }).click();
    await fixture.page.locator('#btn-auto-bridge').click();
    await fixture.page.locator('#btn-accept-support-proposal').waitFor({ timeout: 15_000 });
    await fixture.page.locator('#btn-accept-support-proposal').click();

    assert.equal(await fixture.page.locator('#repair-layer-title').textContent(), 'Manufacturing repair layer active');
    assert.equal(await fixture.page.locator('#btn-export-svg').isDisabled(), true);
    await fixture.page.getByRole('tab', { name: /Export/ }).click();
    const downloadPromise = fixture.page.waitForEvent('download');
    await fixture.page.locator('#btn-download-project').click();
    const download = await downloadPromise;
    const project = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(project.editor.manufacturingRepairs.enabled, true);
    assert.equal(project.editor.manufacturingRepairs.stale, false);
    assert.deepEqual(project.editor.manufacturingRepairs.keep, [300, 301]);
    assert.deepEqual(project.editor.manufacturingRepairs.remove, [400]);
    assert.ok(project.bridges.some((bridge) => bridge.source === 'automatic'));
  } finally {
    await fixture.close();
  }
});

test('native editable-field undo does not consume project geometry history', async () => {
  const fixture = await openEditor();
  try {
    await fixture.page.getByRole('tab', { name: /Panel/ }).click();
    const width = fixture.page.getByRole('spinbutton', { name: /^Width/ });
    await width.fill('430');
    await width.press('Tab');
    await fixture.page.locator('#btn-undo:not([disabled])').waitFor();

    const name = fixture.page.getByRole('textbox', { name: 'Project name', exact: true });
    await name.click();
    await name.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await fixture.page.keyboard.insertText('Temporary name');
    await name.press(process.platform === 'darwin' ? 'Meta+Z' : 'Control+Z');

    assert.equal(await name.inputValue(), 'Synthetic browser fixture');
    assert.equal(await width.inputValue(), '430', 'field undo must not roll back panel geometry');
    assert.equal(await fixture.page.locator('#btn-undo').isEnabled(), true, 'project history remains available');
  } finally {
    await fixture.close();
  }
});

test('rulers retain physical values while zoom changes their screen spacing', async () => {
  const fixture = await openEditor();
  try {
    const readTicks = () => fixture.page.locator('#ruler-horizontal .ruler-tick').evaluateAll((nodes) =>
      nodes.map((node) => ({ value: node.textContent, position: Number.parseFloat(node.style.left) })));
    const before = await readTicks();
    assert.ok(before.length >= 3, 'a fitted A3 panel exposes multiple horizontal measurements');
    assert.equal(await fixture.page.locator('#ruler-unit').textContent(), 'mm');
    assert.ok(before.every((tick, index) => index === 0 || tick.position > before[index - 1].position));

    await fixture.page.getByRole('button', { name: 'Zoom in' }).click();
    const after = await readTicks();
    const shared = before.filter((tick) => after.some((next) => next.value === tick.value));
    assert.ok(shared.length >= 2, 'zoomed and fitted rulers retain comparable physical labels');
    const pair = [shared[0], shared.at(-1)];
    const beforeDistance = Math.abs(pair[1].position - pair[0].position);
    const afterByValue = new Map(after.map((tick) => [tick.value, tick.position]));
    const afterDistance = Math.abs(afterByValue.get(pair[1].value) - afterByValue.get(pair[0].value));
    assert.ok(afterDistance > beforeDistance * 1.2, 'screen spacing follows canvas zoom');
  } finally {
    await fixture.close();
  }
});

test('the canvas viewport stays inside its column, so Fit shows the whole panel', async () => {
  // The workspace column once sized itself to the canvas toolbar's width.
  // At a laptop width that pushed the viewport 123 px under the side pane:
  // Fit centred the panel in space the user could not see and clipped its
  // right edge, and the toolbar's zoom readout was cut off.
  const fixture = await openEditor({ viewport: { width: 1440, height: 900 } });
  try {
    const measure = () => fixture.page.evaluate(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      const [workspace, viewport, stage, review] = ['workspace', 'canvas-viewport', 'canvas-stage', 'review-pane'].map(box);
      return { workspace, viewport, stage, review };
    });
    for (const stageName of ['prepare', 'panel', 'export']) {
      await fixture.page.locator(`#stage-${stageName}`).click();
      await fixture.page.locator('#btn-fit').click();
      const { workspace, viewport, stage, review } = await measure();
      assert.ok(viewport.right <= workspace.right + 0.5, `${stageName}: the viewport ends inside its column`);
      assert.ok(viewport.right <= review.left + 0.5, `${stageName}: the viewport does not run under the side pane`);
      assert.ok(stage.left >= viewport.left - 0.5 && stage.right <= viewport.right + 0.5, `${stageName}: Fit keeps the panel's width visible`);
      assert.ok(stage.top >= viewport.top - 0.5 && stage.bottom <= viewport.bottom + 0.5, `${stageName}: Fit keeps the panel's height visible`);
    }
  } finally {
    await fixture.close();
  }
});

test('unvalidated artwork downloads a visibly watermarked draft PNG', async () => {
  const fixture = await openEditor();
  try {
    await fixture.page.getByRole('tab', { name: /Export/ }).click();
    const png = fixture.page.getByRole('button', { name: /Export PNG/ });
    assert.equal(await png.isEnabled(), true);
    assert.match(await png.textContent(), /validation watermark included/i);

    const [download] = await Promise.all([
      fixture.page.waitForEvent('download'),
      png.click(),
    ]);
    assert.match(download.suggestedFilename(), /draft-preview.*\.png$/);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

    const colourPixels = await fixture.page.evaluate(async (base64) => {
      const raw = atob(base64);
      const bytes = Uint8Array.from(raw, (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let coloured = 0;
      for (let offset = 0; offset < pixels.length; offset += 4) {
        if (pixels[offset] !== pixels[offset + 1] || pixels[offset + 1] !== pixels[offset + 2]) coloured += 1;
      }
      return coloured;
    }, bytes.toString('base64'));
    assert.ok(colourPixels > 0, 'the draft contains the red safety watermark, not only artwork pixels');
  } finally {
    await fixture.close();
  }
});

test('creative material points commit without forcing connectivity review', async () => {
  const fixture = await openEditor();
  try {
    await fixture.page.locator('#tool-remove').click();
    const canvas = fixture.page.locator('#editor-canvas');
    const clickKnownMaterial = async () => {
      // The tool's floating options sit over the canvas once the viewport is
      // only as wide as its column; close them, as a user would, to reach
      // the panel's centre.
      if (await fixture.page.locator('#btn-close-tool-options').isVisible()) {
        await fixture.page.locator('#btn-close-tool-options').click();
      }
      const bounds = await canvas.boundingBox();
      assert.ok(bounds);
      await fixture.page.mouse.click(
        bounds.x + bounds.width * (45.5 / 96),
        bounds.y + bounds.height * (33.5 / 68),
      );
    };

    await clickKnownMaterial();
    await fixture.page.waitForFunction(
      (count) => document.querySelector('#manual-edit-count')?.textContent === count,
      '1',
      { timeout: 5_000 },
    );
    await fixture.page.locator('#tool-keep').click();
    await clickKnownMaterial();
    await fixture.page.waitForFunction(
      (count) => document.querySelector('#manual-edit-count')?.textContent === count,
      '2',
      { timeout: 5_000 },
    );

    assert.equal(await fixture.page.locator('#island-count').textContent(), 'Not analysed');
    assert.notEqual(await fixture.page.locator('#canvas-viewport').getAttribute('aria-busy'), 'true');
    assert.equal(await fixture.page.locator('.toast').filter({ hasText: 'Edit leaves' }).count(), 0);
  } finally {
    await fixture.close();
  }
});

test('mobile adjustment and review sheets open, close, and restore focus semantically', async () => {
  const fixture = await openEditor({ viewport: { width: 390, height: 844 } });
  try {
    const adjust = fixture.page.getByRole('button', { name: /Adjust Prepare/ });
    if (await adjust.getAttribute('aria-expanded') === 'true') {
      await fixture.page.getByRole('button', { name: 'Close stage controls' }).click();
    }
    await adjust.click();
    assert.equal(await adjust.getAttribute('aria-expanded'), 'true');
    assert.equal(await fixture.page.locator('#stage-controls-pane').evaluate((node) => node.classList.contains('is-mobile-open')), true);
    assert.equal(await fixture.page.locator('#review-pane').evaluate((node) => node.inert), true);
    await fixture.page.waitForFunction(
      () => document.activeElement?.id === 'btn-close-mobile-controls',
      null,
      { timeout: 1_000 },
    );

    await fixture.page.getByRole('button', { name: 'Close stage controls' }).click();
    assert.equal(await adjust.getAttribute('aria-expanded'), 'false');
    assert.equal(await adjust.evaluate((node) => document.activeElement === node), true);

    const review = fixture.page.getByRole('button', { name: 'Candidates', exact: true });
    await review.click();
    assert.equal(await review.getAttribute('aria-expanded'), 'true');
    assert.equal(await fixture.page.locator('#review-pane').evaluate((node) => node.classList.contains('is-mobile-open')), true);
    await fixture.page.getByRole('button', { name: 'Close project review' }).click();
    assert.equal(await review.getAttribute('aria-expanded'), 'false');
  } finally {
    await fixture.close();
  }
});
