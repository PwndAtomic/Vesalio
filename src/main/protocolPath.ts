// URL rules of the private osteo:// protocol. Pure (no Electron), so they can be unit tested.
// Everything, UI and models, lives on ONE origin (osteo://app): a model on another host (osteo://model) would be
// cross-origin and blocked by the Content Security Policy ("TypeError: Failed to fetch").
export const APP_ORIGIN = 'osteo://app';
export const MODEL_FOLDERS = new Set(['z-anatomy', 'skeleton', 'joints', 'ligaments', 'muscles', 'nerves', 'vessels', 'organs', 'insertions', 'bodyregions', 'reference']);
const MODEL_FILE = /^[A-Za-z0-9._-]+\.(glb|json)$/;

export const modelUrlFor = (folder: string, file: string): string => `${APP_ORIGIN}/models/${folder}/${file}`;

export type OsteoTarget = { kind: 'ui'; rel: string } | { kind: 'model'; folder: string; file: string } | null;

export function parseOsteoUrl(raw: string): OsteoTarget {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'osteo:' || u.host !== 'app') return null;
  let p: string;
  try { p = decodeURIComponent(u.pathname); } catch { return null; }
  if (p.startsWith('/models/')) {
    const parts = p.split('/').filter(Boolean);
    return parts.length === 3 && MODEL_FOLDERS.has(parts[1]) && MODEL_FILE.test(parts[2]) ? { kind: 'model', folder: parts[1], file: parts[2] } : null;
  }
  return { kind: 'ui', rel: p === '/' ? '/index.html' : p };
}
