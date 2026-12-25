// Electron main process: protocol, windows, IPC, persistence.
import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell, session } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import appConfig from '../../app.config.json';
import { cleanTemp, configureElectronPaths, dirs, ensureDirs, rendererRoot, resolveModelFile, smokeTest } from './paths';
import { echoToConsole, log } from './logger';
import { loadSettings, loadWindowState, saveSettings, saveWindowState, settingsRecovered } from './settings';
import { cacheSize, clearCache, clearHistory, exportProgress, getProgress, getSession, getThumbs, exportReportPdf, getQuiz, importProgress, progressOp, putThumb, recovered, resetApp, saveQuiz, saveSession } from './persistence';
import { getLegal } from './legal';
import { parseOsteoUrl } from './protocolPath';
import { loadAnatomyStandard, loadAnchors, loadLandmarks, loadLayers, loadRegions, modelSignatures, saveAnchors, saveDutchName } from './data';
import type { Bootstrap, Settings, SmokeResult } from '../shared/types';

// Custom protocol: osteo://app/... serves the UI and osteo://app/models/<layer>/<file> serves models (one origin, see protocolPath.ts). Fully offline.
protocol.registerSchemesAsPrivileged([
  { scheme: 'osteo', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

// No background network activity of Chromium (component updates, sync, pings, domain reliability).
for (const sw of ['disable-background-networking', 'disable-component-update', 'disable-sync', 'no-pings', 'disable-domain-reliability', 'disable-breakpad']) app.commandLine.appendSwitch(sw);
const startedAt = Date.now();
let blockedRequests = 0;

configureElectronPaths();
app.setName(appConfig.fullName);
if (process.platform === 'win32') app.setAppUserModelId(appConfig.appId);

const windowsBuild = process.platform === 'win32' ? Number(os.release().split('.')[2] ?? 0) : 0;
const micaSupported = windowsBuild >= 22621; // Windows 11 22H2 or newer
const OPAQUE = '#14171c';
const CLEAR = '#00000000';

/** The only links of the app that may open outside it (About: the maker, the licence texts). They open in the default browser; everything else is refused. */
const OPEN_OUTSIDE = /^https:\/\/(github\.com\/PwndAtomic\/|creativecommons\.org\/|opensource\.org\/)/;
function openOutside(url: string): { action: 'deny' } {
  if (OPEN_OUTSIDE.test(url)) void shell.openExternal(url);
  return { action: 'deny' };
}

let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;
let presentationMode = false;
let smokeDone = false;

if (smokeTest) {
  echoToConsole(true);
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
}

function isInside(base: string, target: string): boolean {
  const rel = path.relative(base, target);
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

const APP_CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** Electron hardening: no network at all, no permissions, no webviews, no new windows, strict navigation. */
function installSecurity(): void {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    const blocked = /^(https?|wss?|ftp):/i.test(details.url);
    if (blocked) { blockedRequests++; log('warn', 'Blocked network request: ' + details.url.split('?')[0].slice(0, 120)); }
    callback({ cancel: blocked });
  });
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'clipboard-sanitized-write'));
  ses.setPermissionCheckHandler((_wc, permission) => permission === 'clipboard-sanitized-write');
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', (e) => e.preventDefault());
    contents.setWindowOpenHandler(({ url }) => openOutside(url));
    contents.on('will-navigate', (e, url) => { if (!url.startsWith('osteo://app/')) e.preventDefault(); });
  });
}

function registerProtocol(): void {
  protocol.handle('osteo', async (request) => {
    const target = parseOsteoUrl(request.url);
    if (!target) return new Response('Not found', { status: 404 });
    if (target.kind === 'model') {
      const file = resolveModelFile(target.folder, target.file);
      return file ? net.fetch(pathToFileURL(file).toString()) : new Response('Not found', { status: 404 });
    }
    // UI files may live inside app.asar, so they are read with fs (asar-aware) instead of net.fetch.
    const base = rendererRoot();
    const full = path.join(base, target.rel);
    if (!isInside(base, full) || !fs.existsSync(full)) return new Response('Not found', { status: 404 });
    const body = await fs.promises.readFile(full);
    const type = MIME[path.extname(full).toLowerCase()] ?? 'application/octet-stream';
    const headers: Record<string, string> = { 'content-type': type };
    if (type.startsWith('text/html')) headers['content-security-policy'] = APP_CSP;
    return new Response(body, { status: 200, headers });
  });
}

