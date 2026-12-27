// Windows app: a small, hardened Electron shell around exactly the same build as the website (www-web/).
// The web build brings everything: the PC layout, all patches, Anatomy Standard, statistics, the update check. This file provides the window,
// serves the files through its own address (vesalio://app/), allows the network hosts the app needs (and nothing else), and makes it fast:
// the graphics card (high-performance GPU on laptops with two), GPU drawing, a big disk cache, a compiled-code cache and a larger memory limit for the page.
// Updating: only when the user clicks "Update now" in the app's own message (see src/renderer/updates.ts). Then electron-updater fetches the new installer from the
// releases of PwndAtomic/Vesalio, checks its checksum, and installs it after a second click ("Restart and install"). Nothing is downloaded or installed by itself.
// The portable build cannot update itself: it opens the download page instead.
'use strict';
const { app, BrowserWindow, Menu, ipcMain, protocol, net, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const cfg = require('../app.config.json');

// ---- speed: set before the app is ready
app.commandLine.appendSwitch('ignore-gpu-blocklist');          // use the graphics card even when the driver is on Chromium's cautious list
app.commandLine.appendSwitch('enable-gpu-rasterization');      // draw the page on the GPU
app.commandLine.appendSwitch('enable-zero-copy');              // fewer copies between CPU and GPU memory
app.commandLine.appendSwitch('force_high_performance_gpu');    // laptops with two graphics chips: use the strong one
app.commandLine.appendSwitch('use-angle', 'd3d11');            // Direct3D 11: the fastest path for WebGL on Windows
app.commandLine.appendSwitch('disk-cache-size', String(1024 * 1024 * 1024)); // up to 1 GB of cached files
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');       // the page may use up to 4 GB for large models

const SCHEME = 'vesalio';
const WEB_ROOT = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'www-web');
const STATS_HOST = 'osteoatlas-stats.pwndatomic.workers.dev';
const SITE_ORIGIN = 'https://pwndatomic.github.io';
// the only hosts the app may talk to: Anatomy Standard data and pictures, the statistics service, and the site's version file
const NET_HOSTS = new Set(['cdn.jsdelivr.net', 'raw.githubusercontent.com', STATS_HOST, 'pwndatomic.github.io']);
// the update download: only the app's own update code (the main process, no web page) may reach these hosts
const UPDATE_HOSTS = new Set(['github.com', 'api.github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com', 'github-releases.githubusercontent.com']);
// links the app may open in the browser: [host, path that the address must start with]. The check is on the parsed address (protocol, host and path), never on the text.
const LINKS = [
  ['github.com', '/PwndAtomic/'], ['pwndatomic.github.io', '/'], ['creativecommons.org', '/'], ['opensource.org', '/'],
  ['www.anatomystandard.com', '/'], ['anatomystandard.com', '/'], ['www.z-anatomy.com', '/'], ['lifesciencedb.jp', '/'],
  ['en.wikipedia.org', '/wiki/'], // the Poonch link in About
  ['www.wikipedia.org', '/'], ['openfontlicense.org', '/'], ['threejs.org', '/'], ['react.dev', '/'], ['capacitorjs.com', '/'], ['www.electronjs.org', '/'], ['rsms.me', '/inter/'], ['slicer.org', '/LICENSE'],
  ['github.com', '/anaba5is/anatomy-studio'], ['github.com', '/musi27/live-anatomy-atlas'], ['github.com', '/Slicer/SlicerTestingData/'], ['github.com', '/mrdoob/three.js/'], ['github.com', '/facebook/react/'], ['github.com', '/electron/electron/'], ['huggingface.co', '/datasets/YongchengYAO/TotalSegmentator-CT-Lite'],
  ['www.wikidata.org', '/wiki/'], // the Wikidata item links in the info panel (the page itself is never loaded by the app, only opened in the browser)
];
function allowedLink(raw) {
  try {
    const u = new URL(String(raw));
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
    return LINKS.some(([host, prefix]) => u.hostname === host && u.pathname.startsWith(prefix));
  } catch { return false; }
}
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.setName(cfg.fullName);
app.setPath('userData', path.join(app.getPath('appData'), cfg.dataFolderName));

let win = null;

async function serve(request) {
  let url, rel;
  try { url = new URL(request.url); rel = decodeURIComponent(url.pathname); } catch { return new Response('Bad request', { status: 400 }); }
  if (url.protocol !== SCHEME + ':' || url.hostname !== 'app' || url.port || url.username || url.password || rel.includes('\\') || rel.includes('\0')) return new Response('Forbidden', { status: 403 });
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(WEB_ROOT, rel));
  if (file !== WEB_ROOT && !file.startsWith(WEB_ROOT + path.sep)) return new Response('Forbidden', { status: 403 });
  const res = await net.fetch(pathToFileURL(file).toString());
  if (!res.ok) return res;
  // right file type (the wasm decoders need it) and a cache that keeps the files between starts; the start page and the version file are always read fresh
  const headers = new Headers(res.headers);
  const type = MIME[path.extname(file).toLowerCase()];
  if (type) headers.set('Content-Type', type);
  headers.set('Cache-Control', rel === '/index.html' || rel === '/version.json' ? 'no-cache' : 'public, max-age=31536000, immutable');
  return new Response(res.body, { status: res.status, headers });
}

