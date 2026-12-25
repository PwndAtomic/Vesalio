// Windows app: a small, hardened Electron shell around exactly the same build as the website (www-web/).
// The web build brings everything: the PC layout, all patches, Anatomy Standard, statistics, the update check. This file provides the window,
// serves the files through its own address (vesalio://app/), allows the network hosts the app needs (and nothing else), and makes it fast:
// the graphics card (high-performance GPU on laptops with two), GPU drawing, a big disk cache, a compiled-code cache and a larger memory limit for the page.
'use strict';
const { app, BrowserWindow, Menu, protocol, net, session, shell } = require('electron');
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
// links the app may open in the browser
const LINKS = ['https://github.com/PwndAtomic/', 'https://pwndatomic.github.io/', 'https://creativecommons.org/', 'https://opensource.org/', 'https://www.anatomystandard.com/', 'https://anatomystandard.com/', 'https://www.z-anatomy.com/', 'https://lifesciencedb.jp/'];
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
  const url = new URL(request.url);
  let rel = decodeURIComponent(url.pathname);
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
function clearCacheOnNewVersion(ses) {
  const marker = path.join(app.getPath('userData'), 'cache-version.txt');
  let last = '';
  try { last = fs.readFileSync(marker, 'utf8').trim(); } catch { /* first start */ }
  if (last !== cfg.version + ':' + (app.isPackaged ? 'p' : 'd')) {
    void ses.clearCache().catch(() => undefined);
    void ses.clearCodeCaches({}).catch(() => undefined);
    try { fs.mkdirSync(path.dirname(marker), { recursive: true }); fs.writeFileSync(marker, cfg.version + ':' + (app.isPackaged ? 'p' : 'd')); } catch { /* cannot write: the cache is simply kept */ }
  }
}

function hardenSession(ses) {
  // only the app itself and the listed hosts
  ses.webRequest.onBeforeRequest((details, callback) => {
    let u;
    try { u = new URL(details.url); } catch { callback({ cancel: true }); return; }
    const local = u.protocol === SCHEME + ':' || u.protocol === 'devtools:' || u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'chrome-extension:';
    callback({ cancel: !(local || (u.protocol === 'https:' && NET_HOSTS.has(u.hostname))) });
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

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#1a1d22', title: cfg.fullName, show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, devTools: !app.isPackaged, spellcheck: false, v8CacheOptions: 'bypassHeatCheck', backgroundThrottling: true },
  });
  win.once('ready-to-show', () => win && win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (LINKS.some((p) => url.startsWith(p))) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => { if (!url.startsWith(SCHEME + '://')) event.preventDefault(); });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11' && win) { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
  });
  win.on('closed', () => { win = null; });
  void win.loadURL(SCHEME + '://app/index.html');
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  protocol.handle(SCHEME, serve);
  clearCacheOnNewVersion(session.defaultSession);
  hardenSession(session.defaultSession);
  Menu.setApplicationMenu(null);
  createWindow();
});
