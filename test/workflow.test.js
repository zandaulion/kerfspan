import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const projectRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(projectRoot, 'web/index.html'), 'utf8');
const app = fs.readFileSync(path.join(projectRoot, 'web/app.js'), 'utf8');
const editor = fs.readFileSync(path.join(projectRoot, 'web/editor.js'), 'utf8');
const css = fs.readFileSync(path.join(projectRoot, 'web/app.css'), 'utf8');
const storage = fs.readFileSync(path.join(projectRoot, 'web/storage.js'), 'utf8');
const manifest = fs.readFileSync(path.join(projectRoot, 'web/manifest.webmanifest'), 'utf8');
const projectSync = fs.readFileSync(path.join(projectRoot, 'web/project-sync.js'), 'utf8');
const png = fs.readFileSync(path.join(projectRoot, 'web/core/png.js'), 'utf8');
const accessibility = fs.readFileSync(path.join(projectRoot, 'web/core/accessibility.js'), 'utf8');
const geometryWorker = fs.readFileSync(path.join(projectRoot, 'web/workers/geometry.js'), 'utf8');
const geometryJobsCore = fs.readFileSync(path.join(projectRoot, 'web/core/geometry-jobs.js'), 'utf8');
const featureGuidance = fs.readFileSync(path.join(projectRoot, 'web/core/feature-guidance.js'), 'utf8');
const releaseManifest = fs.readFileSync(path.join(projectRoot, 'web/core/release-manifest.js'), 'utf8');
const projectCore = fs.readFileSync(path.join(projectRoot, 'web/core/project.js'), 'utf8');
const userGuide = fs.readFileSync(path.join(projectRoot, 'docs/KERFSPAN_USER_GUIDE.md'), 'utf8');

test('Kerfspan is the public brand while project compatibility remains stable', () => {
  assert.match(html, /<title>Kerfspan — Art that holds together<\/title>/);
  assert.match(html, /Kerfspan by Zandaulion/);
  assert.match(html, /<strong>Kerfspan<\/strong>/);
  assert.match(html, /href="https:\/\/zandaulion\.com\/kerfloom\.html"/);
  assert.match(html, /href="mailto:zandaulion@gmail\.com"/);
  assert.match(html, /class="gate-preview-image" src="\/images\/landing-slats\.png"/);
  assert.ok(fs.existsSync(path.join(projectRoot, 'web/images/landing-slats.png')));
  assert.doesNotMatch(html, /gate-landscape-mask|gate-cutout-mask/);
  assert.match(manifest, /"name": "Kerfspan"/);
  assert.match(html, /rel="icon" href="\/icons\/kerfloom-48\.png"/);
  assert.match(manifest, /"src": "\/icons\/kerfloom-48\.png"/);
  assert.match(manifest, /"src": "\/icons\/kerfloom-256\.png"/);
  assert.match(manifest, /"src": "\/icons\/kerfloom-maskable-512\.png"/);
  assert.doesNotMatch(manifest, /"type": "image\/svg\+xml"/);
  assert.match(projectSync, /export const PROJECT_BUNDLE_SCHEMA = 'stencil-cnc\.share-bundle'/);
  assert.match(storage, /const LEGACY_DB_NAME = 'stencil-cnc'/);
  assert.match(storage, /const WORKSPACE_DB_PREFIX = 'stencil-cnc-workspace:';/);
  assert.match(storage, /export function configureStorageWorkspace/);
  assert.match(html, /Legacy browser projects available/);
  assert.match(editor, /permanently removed from this server workspace and every linked device/);
});