/** A new version of the app starts with an empty cache, so old files are never mixed with new ones. */
async function clearCacheOnNewVersion(ses) {
  const marker = path.join(app.getPath('userData'), 'cache-version.txt');
  let last = '';
  try { last = fs.readFileSync(marker, 'utf8').trim(); } catch { /* first start */ }
  if (last !== cfg.version + ':' + (app.isPackaged ? 'p' : 'd')) {
    try { await ses.clearCache(); await ses.clearCodeCaches({}); } catch { return; }
    try { fs.mkdirSync(path.dirname(marker), { recursive: true }); fs.writeFileSync(marker, cfg.version + ':' + (app.isPackaged ? 'p' : 'd')); } catch { /* cannot write: the cache is simply kept */ }
  }
}

function hardenSession(ses) {
  // only the app itself and the listed hosts
  ses.webRequest.onBeforeRequest((details, callback) => {
    let u;
    try { u = new URL(details.url); } catch { callback({ cancel: true }); return; }
    const local = u.protocol === SCHEME + ':' || u.protocol === 'devtools:' || u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'chrome-extension:';
    const fromMain = !details.webContentsId && !details.webContents; // a request of the update code itself, not of a web page
    const host = u.protocol === 'https:' && (NET_HOSTS.has(u.hostname) || (fromMain && UPDATE_HOSTS.has(u.hostname)));
    callback({ cancel: !(local || host) });
  });
  // the statistics service allows the website's address; the app presents itself with it and accepts the answer
  ses.webRequest.onBeforeSendHeaders({ urls: ['https://' + STATS_HOST + '/*'] }, (details, callback) => {
    callback({ requestHeaders: { ...details.requestHeaders, Origin: SITE_ORIGIN } });
  });
  ses.webRequest.onHeadersReceived({ urls: ['https://' + STATS_HOST + '/*'] }, (details, callback) => {
    const headers = { ...details.responseHeaders };
    for (const k of Object.keys(headers)) if (k.toLowerCase() === 'access-control-allow-origin') delete headers[k];
    headers['Access-Control-Allow-Origin'] = ['*'];
    callback({ responseHeaders: headers });
  });
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'clipboard-sanitized-write' || permission === 'fullscreen'));
  ses.setPermissionCheckHandler((_wc, permission) => permission === 'clipboard-sanitized-write' || permission === 'fullscreen');
}

// ---------------------------------------------------------------- updating, only after the user agrees
let updater; // undefined = not loaded yet, null = not available
function getUpdater() {
  if (updater !== undefined) return updater;
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.autoDownload = false;          // nothing is downloaded until the user clicks
    autoUpdater.autoInstallOnAppQuit = false;  // nothing is installed when the app closes
    autoUpdater.allowDowngrade = false;
    autoUpdater.logger = null;
    updater = autoUpdater;
  } catch { updater = null; }
  return updater;
}
const isPortable = () => !!process.env.PORTABLE_EXECUTABLE_DIR;
const canUpdate = () => app.isPackaged && !isPortable() && !!getUpdater();
const newer = (a, b) => {
  const pa = String(a).split('.').map((x) => parseInt(x, 10) || 0), pb = String(b).split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y; }
  return false;
};
const send = (state) => { if (win && !win.isDestroyed()) win.webContents.send('vesalio:update', state); };
const trusted = (event) => { try { return !!event.senderFrame && event.senderFrame.url.startsWith(SCHEME + '://app/'); } catch { return false; } };

function initUpdates() {
  ipcMain.handle('vesalio:update:info', (event) => (trusted(event) ? { available: canUpdate(), portable: isPortable() } : { available: false, portable: false }));
  ipcMain.handle('vesalio:update:start', async (event) => {
    if (!trusted(event) || !canUpdate()) return { ok: false, error: 'unsupported' };
    const u = getUpdater();
    try {
      u.removeAllListeners('download-progress'); u.removeAllListeners('update-downloaded'); u.removeAllListeners('error');
      u.on('download-progress', (p) => send({ state: 'downloading', percent: Math.round(p.percent || 0) }));
      u.on('update-downloaded', (info) => send({ state: 'ready', version: info && info.version }));
      u.on('error', (e) => send({ state: 'error', error: String((e && e.message) || e).slice(0, 200) }));
      send({ state: 'checking' });
      const result = await u.checkForUpdates();
      const found = result && result.updateInfo && result.updateInfo.version;
      if (!found || !newer(found, app.getVersion())) { send({ state: 'none' }); return { ok: true }; }
      await u.downloadUpdate();
      return { ok: true };
    } catch (e) {
      send({ state: 'error', error: String((e && e.message) || e).slice(0, 200) });
      return { ok: false, error: 'failed' };
    }
  });
  ipcMain.handle('vesalio:update:install', (event) => {
    if (!trusted(event) || !canUpdate()) return false;
    // quiet install for this user (no administrator rights needed), then the app starts again
    setImmediate(() => getUpdater().quitAndInstall(true, true));
    return true;
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#1a1d22', title: cfg.fullName, show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, devTools: !app.isPackaged, spellcheck: false, v8CacheOptions: 'bypassHeatCheck', backgroundThrottling: true },
  });
  win.once('ready-to-show', () => win && win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (allowedLink(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => { try { const u = new URL(url); if (u.protocol !== SCHEME + ':' || u.hostname !== 'app' || u.port || u.username || u.password) event.preventDefault(); } catch { event.preventDefault(); } });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11' && win) { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
  });
  win.on('closed', () => { win = null; });
  void win.loadURL(SCHEME + '://app/index.html');
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(async () => {
  protocol.handle(SCHEME, serve);
  await clearCacheOnNewVersion(session.defaultSession);
  hardenSession(session.defaultSession);
  initUpdates();
  Menu.setApplicationMenu(null);
  createWindow();
});