function buildBootstrap(): Bootstrap {
  const settings = loadSettings();
  return {
    config: appConfig, settings, layers: loadLayers(), regions: loadRegions(),
    // true = this Windows can show Mica or Acrylic; the saved choice is applied live by the page (the 'mica' class) and by applyBackdrop below
    micaActive: micaSupported, windowsBuild, presentationMode,
    smokeTest, userModelsDir: dirs.models, dataRoot: dirs.root,
    landmarks: loadLandmarks(), landmarkAnchors: loadAnchors(),
    progress: getProgress(), session: getSession(), modelSignatures: modelSignatures(),
    recovered: { settings: settingsRecovered, progress: recovered.progress, session: recovered.session, quiz: recovered.quiz },
    quiz: getQuiz(), anatomyStandard: loadAnatomyStandard(),
  };
}

function createSplash(): void {
  splashWindow = new BrowserWindow({
    width: 520, height: 320, frame: false, resizable: false, movable: true, show: false, center: true,
    alwaysOnTop: true, skipTaskbar: true, transparent: false, backgroundColor: '#12151a', title: appConfig.fullName,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  splashWindow.once('ready-to-show', () => splashWindow?.show());
  void splashWindow.loadURL('osteo://app/splash.html');
}

/** Mica, Acrylic or off, while the app runs: the material and the window colour change together (a clear window shows the material, a solid one hides it). */
function applyBackdrop(win: BrowserWindow, backdrop: Settings['backdrop']): void {
  if (!micaSupported || win.isDestroyed()) return;
  const on = backdrop !== 'none';
  win.setBackgroundMaterial(on ? backdrop : 'none');
  win.setBackgroundColor(on ? CLEAR : OPAQUE);
}

function createMainWindow(): void {
  const settings = loadSettings();
  const st = loadWindowState();
  const useMaterial = micaSupported && settings.backdrop !== 'none';
  const win = new BrowserWindow({
    x: st.x, y: st.y, width: st.width, height: st.height, minWidth: 960, minHeight: 600, show: false,
    title: appConfig.fullName, icon: path.join(app.getAppPath(), 'build', 'icon.ico'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#e8eaf0', height: 48 },
    backgroundMaterial: useMaterial ? settings.backdrop : 'none',
    backgroundColor: useMaterial ? CLEAR : OPAQUE,
    webPreferences: {
      preload: path.join(app.getAppPath(), 'dist-electron', 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, devTools: !app.isPackaged,
      allowRunningInsecureContent: false, navigateOnDragDrop: false,
      spellcheck: false, backgroundThrottling: !smokeTest, // saves energy when the window is hidden or minimized
    },
  });
  mainWindow = win;
  win.setMenuBarVisibility(false);
  win.on('page-title-updated', (e) => e.preventDefault());

  win.webContents.setWindowOpenHandler(({ url }) => openOutside(url));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('osteo://app/')) e.preventDefault(); });

  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') setPresentation(win, !presentationMode);
    else if (input.key === 'Escape' && presentationMode) setPresentation(win, false);
  });

  let saveTimer: NodeJS.Timeout | undefined;
  const persist = () => {
    if (win.isDestroyed() || win.isFullScreen() || win.isMinimized()) return;
    const b = win.getNormalBounds();
    saveWindowState({ x: b.x, y: b.y, width: b.width, height: b.height, maximized: win.isMaximized() });
  };
  const schedule = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 400); };
  win.on('resize', schedule); win.on('move', schedule); win.on('maximize', schedule); win.on('unmaximize', schedule);
  win.on('close', persist);

  win.once('ready-to-show', () => {
    if (st.maximized) win.maximize();
    win.show();
    log('info', `startup: main window shown after ${Date.now() - startedAt} ms`);
    splashWindow?.close(); splashWindow = null;
  });
  win.on('closed', () => { mainWindow = null; });
  win.webContents.on('render-process-gone', (_e, d) => log('error', 'Renderer process gone: ' + d.reason + ' (exit code ' + d.exitCode + ')'));
  // Diagnostics (written to the log; no data leaves the PC): where does loading stop?
  const wc = win.webContents;
  wc.on('did-start-loading', () => log('info', `diag: page loading started after ${Date.now() - startedAt} ms`));
  wc.on('dom-ready', () => log('info', `diag: DOM ready after ${Date.now() - startedAt} ms`));
  wc.on('did-finish-load', () => log('info', `diag: page loaded after ${Date.now() - startedAt} ms`));
  wc.on('did-fail-load', (_e, code, desc, url) => log('error', `diag: page failed to load (${code} ${desc}) ${url}`));
  wc.on('unresponsive', () => log('warn', 'diag: the page is not responding'));
  wc.on('responsive', () => log('info', 'diag: the page responds again'));
  wc.on('console-message', (_e, level, message, line, source) => { if (level >= 2) log(level >= 3 ? 'error' : 'warn', `console: ${message} (${String(source).split('/').slice(-2).join('/')}:${line})`); });
  // If the first frame is very late (slow GPU start), show the window anyway so the splash never hangs.
  setTimeout(() => { if (!win.isDestroyed() && !win.isVisible()) { log('warn', 'diag: ready-to-show did not fire within 8 s, showing the window anyway'); win.show(); splashWindow?.close(); splashWindow = null; } }, 8000);

  void win.loadURL('osteo://app/index.html');
}

