// A calmer start on a slow or metered connection. The 3D viewer loads every layer in the background after the first picture, so that switching layers on later is instant.
// That is hundreds of megabytes: fine on wifi, too much on mobile data, with Data Saver on, on a slow connection or on a device with very little memory.
// There the background loading is switched off for this session (a layer is still loaded the moment you switch it on, and the setting in Settings is not changed).
// It wraps the bootstrap call of the page, before the app reads its settings.
/* eslint-disable @typescript-eslint/no-explicit-any */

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

export function startNetAware(): void {
  const o = (window as any).osteo;
  if (!o || typeof o.bootstrap !== 'function' || o.__netAware) return;
  o.__netAware = true;
  const original = o.bootstrap.bind(o);
  o.bootstrap = async (...args: unknown[]) => {
    const boot = await original(...args);
    try {
      if (boot && boot.settings && constrained()) boot.settings = { ...boot.settings, preloadAll: false };
    } catch { /* leave the settings as they are */ }
    return boot;
  };
}
