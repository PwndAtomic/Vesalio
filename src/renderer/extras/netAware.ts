// A calmer start. The 3D viewer can load every layer in the background after the first picture, so that switching layers on later is instant. That is a hundred megabytes or more.
// - On the WEBSITE this is off by default (once, the first time this version opens): a layer loads the moment you switch it on. You can switch it on again in Settings and that choice is kept.
// - On a slow or metered connection (mobile data, Data Saver, 3G or slower, a device with 2 GB of memory or less) it is also off for this session, in the apps too; the setting in Settings is not changed for that.
// It wraps the bootstrap call of the page, before the app reads its settings.
/* eslint-disable @typescript-eslint/no-explicit-any */

const K_SETTINGS = 'osteo.settings';
const K_DONE = 'osteo.preloadOff182'; // the one-time default has been applied on this device

function constrained(): boolean {
  try {
    const nav = navigator as any;
    const c = nav.connection;
    if (c?.saveData) return true;
    if (['slow-2g', '2g', '3g'].includes(String(c?.effectiveType))) return true;
    if (c?.type === 'cellular') return true;
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
  } catch { /* unknown: not constrained */ }
  return false;
}

/** The website in a browser: not the desktop app (Electron), not the iPhone app (capacitor:), not the Android app (localhost). */
function isWebsite(): boolean {
  try {
    return /^https?:$/.test(location.protocol) && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1' && !navigator.userAgent.includes('Electron');
  } catch { return false; }
}

/** Writes preloadAll = false into the saved settings, once. After that the choice in Settings is respected. */
function applyWebDefault(): void {
  try {
    if (!isWebsite() || localStorage.getItem(K_DONE) === '1') return;
    const saved = JSON.parse(localStorage.getItem(K_SETTINGS) || '{}') as Record<string, unknown>;
    saved.preloadAll = false;
    localStorage.setItem(K_SETTINGS, JSON.stringify(saved));
    localStorage.setItem(K_DONE, '1');
  } catch { /* storage not available: the default of the program is used */ }
}

export function startNetAware(): void {
  const o = (window as any).osteo;
  if (!o || typeof o.bootstrap !== 'function' || o.__netAware) return;
  o.__netAware = true;
  const original = o.bootstrap.bind(o);
  o.bootstrap = async (...args: unknown[]) => {
    applyWebDefault();
    const boot = await original(...args);
    try {
      if (boot && boot.settings) {
        if (isWebsite() && localStorage.getItem(K_DONE) === '1' && boot.settings.preloadAll === undefined) boot.settings = { ...boot.settings, preloadAll: false };
        if (constrained()) boot.settings = { ...boot.settings, preloadAll: false };
      }
    } catch { /* leave the settings as they are */ }
    return boot;
  };
}