function setPresentation(win: BrowserWindow, on: boolean): void {
  presentationMode = on;
  win.setFullScreen(on);
  win.webContents.send('presentation-changed', on);
}

function finishSmoke(result: SmokeResult): void {
  if (smokeDone) return;
  smokeDone = true;
  process.stdout.write('SMOKE_RESULT ' + JSON.stringify(result) + '\n');
  app.exit(result.ok ? 0 : 1);
}

function registerIpc(): void {
  ipcMain.handle('app:bootstrap', () => buildBootstrap());
  ipcMain.handle('settings:set', (_e, patch: Partial<Settings>) => {
    const next = saveSettings(typeof patch === 'object' && patch ? patch : {});
    if (mainWindow) applyBackdrop(mainWindow, next.backdrop);
    return next;
  });
  ipcMain.handle('window:presentation', () => {
    if (mainWindow) setPresentation(mainWindow, !presentationMode);
    return presentationMode;
  });
  ipcMain.handle('models:openFolder', async () => { await shell.openPath(dirs.models); });
  ipcMain.on('log:write', (_e, level: string, message: string) => {
    log(level === 'error' || level === 'warn' ? level : 'info', 'renderer: ' + String(message));
  });
  ipcMain.handle('progress:op', (_e, op: unknown) => progressOp(op));
  ipcMain.on('session:save', (_e, session: unknown) => saveSession(session));
  ipcMain.handle('legal:get', () => getLegal());
  ipcMain.handle('quiz:save', (_e, data: unknown) => { saveQuiz(data); });
  ipcMain.handle('quiz:pdf', (_e, html: unknown) => exportReportPdf(html, mainWindow));
  ipcMain.handle('progress:export', () => exportProgress(mainWindow));
  ipcMain.handle('progress:import', () => importProgress(mainWindow));
  ipcMain.handle('cache:size', () => cacheSize());
  ipcMain.handle('cache:clear', () => clearCache());
  ipcMain.handle('history:clear', () => clearHistory());
  ipcMain.handle('app:reset', () => (smokeTest ? false : resetApp(mainWindow)));
  ipcMain.handle('dutch:save', (_e, id: unknown, name: unknown) => { saveDutchName(id, name); });
  ipcMain.handle('thumbs:get', (_e, keys: unknown) => getThumbs(keys));
  ipcMain.handle('thumbs:put', (_e, key: unknown, dataUrl: unknown) => { putThumb(key, dataUrl); });
  ipcMain.handle('landmarks:save', (_e, anchors: unknown) => { saveAnchors(anchors); });
  ipcMain.handle('screenshot:save', async (_e, dataUrl: unknown): Promise<string | null> => {
    const prefix = 'data:image/png;base64,';
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith(prefix) || dataUrl.length > 80_000_000) return null;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const win = mainWindow;
    const options = { title: appConfig.fullName, defaultPath: path.join(app.getPath('pictures'), `${appConfig.fileSafeName}-${stamp}.png`), filters: [{ name: 'PNG', extensions: ['png'] }] };
    const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return null;
    await fs.promises.writeFile(result.filePath, Buffer.from(dataUrl.slice(prefix.length), 'base64'));
    log('info', 'Screenshot saved: ' + result.filePath);
    return result.filePath;
  });
  ipcMain.on('smoke:result', (_e, result: SmokeResult) => finishSmoke(result));
}

// Refuse all permission requests (camera, microphone, notifications, ...): the app is fully offline and needs none.
app.whenReady().then(() => {
  ensureDirs();
  cleanTemp();
  log('info', `${appConfig.fullName} ${appConfig.version} starting (Windows build ${windowsBuild}, mica ${micaSupported})`);
  registerProtocol();
  installSecurity();
  registerIpc();
  if (!smokeTest) createSplash();
  createMainWindow();
  if (smokeTest) {
    setTimeout(() => finishSmoke({ ok: false, webgl: false, rendered: false, modelsLoaded: [], fallbackSkeleton: false, triangles: 0, message: 'Timeout: renderer did not report within 60 s' }), 60000);
  }
}).catch((e) => { log('error', 'Startup failed: ' + String(e)); app.exit(1); });

app.on('child-process-gone', (_e, d) => log('error', `diag: ${d.type} process gone: ${d.reason}`));
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { log('info', `blocked network requests this session: ${blockedRequests}`); cleanTemp(); });
process.on('uncaughtException', (e) => log('error', 'uncaughtException: ' + (e.stack ?? String(e))));