test('the creative workflow exposes every preview and a candidate workspace', () => {
  for (const id of [
    'view-original', 'view-tone', 'view-source', 'view-material', 'view-backlit', 'view-issues',
    'side-candidates', 'side-issues', 'candidate-list', 'btn-save-candidate',
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(editor, /const CANDIDATE_LIMIT = 8/);
  assert.match(html, /The actual tonal field used before the cut pattern/);
  assert.match(editor, /payload\.tonePreview/);
  assert.match(editor, /function drawPlacedImage/);
  assert.match(editor, /baseMask: encodeMask\(state\.baseMask\)/);
  assert.match(editor, /payloadVersion: CANDIDATE_PAYLOAD_VERSION/);
  assert.match(editor, /manufacturingRepairs: \{/);
  assert.match(editor, /designFingerprint: maskFingerprint\(state\.designMask\)/);
  assert.match(editor, /preserveManufacturingRepairs: completePayload/);
  assert.match(editor, /restored exactly\. Revalidate before export/);
  assert.match(editor, /legacy candidate saved before repair layers were captured/);
  assert.match(editor, /function restoreCandidate[\s\S]*?refresh\(\{ immediate: true, preserveManufacturingRepairs: completePayload \}\)[\s\S]*?pushHistory\(\)[\s\S]*?\n}\n\nfunction duplicateCandidate/);
  assert.match(editor, /function refresh\([\s\S]*?invalidateValidation\(/);
  assert.match(editor, /function revealToneControls\(\)[\s\S]*?setStage\('prepare'\)[\s\S]*?adjustments\.open = true[\s\S]*?scrollIntoView/);
  assert.match(editor, /name === 'tone' && state\.view === 'tone'\) revealToneControls\(\)/);
  assert.equal([...html.matchAll(/class="style-option-preview" data-preview=/g)].length, 14);
  for (const id of [
    'style-guidance', 'style-guidance-title', 'style-guidance-values',
    'btn-apply-style-guidance', 'constraint-adjustment-note',
    'geometry-preview-state', 'geometry-preview-state-label', 'geometry-preview-state-copy',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(editor, /recommendStyleSettings\(selectedCutStyle\(\)/);
  assert.match(editor, /function presentConstraintAdjustments\(adjustments/);
  assert.match(editor, /label\.textContent = 'Provisional preview'/);
  assert.match(editor, /label\.textContent = 'Processed geometry'/);
  assert.match(css, /\.style-option-preview\[data-preview="lamele"\]/);
  assert.match(css, /\.geometry-preview-state\[data-state="provisional"\]/);
});

test('readiness, storage, sharing, and input-format copy matches actual behavior', () => {
  assert.match(html, /id="save-state"[^>]*data-state="draft"[^>]*title="Loading workspace"/);
  assert.match(html, /id="save-state-label"[^>]*>Loading workspace…</);
  assert.match(html, /Candidates are saved with the project and sync across linked devices/);
  assert.match(html, /Photographs use private server analysis; saved Projects include the source in the encrypted workspace/);
  assert.match(html, /No separate share snapshot is created until you create the link/);
  assert.match(html, /Included when stored with the project/);
  assert.match(html, /accept="image\/png,image\/jpeg,image\/webp,application\/json,\.stencil\.json"/);
  assert.match(html, /convert HEIC\/HEIF first/);
  assert.match(editor, /HEIC\/HEIF import is not supported in this browser build/);

  assert.match(html, /Configured minimum \+ 0\.4 mm target margin/);
  assert.match(html, /not a strength or cut-process certification/);
  assert.match(editor, /Ready for CAM review/);
  assert.match(editor, /advisory .*before CAM review/);
  assert.doesNotMatch(editor, /The panel holds together|Ready to cut|manufacturing-safe gap|Safe preview|Unsafe preview|safe fallback/i);

  assert.match(editor, /const syncResult = await syncStoredProject\(saved\)/);
  assert.match(editor, /const syncedProjectId = syncResult\.projectId \|\| saved\.id/);
  assert.doesNotMatch(editor, /await loadProjectState\(saved\);[\s\S]{0,180}setSaveState\('saved'/);
  assert.match(editor, /Portable project downloaded without the source photograph/);
});

test('the desktop editor stays within the viewport while side panels scroll internally', () => {
  assert.match(app, /history\.scrollRestoration = 'manual'/);
  assert.match(app, /function pinEditorViewport\(\)[\s\S]*?document\.scrollingElement[\s\S]*?window\.scrollTo\(0, 0\)/);
  assert.match(app, /function lockEditorViewport\(\)[\s\S]*?document\.documentElement\.classList\.add\('editor-open'\)[\s\S]*?document\.body\.classList\.add\('editor-open'\)[\s\S]*?requestAnimationFrame\(pinEditorViewport\)/);
  assert.match(app, /function unlockEditorViewport\(\)[\s\S]*?document\.documentElement\.classList\.remove\('editor-open'\)[\s\S]*?document\.body\.classList\.remove\('editor-open'\)/);
  assert.match(app, /window\.addEventListener\('scroll', pinEditorViewport, \{ passive: true \}\)/);
  assert.match(css, /html\.editor-open \{[\s\S]*?height: 100%;[\s\S]*?overflow: hidden;/);
  assert.match(css, /body\.editor-open \{[\s\S]*?position: fixed;[\s\S]*?inset: 0;[\s\S]*?height: 100dvh;[\s\S]*?overflow: hidden;/);
  assert.match(css, /body\.editor-open \{[\s\S]*?height: 100dvh;[\s\S]*?overflow: hidden;/);
  assert.match(css, /\.anchor-grid label \{[\s\S]*?position: relative;/);
  assert.match(css, /\.anchor-grid input \{[\s\S]*?position: absolute;[\s\S]*?inset: 0;[\s\S]*?width: 100%;[\s\S]*?height: 100%;/);
  assert.match(css, /#app-main,\s*\.app-shell \{[\s\S]*?height: 100dvh;[\s\S]*?max-height: 100dvh;/);
  assert.match(css, /@media \(max-width: 1020px\)[\s\S]*?\.editor-layout \{[\s\S]*?grid-template-rows: minmax\(0, 1fr\);[\s\S]*?overflow: hidden;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?body\.editor-open \{[\s\S]*?height: 100dvh;[\s\S]*?overflow: hidden;/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.workspace-pane \{[\s\S]*?height: 100%;[\s\S]*?min-height: 0;/);
});

test('workspace devices can be linked, reviewed, and disconnected without using project sharing', () => {
  for (const id of [
    'btn-manage-devices', 'linked-device-count', 'device-manager-dialog', 'device-list',
    'device-invite-label', 'btn-create-device-invite', 'device-invite-result',
    'device-invite-qr', 'device-invite-code', 'device-invite-link',
    'btn-copy-device-invite', 'btn-share-device-invite', 'pending-device-invites',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /work on the same live projects/);
  assert.match(html, /different from sharing an independent project copy/);
  assert.match(editor, /\/api\/workspace\/devices/);
  assert.match(editor, /\/api\/workspace\/device-invites/);
  assert.match(editor, /disconnect\.dataset\.deviceAction = 'disconnect'/);
  assert.match(editor, /button\.dataset\.confirm !== 'true'/);
  assert.match(editor, /typeof navigator\.share/);
  assert.match(app, /location\.hash\.slice\(1\)/);
  assert.match(app, /fragment\.get\('invite'\)/);
  assert.match(app, /Keep current workspace|btn-cancel-relink/);
  assert.match(css, /\.device-manager-dialog/);
  assert.match(css, /@media \(max-width: 620px\)[\s\S]*?\.device-manager-dialog/);
});

test('mobile controls, keyboard tabs, announcements, and gestures have accessible paths', () => {
  for (const id of [
    'stage-controls-pane', 'review-pane', 'btn-mobile-controls', 'btn-mobile-review',
    'btn-close-mobile-controls', 'btn-close-mobile-review', 'mobile-sheet-backdrop',
    'accessible-status', 'accessible-alert',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
  assert.match(html, /role="tab"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
  assert.match(editor, /function wireTabKeyboard\([\s\S]*?tabIndexForKey\(/);
  assert.match(editor, /tab\.tabIndex = active \? 0 : -1/);
  assert.match(editor, /function announce\([\s\S]*?accessible-alert[\s\S]*?requestAnimationFrame/);
  assert.match(editor, /function syncMobileWorkspaceLayout\([\s\S]*?controls\.inert[\s\S]*?review\.inert/);
  assert.match(editor, /let activeCanvasPointerId = null/);
  assert.match(editor, /event\.isPrimary === false \|\| activeCanvasPointerId !== null/);
  assert.match(editor, /pointercancel[\s\S]*?activeCanvasPointerId = null/);
  assert.match(css, /\.canvas-viewport \{[\s\S]*?touch-action: pinch-zoom;/);
  assert.match(css, /\.canvas-viewport\[data-active-tool="support"\][\s\S]*?touch-action: none;/);
  assert.match(css, /\.controls-pane\.is-mobile-open,[\s\S]*?\.issues-pane\.is-mobile-open/);
  assert.match(css, /\.mobile-canvas-actions \{[\s\S]*?position: absolute/);
  assert.match(css, /--action: #a83d20;/);
  assert.match(css, /--action-hover: #8f3119;/);
  assert.match(accessibility, /export function tabIndexForKey/);
});

test('the complete workflow has searchable in-app and repository documentation', () => {
  for (const id of [
    'btn-help', 'btn-stage-help', 'help-dialog', 'help-title', 'btn-close-help',
    'help-search', 'help-search-status', 'help-nav', 'help-content', 'help-no-results',
    'btn-help-back',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const topic of [
    'start', 'prepare', 'panel', 'support', 'validate', 'export',
    'projects', 'devices', 'controls', 'safety', 'troubleshooting',
  ]) {
    assert.match(html, new RegExp(`data-help-target="${topic}"`), `${topic} navigation`);
    assert.match(html, new RegExp(`data-help-section="${topic}"`), `${topic} content`);
  }
  assert.match(editor, /const HELP_STAGE_SECTIONS = Object\.freeze/);
  assert.match(editor, /btn-stage-help[^\n]*openHelp\(HELP_STAGE_SECTIONS\[state\.stage\]/);
  assert.match(editor, /function renderHelp\(\)[\s\S]*terms\.every[\s\S]*help-search-status/);
  assert.match(editor, /help-dialog[^\n]*addEventListener\('keydown'[\s\S]*event\.key !== 'Escape'/);
  assert.match(css, /\.help-dialog \{[\s\S]*height: min\(820px, calc\(100dvh - 40px\)\)/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.help-dialog \{[\s\S]*height: 100dvh/);
  for (const heading of [
    'The working model', 'Prepare: source, tone, and styles', 'Panel: physical intent',
    'Support: make the image hold together', 'Validate and repair', 'Export and CAM hand-off',
    'Projects, autosave, and recovery', 'Linked devices and project sharing',
    'Mobile and keyboard use', 'Privacy and security', 'Troubleshooting', 'Final release checklist',
  ]) assert.match(userGuide, new RegExp(heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), heading);
  assert.match(userGuide, /Ready for CAM review/);
  assert.match(userGuide, /apply inside\/outside kerf compensation exactly once in CAM/i);
  assert.match(userGuide, /PNG includes a visible validation watermark/);
});

test('server-backed project management is searchable, recoverable, and offline safe', () => {
  for (const id of [
    'btn-projects', 'btn-projects-mobile', 'btn-sync-mobile', 'btn-undo-mobile', 'btn-redo-mobile',
    'project-library-dialog', 'project-search', 'project-status-filter',
    'project-list', 'project-count-active', 'project-count-trash', 'rename-project-dialog',
    'version-dialog', 'version-list', 'save-state-label', 'sync-pending-count',
    'btn-save-project', 'project-library-draft', 'btn-save-draft',
    'project-library-cleanup', 'btn-clean-conflicts',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const action of ['open', 'rename', 'duplicate', 'download', 'versions', 'trash', 'restore', 'delete']) {
    assert.match(editor, new RegExp(`projectAction\\([^\\n]+['"]${action}['"]`), action);
  }
  assert.match(editor, /async function flushPendingSave\(\)/);
  assert.match(editor, /const LOCAL_SAVE_DELAY_MS = 160/);
  assert.match(editor, /const SERVER_SYNC_DELAY_MS = 1200/);
  assert.match(editor, /setTimeout\(\(\) => void persistLocally\(\), delay\)/);
  assert.match(editor, /setTimeout\(\(\) => void syncPendingSave\(\), delay\)/);
  assert.match(editor, /visibilityState === 'hidden'[\s\S]*flushLocalForLifecycle\(\)/);
  assert.match(editor, /addEventListener\('pagehide', flushLocalForLifecycle\)/);
  assert.match(editor, /pauseAutomaticSyncRetry\(\)[\s\S]*flushPendingLocalSave\(\)/);
  assert.match(editor, /visibilityState === 'hidden'[\s\S]*syncWorkspaceProjects\(\{ announce: false \}\)/);
  assert.match(editor, /Local cache failed — Retry/);
  assert.match(editor, /Server sync failed — Tap Sync/);
  assert.match(editor, /Device storage full — latest edit not cached/);
  assert.match(editor, /createSyncRetryController/);
  assert.match(editor, /setPendingSaveState\(\{ retryDelayMs: delayMs \}\)/);
  assert.match(editor, /if \(!locallySaved \|\| state\.dirty\) return \{ status: 'local-save-failed' \}/);
  assert.match(editor, /await flushPendingSave\(\)/);
  assert.match(editor, /serializeProject\(record, \{ pretty: true \}\)/);
  assert.match(editor, /saveCheckpoint\(project, label\)/);
  assert.match(editor, /function drawProjectThumbnail\(sourceWidth, sourceHeight, metalAt, panel\)/);
  assert.match(editor, /encodedProjectMaskThumbnail\([\s\S]*record\.sheet/);
  assert.match(editor, /hydrateProjectThumbnails\(rows, renderToken\)/);
  assert.match(storage, /const CHECKPOINT_LIMIT = 10/);
  assert.match(storage, /const SYNC_STORE = 'projectSync'/);
  assert.match(storage, /export async function putProjectSync/);
  assert.match(storage, /export async function replaceProjectSyncOperation/);
  assert.match(storage, /transaction\(\[PROJECT_STORE, META_STORE\], 'readwrite'/);
  assert.match(storage, /localSyncPending: localDraft \? false : record\.localSyncPending !== false/);
  assert.match(storage, /LOCAL_DRAFT_PROJECT_ID = 'kerfloom-local-draft'/);
  assert.match(storage, /includeDraft \|\| row\.localDraft !== true/);
  assert.match(storage, /pending\.localChangeId === local\?\.localChangeId/);
  assert.match(projectSync, /export async function buildProjectBundle/);
  assert.match(projectSync, /export async function prepareProjectUpload/);
  assert.match(projectSync, /'Content-Encoding': upload\.contentEncoding/);
  assert.match(projectSync, /record\.localSyncPending && !pending\.has\(record\.id\)/);
  assert.match(projectSync, /!cached\?\.localSyncPending/);
  assert.match(projectSync, /export async function synchronizeProjectLibrary/);
  assert.match(projectSync, /project\.localSyncPending \|\| !project\.serverRevision/);
  assert.match(projectSync, /'If-Match': `"\$\{operation\.expectedRevision\}"`/);
  assert.match(projectSync, /status: 'conflict'/);
  assert.match(projectSync, /const newId = `conflict-\$\{identity\.slice\(0, 32\)\}`/);
  assert.match(projectSync, /isConflictCopyOperation/);
  assert.match(projectSync, /return rebaseConflictCopy\(active, error\.details\)/);
  assert.match(projectSync, /failures,[\s\S]*remapped,/);
  assert.match(editor, /result\.remapped\?\.find[\s\S]*state\.projectId = remappedProject\.id/);
  assert.match(editor, /activeId !== record\.id[\s\S]*await setLastProject\(activeId\)/);
  assert.match(editor, /Saved · “\$\{shortName\}” needs sync attention/);
  assert.match(projectSync, /Offline|navigator\.onLine/);
  assert.match(html, /Encrypted server workspace/);
  assert.match(editor, /Saved to server at/);
  assert.match(editor, /async function saveDraftAsProject/);
  assert.match(editor, /findDuplicateConflictGroups/);
  const openLibrary = editor.slice(
    editor.indexOf('async function openProjectLibrary'),
    editor.indexOf('function closeProjectLibrary'),
  );
  assert.ok(
    openLibrary.indexOf('dialog.showModal()') < openLibrary.indexOf('await flushPendingLocalSave()'),
    'the project library must become visible before saving or synchronizing',
  );
  assert.ok(
    openLibrary.indexOf('await refreshProjectLibrary()') < openLibrary.indexOf('void refreshOpenProjectLibraryFromServer(generation)'),
    'cached projects must render before the background server refresh starts',
  );
  assert.doesNotMatch(openLibrary, /flushPendingSave\(\)/);
  assert.match(editor, /async function refreshOpenProjectLibraryFromServer\(generation\)[\s\S]*?await syncWorkspaceProjects\(\)/);
  const editorStartup = editor.slice(editor.indexOf('export async function startEditor'));
  assert.ok(
    editorStartup.indexOf('await loadLastProject()') < editorStartup.indexOf('syncWorkspaceProjects({ announce: false })'),
    'the last local project must open before background server synchronization',
  );
  assert.match(storage, /const \{ localSource: _localSource, \.\.\.portableProject \} = project/);
  assert.match(storage, /export async function trashProject/);
  assert.match(storage, /export async function restoreProject/);
  assert.match(css, /\.project-library-dialog/);
  assert.match(css, /\.project-grid \{[\s\S]*?grid-auto-rows: max-content/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.project-library-dialog/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.mobile-projects-tool \{[\s\S]*?display: flex/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.mobile-sync-tool \{[\s\S]*?display: flex/);
  assert.match(css, /\.mobile-sync-tool\[data-state="queued"\]/);
  assert.match(css, /\.mobile-sync-tool\[data-state="offline"\]/);
  assert.match(css, /\.mobile-sync-tool\[data-state="warning"\]/);
  assert.match(editor, /\['btn-projects', 'btn-projects-mobile'\]/);
  assert.match(editor, /\['save-state', 'btn-sync-mobile'\]/);
  assert.match(editor, /\['btn-undo', 'btn-undo-mobile'\]/);
  assert.match(editor, /\['btn-redo', 'btn-redo-mobile'\]/);
});

test('server snapshots explicitly share complete projects and remain revocable', () => {
  for (const id of [
    'share-project-dialog', 'share-expiry', 'btn-create-share', 'share-link',
    'share-history', 'received-share-dialog', 'btn-import-shared-project',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(editor, /return buildProjectBundle\(record\)/);
  assert.match(projectSync, /schema: PROJECT_BUNDLE_SCHEMA[\s\S]*project: JSON\.parse\(serializeProject\(record\)\)[\s\S]*source,[\s\S]*checkpoints:[\s\S]*artifacts:/);
  assert.match(editor, /application\/vnd\.stencil-cnc\.share\+json/);
  assert.match(editor, /\/api\/shares\?expiresDays=/);
  assert.match(editor, /X-Share-Token/);
  assert.match(editor, /importReceivedShare/);
  assert.match(storage, /const ARTIFACT_STORE = 'artifacts'/);
  assert.match(storage, /export async function saveArtifact/);
  assert.match(storage, /export async function importCheckpoint/);
  assert.match(css, /\.share-project-dialog/);
});

test('PNG previews remain available before validation and are visibly marked as drafts', () => {
  assert.match(html, /id="btn-export-png"[^>]*disabled/);
  assert.match(html, /Draft previews include a validation watermark/);
  assert.match(html, /File names include the project, panel size, cut style, frame choice, purpose, and validation or preview timestamp/);
  assert.match(editor, /for \(const \[id, format\] of \[\['btn-export-svg', 'SVG'\], \['btn-export-dxf', 'DXF'\]\]\)/);
  assert.match(editor, /pngButton\?\.toggleAttribute\('disabled', !hasGeometry\)/);
  assert.match(editor, /const mask = geometryForExport\(\)/);
  assert.match(editor, /const draft = kind === 'png' && !validated/);
  assert.match(png, /KERFSPAN DRAFT · NOT VALIDATED FOR CUTTING/);
  assert.match(editor, /filename = exportFilename\('png', undefined, \{ draft \}\)[\s\S]*blob = await pngBlob\(mask, \{ draft, exactCircleHoles: previewCircleHoles \}\)[\s\S]*downloadBlob\(filename, blob\)/);
  assert.match(editor, /purpose: projectFile \? 'editable' : kind === 'png' \? draft \? 'draft-preview' : 'preview' : 'cut'/);
  assert.match(editor, /if \(kind !== 'png' && !validated\)/);
  assert.match(editor, /state\.exportTimestamp = state\.validation\.valid \? new Date\(\) : null/);
  assert.match(editor, /el\('btn-export-png'\)\?\.addEventListener\('click', \(\) => exportGeometry\('png'\)\)/);
});

test('exports disclose raster precision and retain an auditable release manifest', () => {
  for (const id of [
    'export-raster-resolution', 'export-raster-resolution-detail', 'raster-resolution-status',
    'export-simplify', 'curve-tolerance', 'vector-simplification-status',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /Edges lie on this physical grid|release record will capture/i);
  assert.match(html, /Every retained export carries immutable geometry and file hashes/);
  assert.match(editor, /effectiveRasterResolution\(mask, sheet\(\)\)/);
  assert.match(editor, /createReleaseManifest\(\{[\s\S]*?validationModelVersion: GEOMETRY_VALIDATION_MODEL_VERSION/);
  assert.match(editor, /saveArtifact\(state\.projectId, \{[\s\S]*?releaseManifest/);
  assert.match(editor, /vectorPreviewJobs\.run\(baseline \? 'vector-prepare' : 'vector-preview',[\s\S]*?exactCircleHoles: availableVectorDotHoles\(\)/);
  assert.match(geometryJobsCore, /prepareVectorGeometry[\s\S]*?postFitValidation = withSlatSpanCoverage\(validateDesign\(prepared\.rasterMask/);
  assert.match(editor, /!Object\.hasOwn\(controls, 'export-simplify'\)[\s\S]*?migratedControls\['export-simplify'\] = false/);
  assert.match(editor, /vectorManufacturingValidationRegressed\(baselineValidation, postFitValidation\)/);
  assert.match(editor, /contours: prepared\.exactRasterContours,[\s\S]*?matchedCircles: \[\]/);
  assert.match(editor, /vectorGeometry: preparedGeometry/);
  assert.match(editor, /vectorProcessing: preparedGeometry\?\.report/);
  assert.match(storage, /releaseManifest: normalizeReleaseManifest\(artifact\.releaseManifest\)/);
  assert.match(projectSync, /releaseManifest: artifact\.releaseManifest \?\? null/);
  assert.match(releaseManifest, /geometrySha256[\s\S]*?outputSha256[\s\S]*?manifestSha256/);
});

test('automatic supports stay separate and advertise when artwork made them stale', () => {
  assert.match(html, /id="automatic-support-stale"/);
  assert.match(html, /id="automatic-support-action"/);
  assert.match(editor, /state\.supportProposal = \{[\s\S]*?bridges: suggested/);
  assert.match(editor, /state\.bridges = \[\.\.\.manual, \.\.\.proposal\.bridges\]/);
  assert.match(editor, /markAutomaticSupportsStale\(\)/);
  assert.match(editor, /bridge\.source === 'automatic'/);
});

test('grouped manufacturing errors retain locatable geometry', () => {
  assert.match(editor, /function activeIssueDetails\(issue\)/);
  assert.match(editor, /details\?\.locations/);
  assert.match(editor, /highlighted\?\.phase === 'opening'/);
  assert.match(editor, /Array\.isArray\(activeDetails\.points\)/);
  assert.match(editor, /issue\.details\?\.locations\?\.length/);
});

test('manufacturing errors offer a combined reversible preview with per-occurrence overrides', () => {
  for (const id of [
    'repair-panel', 'btn-preview-repairs', 'repair-safety', 'repair-preview',
    'btn-repair-next', 'repair-similar', 'btn-discard-repairs',
    'btn-apply-repairs', 'btn-undo-repair', 'repair-category-slivers',
    'repair-category-gaps', 'repair-category-webs', 'repair-error-step',
    'repair-warning-step', 'btn-preview-warning-repairs', 'repair-warning-readiness', 'repair-layer-status',
    'btn-toggle-repair-layer', 'btn-clear-repair-layer', 'repair-plan-status',
    'repair-plan-note', 'repair-impact-title', 'repair-added-area', 'repair-removed-area',
    'repair-changed-area', 'repair-connectivity', 'repair-core-survival',
    'repair-raster-uncertainty', 'repair-validation-contract', 'repair-termination-title',
    'repair-termination-message', 'repair-next-actions', 'repair-diagnostics',
    'repair-rejection-reasons',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const strategy of ['preserve', 'balanced', 'durable']) {
    assert.match(html, new RegExp(`name="openingRepairStrategy"[^>]*value="${strategy}"`), strategy);
  }
  for (const action of ['close', 'enlarge', 'merge']) {
    assert.match(html, new RegExp(`data-repair-action="${action}"`), action);
  }
  assert.match(editor, /runGeometryJob\('repair'/);
  assert.match(geometryJobsCore, /planManufacturingRepairs\(payload\.mask/);
  assert.match(editor, /maximumBridges: 192/);
  assert.match(editor, /profileRef: contract\.profile/);
  assert.match(editor, /repairContractMatchesCurrent\(state\.repairPlan\.validationContract\)/);
  assert.match(geometryJobsCore, /measureRepairEffects\(before\.mask, after\.mask/);
  assert.match(editor, /describeRepairTermination\(/);
  assert.match(editor, /state\.repairPlan = plan;[\s\S]*?No automatic changes were kept/);
  assert.match(editor, /if \(mode === 'warnings'\)/);
  assert.match(editor, /warnings: false/);
  assert.ok(html.indexOf('id="repair-error-step"') < html.indexOf('id="repair-warning-step"'));
  assert.match(html, /id="btn-preview-warning-repairs"[^>]*disabled/);
  assert.match(editor, /plan\.outcome\.safeToApply/);
  assert.match(editor, /state\.repairPlan\.outcome\?\.safeToApply !== true/);
  assert.match(editor, /state\.repairItemIndex = Math\.min\(state\.repairItemIndex, plan\.items\.length - 1\)/);
  assert.match(editor, /manufacturingRepairs: \{/);
  assert.match(editor, /state\.repairPreviewBaseMask/);
  assert.match(editor, /state\.repairPreviewUsesExistingLayer/);
  assert.match(editor, /mergeRepairLayerEdits\(/);
  assert.match(editor, /setSmallOpeningRepairAction\(state\.repairPlan/);
  assert.match(editor, /await runValidation\(\)/);
  assert.match(editor, /function undoLastRepair\(\)/);
  assert.match(editor, /Repair close cuts/);
  assert.match(editor, /Remove tiny loose pieces/);
  assert.match(html, /id="repair-enlarge-label"/);
});

test('manual geometry tools use physical gestures, previews, and snapping', () => {
  for (const id of [
    'touchup-options', 'touchup-size', 'touchup-safety',
    'support-snap', 'support-follow-style',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const mode of ['freehand', 'straight', 'region']) {
    assert.match(html, new RegExp(`name="touchupMode" value="${mode}"`), mode);
  }
  assert.match(editor, /physicalStrokeIndices\(/);
  assert.match(editor, /function touchupFootprintIntersectsMask[\s\S]*?physicalDiscIndices[\s\S]*?length > 0/);
  assert.match(editor, /const canStart = mode === 'region'[\s\S]*?inside[\s\S]*?touchupFootprintIntersectsMask\(\{ x, y \}\)/);
  assert.match(editor, /connectedRegionIndices\(/);
  assert.match(editor, /state\.bridgePreview = \{ start: drawingFrom, end/);
  assert.match(editor, /function bridgeHandleAtPointer\(/);
  assert.match(editor, /function nearestRetainedPoint\(/);
  assert.match(editor, /function manualProblemReviewIsActive\(reviewAnchor\)/);
  assert.match(editor, /function scheduleManualValidationReview\(reviewAnchor\)/);
  assert.match(editor, /nextIssueReviewTarget\(state\.validation\.issues/);
  assert.match(editor, /Updating the issue queue/);
  assert.match(editor, /function clearIssueHighlight\(\)[\s\S]*?state\.highlightedIssue = null;[\s\S]*?renderIssues\(state\.issues\);[\s\S]*?draw\(\);/);
  assert.match(editor, /event\.key === 'Escape'[\s\S]*?clearIssueHighlight\(\)/);
  assert.match(editor, /manualGeometryEdit = false/);
  assert.match(editor, /!preserveManufacturingRepairs && !manualGeometryEdit/);
  assert.match(editor, /retireConflictingRepairEdit\(\s*state\.manufacturingRepairs/);
  assert.match(editor, /conflicting .* yielded to manual work/);
  assert.match(editor, /refresh\(\{ immediate: true, manualGeometryEdit: true \}\)/);
  assert.match(editor, /refresh\(\{ immediate: true, rebuildSourceMask: false, manualGeometryEdit: true \}\)/);
  assert.match(editor, /scheduleManualValidationReview\(reviewAnchor\);/);
  assert.match(editor, /promoteBridgeToManual\(draggingBridge\.bridge\)/);
});

test('supports are easy to select, move, resize, rotate, and delete', () => {
  for (const id of [
    'bridge-selection', 'selected-bridge-width', 'selected-bridge-length',
    'selected-bridge-angle', 'selected-bridge-center-x', 'selected-bridge-center-y',
    'support-list', 'btn-previous-support', 'btn-next-support', 'btn-delete-bridge',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /Pan<\/strong> moves only the view/);
  assert.match(html, /Drag the support[\s\S]*round endpoint/);
  assert.match(html, /Arrow keys move 1 mm[\s\S]*P\/N selects previous\/next[\s\S]*Delete removes/);
  assert.match(editor, /hoveredBridge: null/);
  assert.match(editor, /supportTapStart: null/);
  assert.match(editor, /manualSupportPoint\([\s\S]*\{ followDirection: false \}/);
  assert.match(editor, /event\.pointerType === 'touch' \? 24 : 14/);
  assert.match(editor, /function setBridgeGeometry\(/);
  assert.match(editor, /function setBridgeCenter\(/);
  assert.match(editor, /function translateBridge\(/);
  assert.match(editor, /function renderSupportList\(/);
  assert.match(editor, /function selectAdjacentBridge\(/);
  assert.match(editor, /return 'move'/);
  assert.match(editor, /\(event\.key === 'Delete' \|\| event\.key === 'Backspace'\)/);
  assert.match(editor, /\['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'\]/);
  assert.match(editor, /beginBridgeDrag\(event, hit, handle \|\| 'move'\)/);
  assert.match(editor, /pendingTap: true/);
  assert.match(editor, /Tap the end point, or press Escape to cancel/);
  assert.match(editor, /event\.key === 'Escape'[\s\S]*?state\.supportTapStart[\s\S]*?state\.selectedBridge[\s\S]*?toolOptionsKind/);
  assert.match(editor, /state\.tool === 'support'[\s\S]*?bridgeAtPointer\(event\)[\s\S]*?: null/);
});

test('smart-support proposals are reviewable and apply as one undoable change', () => {
  for (const id of [
    'support-proposal', 'support-proposal-connectivity', 'support-proposal-count',
    'support-proposal-fallbacks', 'btn-accept-support-proposal',
    'btn-discard-support-proposal',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(editor, /function supportPlanSignature\(/);
  assert.match(editor, /Existing supports remain unchanged until you accept/);
  assert.match(editor, /if \(proposal\.signature !== supportPlanSignature\(\)\)/);
  assert.match(editor, /state\.bridges = \[\.\.\.manual, \.\.\.proposal\.bridges\];[\s\S]*?pushHistory\(\)/);
  assert.match(editor, /Smart-support proposal discarded\. Existing supports were not changed/);
  assert.match(editor, /if \(state\.supportProposal\)[\s\S]*?context\.setLineDash/);
});

test('freehand material tools paint continuously but commit as one gesture', () => {
  assert.match(editor, /state\.touchupLive = mode === 'freehand' && operation !== 'restore'/);
  assert.match(editor, /scheduleLiveTouchupDraw\(\)/);
  assert.match(editor, /requestAnimationFrame\(\(\) => \{/);
  assert.match(editor, /paintSegment\(touchupStroke\.last, rasterPoint, \{/);
  assert.match(editor, /liveStructureMask: touchupStroke\.liveStructureMask/);
  assert.doesNotMatch(editor, /else if \(touchupStroke\) \{\s*if \(!inside\) return/);
  assert.match(editor, /touchupStroke\.mode === 'freehand'\)[\s\S]*?paintSegment\(touchupStroke\.last, rasterPoint/);
  assert.match(editor, /const kerf = !state\.touchupLive/);
  assert.match(editor, /state\.touchupLive = false;[\s\S]*?commitLiveManualGeometryEdit\(\);[\s\S]*?pushHistory\(\)/);
  assert.match(editor, /function commitLiveManualGeometryEdit\(\)[\s\S]*?invalidateValidation\(\{ clearAnalysis: true \}\)/);
  assert.match(editor, /projectEncodingJobs\.run\('encode-project-masks'/);
});

test('manual material work is an editable physical operation layer', () => {
  for (const id of ['tool-restore', 'tool-touchup-select', 'touchup-hud', 'touchup-smoothing',
    'manual-edit-list', 'manual-edit-operation', 'manual-edit-width', 'manual-edit-enabled',
    'btn-delete-manual-edit']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(editor, /rasterizeManualEdits\(mask, currentSheet/);
  assert.match(editor, /state\.manualEdits\.push\(edit\)/);
  assert.match(editor, /function manualEditAtPointer\(event\)/);
  assert.match(editor, /translateManualEdit\(/);
  assert.match(editor, /event\.code === 'Space'/);
  assert.match(editor, /event\.key === '\[' \|\| event\.key === '\]'/);
  assert.match(editor, /activateTouchupTool\('restore'\)/);
  assert.match(editor, /activateTouchupTool\('touchup-select'\)/);
  assert.match(editor, /else if \(state\.selectedManualEditId\) selectManualEdit\(null\)/);
});

test('Tools remains available beside the canvas and becomes a mobile bottom bar', () => {
  const css = fs.readFileSync(path.join(projectRoot, 'web/app.css'), 'utf8');
  assert.match(html, /id="tools-rail"[^>]*aria-labelledby="tools-title"/);
  assert.match(html, /id="tools-title">Tools</);
  for (const id of ['btn-projects-mobile', 'tool-pan', 'tool-icon-stencil', 'tool-keep', 'tool-remove', 'tool-restore', 'tool-touchup-select', 'tool-support', 'tool-problems', 'btn-fit']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(html, /id="btn-fit-toolbar"[^>]*>Fit<\/button>/);
  assert.match(html, /id="tool-icon-stencil"[^>]*aria-keyshortcuts="I"/);
  assert.match(html, /id="tool-icon-stencil"[^>]*aria-label="Apply Icon stencil style and open its settings"/);
  assert.match(html, /<span>Icon style<\/span>/);
  for (const id of ['tool-icon-stencil', 'tool-keep', 'tool-remove', 'tool-restore', 'tool-touchup-select', 'tool-support']) {
    assert.match(html, new RegExp(`id="${id}"[^>]*aria-controls="tool-options-panel"`));
  }
  assert.match(html, /id="tool-options-panel"[^>]*hidden/);
  assert.match(editor, /function activateIconStencil\(\)[\s\S]*?value="icoana"/);
  assert.match(editor, /function activateTouchupTool\(tool\)[\s\S]*?openToolOptions\(tool\)/);
  assert.match(editor, /function openToolOptions\(kind\)/);
  assert.match(editor, /nodes: Object\.freeze\(\['touchup-tool-settings'\]\)/);
  assert.match(editor, /nodes: Object\.freeze\(\['support-tool-settings'\]\)/);
  assert.match(editor, /const active = toolOptionsKind === 'icon' \? 'icon' : state\.tool/);
  assert.match(editor, /function closeToolOptions\(\{ returnFocus = false \} = \{\}\)/);
  assert.match(editor, /el\('tool-icon-stencil'\)\?\.addEventListener\('click', activateIconStencil\)/);
  assert.match(editor, /if \(editableTarget \|\| !canvasContext\) return;/);
  assert.match(editor, /if \(!canvasContext\) return;/);
  assert.doesNotMatch(html, /class="tool-grid"/);
  assert.match(editor, /state\.drawingBridge = tool === 'support'/);
  assert.match(editor, /\['btn-fit', 'btn-fit-toolbar'\]/);
  assert.match(editor, /el\('btn-add-bridge'\)\?\.addEventListener\('click', activateSupportTool\)/);
  assert.doesNotMatch(editor, /stage !== 'prepare' && state\.tool !== 'pan'/);
  assert.match(css, /grid-template-columns: 318px 64px minmax\(480px, 1fr\) 296px/);
  assert.match(css, /\.tools-rail \{[\s\S]*?position: fixed;[\s\S]*?bottom: 0;/);
});

test('the physical scale remains visible over both metal and openings', () => {
  const css = fs.readFileSync(path.join(projectRoot, 'web/app.css'), 'utf8');
  assert.match(html, /class="scale-indicator" id="scale-readout"/);
  assert.match(css, /\.scale-indicator \{[\s\S]*?color: #ef233c;[\s\S]*?text-shadow:/);
  assert.match(css, /\.scale-indicator span \{[\s\S]*?border: solid #ef233c;[\s\S]*?drop-shadow/);
});

test('smart supports use a global filter-aware aesthetic strategy', () => {
  assert.match(html, /id="bridge-count"[^>]*value="2"/);
  assert.match(html, /id="bridge-count-value"[^>]*>Aesthetic</);
  assert.match(html, /id="protect-faces"[^>]*type="checkbox" checked/);
  assert.doesNotMatch(html, /id="protect-faces"[^>]*disabled/);
  assert.match(html, /id="support-follow-features"[^>]*type="checkbox" checked/);
  assert.match(editor, /function smartBridgeStrategy\(/);
  assert.match(editor, /function bridgeFeatureGuidance\(\)/);
  assert.match(featureGuidance, /maximumDimension = 768/);
  assert.match(featureGuidance, /portraitRisk: faceInterior \* lightSkinLikelihood/);
  assert.match(editor, /featureGuidance: sampleImage \? bridgeFeatureGuidance\(\) : null/);
  assert.match(editor, /el\('support-follow-features'\)\?\.addEventListener\('change', supportPlanChanged\)/);
  assert.match(editor, /strategy\.preferredAngleDeg = barAngleDeg \+ 90/);
  assert.match(editor, /runGeometryJob\('support'/);
  assert.match(geometryJobsCore, /suggestKerfAwareBridges\(mask/);
  assert.match(editor, /minimumWebMm,\s*kerfMm,/);
  assert.match(html, /id="bridge-selection-meta"/);
  assert.match(editor, /bridge\.fallback === true/);
  assert.match(editor, /Shortest-path fallback/);
  assert.match(editor, /Planning smart supports/);
  assert.match(geometryJobsCore, /Image guidance failed; preserving detail with structural placement/);
  assert.match(editor, /smartBridgeStrategy\(\{ sampleImage: false \}\)/);
  assert.match(editor, /Image guidance was unavailable, so structural placement was used/);
  assert.match(editor, /Support planning failed before changing the geometry/);
  assert.match(editor, /supportSimulation\.postKerf\.componentCount === 1/);
  assert.match(html, /id="connectivity-detail"/);
  assert.match(editor, /Everything is one connected finished piece/);
  assert.match(editor, /MIN_WEB_DISCONNECT/);
  assert.match(editor, /Geometry must be repaired before export/);
});

test('slats add a configurable staggered structural stabilization pass', () => {
  assert.match(html, /id="stabilize-slats"[^>]*type="checkbox" checked/);
  assert.match(html, /id="max-cantilever"[^>]*value="250"/);
  assert.match(html, /id="stabilizer-organic"[^>]*value="75"/);
  assert.doesNotMatch(html, /id="max-cantilever"[^>]*disabled/);
  assert.match(editor, /strategy\.slatPitchMm = guide\?\.pattern\?\.pitchMm \?\? toMm\(numberField\('style-pitch', 38\)\) \* placedStyleScale\(\)/);
  assert.match(editor, /strategy\.maximumUnsupportedSpanMm = toMm\(numberField\('max-cantilever', 250\)\)/);
  assert.match(editor, /strategy\.organicVariation = numberField\('stabilizer-organic', 75\) \/ 100/);
  assert.match(editor, /bridge\.stabilizer/);
  assert.match(editor, /function slatStabilizationExportBlocker\(\)/);
  assert.match(editor, /Review and accept the current smart-support proposal/);
  assert.match(editor, /setStage\('support'\);[\s\S]*?toast\(slatBlocker\)/);
  assert.match(editor, /gate\.dataset\.tooltip = tooltip/);
  assert.match(html, /data-export-gate="svg"/);
  assert.match(html, /data-export-gate="dxf"/);
  assert.match(css, /\.export-button-gate\[data-tooltip\]::after/);
  assert.match(projectCore, /bridge\.stabilizer === true/);
  assert.match(html, /Controls slat span/);
});

test('server rendering has a visible queued and in-flight progress state', () => {
  for (const id of ['render-progress', 'render-progress-title', 'render-progress-detail']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(html, /id="render-progress"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(editor, /setRenderProgress\('queued'\)/);
  assert.match(editor, /setRenderProgress\('running', requestedStyle\)/);
  assert.match(editor, /viewport\?\.setAttribute\('aria-busy', String\(visible\)\)/);
});

test('long geometry work is cancellable, measured, and protected from stale results', () => {
  for (const id of [
    'btn-processing-cancel', 'btn-processing-retry', 'btn-processing-dismiss',
    'processing-metrics-list', 'btn-clear-processing-metrics',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(editor, /createWorkerJobRunner\(\{ workerUrl: '\/workers\/geometry\.js' \}\)/);
  for (const kind of ['validate', 'repair', 'repair-evaluate', 'support']) {
    assert.match(editor + geometryWorker + geometryJobsCore, new RegExp(`['"]${kind}['"]`), kind);
  }
  assert.match(editor, /geometryJobs\.cancel\('Processing cancelled; the current geometry was kept'\)/);
  assert.match(editor, /transfer: \[validationMask\.data\.buffer\]/);
  assert.match(editor, /requestedRevision !== state\.revision/);
  assert.match(editor, /repairContractMatchesCurrent\(proposal\.validationContract\)/);
  assert.match(editor, /requestedSignature !== supportPlanSignature\(\)/);
  assert.match(editor, /state\.repairPlan !== plan/);
  assert.match(editor, /recordProcessingMetric\('render'/);
  assert.match(editor, /recordProcessingMetric\('local save'/);
  assert.match(editor, /recordProcessingMetric\('server sync'/);
  assert.match(html, /Only task names, durations, outcome, device layout, and timestamps are stored/);
  assert.match(geometryWorker, /self\.onmessage/);
  assert.match(geometryWorker, /kind: "result"/);
  assert.match(geometryWorker, /collectTransferableBuffers\(result\)/);
  assert.match(geometryJobsCore, /validateManufacturingGeometry\(payload\.mask, payload\.options, report\)/);
});

test('a new editor opens on an unlinked 1250 by 2500 mm panel', () => {
  assert.match(html, /id="panel-width"[^>]*value="1250"/);
  assert.match(html, /id="panel-height"[^>]*value="2500"/);
  assert.match(html, /id="btn-link-dimensions"[^>]*aria-pressed="false"/);
  assert.match(editor, /numberField\('panel-width', 1250\)/);
  assert.match(editor, /numberField\('panel-height', 2500\)/);
  assert.match(html, /name="panelOrientation" value="portrait" checked/);
  assert.match(html, /name="panelOrientation" value="landscape"/);
  assert.match(editor, /orientSheet\(sheet\(\), node\.value\)/);
});

test('panel presets provide standard sizes and remain orientation-aware', () => {
  assert.match(html, /id="panel-size-preset"/);
  for (const [value, dimensions] of [
    ['a0', '841 × 1189'],
    ['a1', '594 × 841'],
    ['a2', '420 × 594'],
    ['a3', '297 × 420'],
    ['a4', '210 × 297'],
    ['sheet-1250-2050', '1250 × 2050'],
    ['sheet-1250-2500', '1250 × 2500'],
  ]) {
    assert.match(html, new RegExp(`value="${value}"[^>]*>[^<]*${dimensions}`), value);
  }
  assert.match(html, /value="custom">Custom/);
  assert.match(editor, /const PANEL_SIZE_PRESETS = Object\.freeze/);
  assert.match(editor, /orientSheet\(preset, selectedPanelOrientation\(\)\)/);
  assert.match(editor, /syncPanelSizePreset\(\{ preserveCustom: true \}\)/);
  assert.match(editor, /el\('panel-size-preset'\)\?\.addEventListener\('change'/);
});

test('artwork can be positioned, rotated, and zoomed as persistent geometry', () => {
  for (const id of [
    'artwork-scale', 'artwork-rotation', 'artwork-offset-x', 'artwork-offset-y',
    'btn-position-artwork', 'btn-reset-artwork-transform',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(editor, /artworkTransform: artworkTransform\(\)/);
  assert.match(editor, /pointFromArtworkPlacement\(/);
  assert.match(editor + featureGuidance, /pointToArtworkPlacement\(/);
  assert.match(editor, /state\.tool === 'artwork'/);
  assert.match(editor, /draggingArtwork/);
  assert.match(editor, /context\.rotate\(\(state\.placement\.rotationDeg \|\| 0\)/);
});

test('versioned cutting profiles remain provisional until the shop records evidence', () => {
  assert.match(html, /value="general-plasma" selected>General plasma starting point/);
  assert.match(html, /id="cutting-profile-status"[^>]*data-status="provisional"[^>]*>Provisional/);
  for (const id of [
    'cutting-profile-name', 'cutting-profile-process', 'cutting-profile-material',
    'cutting-profile-grade', 'cutting-profile-thickness', 'cutting-profile-machine',
    'cutting-profile-consumable', 'cutting-profile-provenance', 'cutting-profile-evidence',
    'cutting-profile-verified-by', 'btn-verify-cutting-profile',
  ]) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /Profile identity &amp; verification evidence/);
  assert.match(html, /Provisional profiles guide geometry but are not evidence that a setup has been tested/);
  assert.match(editor, /profile: cuttingProfileFromControls\(\)/);
  assert.match(editor, /profileSnapshot: cuttingProfileFromControls\(\)/);
  assert.match(storage, /profileSnapshot: artifact\.profileSnapshot[\s\S]*?normalizeCuttingProfile/);
  assert.match(projectSync, /profileSnapshot: artifact\.profileSnapshot \?\? null/);
  assert.match(editor, /cuttingProfileVerificationProblems\(candidate\)/);
  assert.match(editor, /state\.lastValidatedAt = null/);
  assert.match(editor, /function restore\(serialised\)[\s\S]*?applyControls\(data\.controls\);[\s\S]*?syncCuttingProfileControls\(data\.cuttingProfile/);
  assert.match(editor, /saved measurement unit is known[\s\S]*?syncCuttingProfileControls\(project\.manufacturing\.profile\)/);
  assert.match(editor, /async function loadProjectState\(project[\s\S]*?project = upgradeProjectRecord\(project\)/);
  assert.match(storage, /function migrateCachedProject\(record\)[\s\S]*?upgradeProjectRecord\(record\)/);
  assert.match(html, /id="min-web"[^>]*min="2"[^>]*value="3"/);
  assert.match(html, /3 mm default, 2 mm lower exploration limit/);
  assert.match(html, /id="min-opening"[^>]*value="2"/);
  assert.match(editor, /const PLASMA_MIN_OPENING_MM = 2/);
  assert.match(editor, /const PLASMA_MIN_WEB_MM = 2/);
  assert.match(editor, /function enforcePlasmaLimits\(\)/);
  const prepareStart = html.indexOf('id="panel-prepare"');
  const panelStart = html.indexOf('id="panel-panel"');
  const supportStart = html.indexOf('id="panel-support"');
  const profile = html.indexOf('id="manufacturing-profile"');
  const polarity = html.indexOf('id="polarity"');
  assert.ok(polarity > prepareStart && polarity < panelStart, 'material polarity belongs in Prepare');
  assert.ok(profile > panelStart && profile < supportStart, 'plasma controls belong in Panel');
  assert.equal((html.match(/data-edit-manufacturing/g) ?? []).length, 2);
  assert.equal((html.match(/data-manufacturing-summary/g) ?? []).length, 2);
  assert.match(editor, /setStage\('panel'\)/);
  assert.match(editor, /manufacturing-settings/);
  assert.match(html, /id="bridge-width"[^>]*min="2"/);
  assert.match(html, /id="selected-bridge-width"[^>]*min="2"/);
  assert.match(editor, /form\.set\('punte_min_mm', String\(toMm\(numberField\('min-web', 3\)\)\)\)/);
  assert.match(editor, /form\.set\('kerf_mm', String\(toMm\(numberField\('kerf', 1\.2\)\)\)\)/);
  assert.match(editor, /form\.set\('interpretare_geometrie', state\.geometryInterpretation\)/);
  assert.match(editor, /form\.set\('fanta_min_mm', String\(Math\.max\(/);
  assert.match(html, /id="prekerf-web-note"/);
  assert.match(html, /id="preview-pre-kerf"[^>]*name="kerfPreview"/);
  assert.match(html, /id="simulate-kerf"[^>]*name="kerfPreview"[^>]*checked/);
  assert.match(editor, /state\.kerfPreviewMask = finishedGeometryPreview\(state\.designMask\)/);
  assert.match(html, /apply inside\/outside compensation once in CAM/i);
});

test('panel fitting uses visible generated artwork rather than empty source border', () => {
  assert.match(editor, /trimMaskToContent\(mask, visibleContentValue\(\)\)/);
  assert.match(editor, /state\.contentBounds = trimmed\.bounds/);
  assert.match(editor, /bounds\.width \/ sourceSize\.width \* preview\.width/);
  assert.match(editor, /fillLetterboxWithMetal: true/);
  assert.match(html, /id="panel-margin"[^>]*value="0"/);
  assert.match(html, /id="placement-fit-version"[^>]*value="2"/);
  assert.match(html, /fill unused axis with metal/);
  assert.match(editor, /Number\(controls\['panel-margin'\]\) === 35/);
});

test('photograph styles start from the benchmarked creative defaults', () => {
  assert.match(html, /name="cutStyle" value="lamele" checked/);
  assert.doesNotMatch(html, /name="cutStyle" value="line-art" checked/);
  assert.match(editor, /const DEFAULT_IMPORT_STYLE = 'lamele'/);
  assert.match(editor, /enforcePlasmaLimits\(\);\s+activateStyleSettings\(selectedCutStyle\(\)\);\s+setMode/);
  const values = {
    'style-threshold': '50',
    'style-outline': '60',
    'style-icon-balance': '56',
    'style-icon-detail': '65',
    'style-icon-line-width': '3',
    'style-icon-simplify': '3',
    'style-icon-halo-scale': '135',
    'style-graphic-balance': '50',
    'style-graphic-detail': '70',
    'style-graphic-simplify': '1.5',
    'style-line-detail': '40',
    'style-wood-spacing': '12',
    'style-wood-length': '20',
    'style-silhouette-smooth': '8',
    'style-contour-levels': '5',
    'style-contour-width': '2.5',
    'style-ray-count': '64',
    'style-ray-center-x': '25',
    'style-ray-center-y': '50',
    'style-ray-cutoff': '12',
    'style-ornament-detail': '40',
    'style-pitch': '38',
    'style-slat-angle': '-55',
    'style-angle': '30',
    'style-row-pitch': '9',
    'style-cell': '12',
    'style-dot-pitch': '41',
    'style-dot-max': '33.8',
    'style-dot-angle': '10',
    'style-dot-cutoff': '42',
    'style-tone-brightness': '0',
    'style-tone-contrast': '0',
    'style-gain': '2.2',
    'style-smooth': '0.55',
    'style-curve': '1.4',
  };
  for (const [id, value] of Object.entries(values)) {
    assert.match(html, new RegExp(`id="${id}"[^>]*value="${value}"`), id);
  }
  assert.match(html, /id="style-cutout"[^>]*type="checkbox">/);
  assert.match(html, /id="style-clothes"[^>]*type="checkbox" checked>/);
  assert.match(html, /id="tone-adjustments"/);
  assert.match(html, /These adjustments change both the interpretation and the generated artwork/);
  assert.match(editor, /form\.set\('luminozitate_ton', String\(numberField\('style-tone-brightness', 0\)\)\)/);
  assert.match(editor, /form\.set\('contrast_ton', String\(numberField\('style-tone-contrast', 0\)\)\)/);
  assert.match(editor, /'style-tone-brightness', 'style-tone-contrast'/);
  assert.match(html, /id="style-photo-common"[\s\S]*?id="tone-inspector"[\s\S]*?id="style-curve-control"/);
  assert.match(css, /\.tone-inspector \{[\s\S]*?width: 100%;[\s\S]*?background: var\(--surface-2\)/);
  assert.doesNotMatch(css, /\.tone-inspector \{[^}]*position: absolute/);
  assert.match(editor, /const photoStyle = selectedCutStyle\(\) !== 'line-art';[\s\S]*?toggleAttribute\('hidden', !photoStyle\)/);
  assert.doesNotMatch(editor, /toggleAttribute\('hidden', state\.view !== 'tone' \|\| !preview\)/);
  assert.match(editor, /form\.set\('gamma', String\(numberField\('style-curve', 1\.4\)\)\)/);
  assert.match(html, /name="cutStyle" value="icoana"/);
  assert.match(html, /id="style-icon-halo"[^>]*type="checkbox" checked/);
  assert.match(html, /Only adds or removes the halo; it does not disable Icon stencil/);
  assert.match(editor, /const MANUAL_ONLY_STYLES = new Set\(\['icoana'\]\)/);
  assert.match(editor, /function resetManualStyleForNewImage\(\)[\s\S]*?DEFAULT_IMPORT_STYLE[\s\S]*?state\.mode = 'photo'/);
  assert.match(editor, /state\.validation = null;\s+resetManualStyleForNewImage\(\);\s+resetHistory\(\)/);
  assert.match(editor, /icoana: Object\.freeze\(\{/);
  assert.match(editor, /form\.set\('prag_icoana'/);
  assert.match(editor, /strategy\.preferredAngleDeg = 0/);
  assert.match(editor, /form\.set\('unghi_lamele', String\(numberField\('style-slat-angle', -55\)\)\)/);
  assert.match(editor, /lamele: Object\.freeze\(\{/);
  assert.match(editor, /'style-gain': '3'/);
  assert.match(editor, /'style-smooth': '0\.70'/);
  assert.match(editor, /'style-curve': '0\.8'/);
  assert.match(editor, /'style-cutout': true/);
  assert.match(editor, /styleSettings: cloneStyleSettings\(state\.styleSettings\)/);
  assert.match(html, /name="cutStyle" value="puncte"/);
  assert.match(html, /<strong>Variable dots<\/strong>/);
  assert.match(editor, /form\.set\('pas_puncte_mm'/);
  assert.match(editor, /form\.set\('diametru_max_puncte_mm'/);
  assert.match(editor, /puncte: Object\.freeze\(\{/);
  assert.match(editor, /puncte: Object\.freeze\(\{[\s\S]*?'style-gain': '3\.3'[\s\S]*?'style-smooth': '0\.30'[\s\S]*?'style-curve': '1\.2'[\s\S]*?'style-cutout': true[\s\S]*?'style-clothes': false/);
  assert.match(html, /name="cutStyle" value="flux"/);
  assert.match(html, /<strong>Flow engraving<\/strong>/);
  assert.match(html, /id="style-flow-follow"[^>]*value="72"/);
  assert.match(html, /id="style-flow-width"[^>]*value="7"/);
  assert.match(editor, /form\.set\('pas_flux_mm'/);
  assert.match(editor, /form\.set\('urmarire_flux'/);
  assert.match(editor, /flux: Object\.freeze\(\{[\s\S]*?'style-cutout': true[\s\S]*?'style-clothes': false/);
});

test('cut styles use a compact categorized picker on desktop and mobile', () => {
  assert.match(html, /id="style-picker-trigger"[^>]*aria-haspopup="dialog"[^>]*aria-controls="style-picker-dialog"/);
  assert.match(html, /<dialog[^>]*id="style-picker-dialog"[^>]*aria-labelledby="style-picker-title"/);
  for (const category of ['Prepared artwork', 'Portrait and stencil', 'Lines and engraving', 'Geometric patterns', 'Decorative']) {
    assert.match(html, new RegExp(`>${category}<`), category);
  }
  assert.equal((html.match(/name="cutStyle"/g) || []).length, 14);
  assert.match(editor, /function syncStylePicker\(\)/);
  assert.match(editor, /function openStylePicker\(\)/);
  assert.match(editor, /function positionStylePicker\(\)[\s\S]*?max-width: 720px/);
  assert.match(editor, /closeStylePicker\(\{ returnFocus: true \}\);[\s\S]*?activateStyleSettings/);
  assert.match(css, /\.style-picker-grid\s*\{[\s\S]*?grid-template-columns: repeat\(2/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.style-picker-dialog\s*\{[\s\S]*?inset: auto 0 0/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.style-picker-grid\s*\{[\s\S]*?grid-template-columns: 1fr/);
});

test('radial cuts expose an actual hub diameter and split rays outward', () => {
  assert.match(html, /Maximum rays <small>Rays split progressively toward the outside/);
  assert.match(html, /id="style-ray-count"[^>]*max="192"/);
  assert.match(html, /id="style-ray-hub"[^>]*value="50"/);
  assert.match(html, /id="style-ray-center-auto"[^>]*type="checkbox" checked/);
  assert.match(html, /id="style-ray-center-x"[^>]*value="25" disabled/);
  assert.match(html, /id="style-ray-center-y"[^>]*value="50" disabled/);
  assert.match(editor, /form\.set\('centru_raze_automat'/);
  assert.match(editor, /form\.set\('diametru_miez_raze_mm'/);
  assert.match(editor, /radial\.matchedMetal/);
  assert.match(editor, /25% \/ 50% fallback/);
});

test('Tone stays selectable after restoring a project without its server preview', () => {
  assert.match(html, /id="tone-inspector-copy"/);
  assert.match(editor, /const preview = lineArtTonePreview\(\);[\s\S]*?provisional: true/);
  assert.match(editor, /const tonePreview = currentTonePreview\(\);\s+const toneReady = Boolean\(tonePreview\)/);
  assert.match(editor, /Source luminance preview\. Re-render to reconstruct the exact artwork interpretation\./);
  assert.match(editor, /Source luminance preview; re-render for the exact interpretation/);
});

test('application markup has no duplicate element ids', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const duplicate = ids.find((id, index) => ids.indexOf(id) !== index);
  assert.equal(duplicate, undefined, `duplicate id: ${duplicate}`);
});

test('a page opened without a secure context explains why and cannot redeem', () => {
  // Cookie, service worker and crypto.subtle all need https or localhost; a
  // LAN address over plain HTTP would accept an invite and then fail to keep it.
  assert.match(html, /id="gate-insecure"[^>]*hidden/);
  assert.match(app, /if \(!window\.isSecureContext\) \{[\s\S]*?gate-insecure[\s\S]*?submit\.disabled = true/);
});

test('the exact Variable Dots layer is shown by its hidden attribute', () => {
  // SVG elements have no `hidden` property: assigning it left the markup's
  // attribute in place, so the exact circles were never displayed.
  assert.doesNotMatch(editor, /layer\.hidden\s*=/);
  assert.match(editor, /function drawVectorDotPreview[\s\S]*?layer\.removeAttribute\('hidden'\)/);
});

test('Variable dots offers fixed, nested, and stipple layouts', () => {
  assert.match(html, /<select id="style-dot-layout"[\s\S]*?value="grila" selected>Fixed grid[\s\S]*?value="imbricat">Nested grid[\s\S]*?value="stipplu">Stipple/);
  assert.match(html, /id="style-dot-pitch-dark"/);
  assert.match(editor, /form\.set\('aranjare_puncte', layout\)/);
  assert.match(editor, /form\.set\('pas_min_puncte_mm'/);
  // Older projects have no layout control and must keep the fixed grid.
  assert.match(editor, /'style-dot-layout': 'grila'/);
});
