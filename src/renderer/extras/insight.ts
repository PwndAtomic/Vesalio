// More numbers and error details for the anonymous statistics (only started when the statistics are on, see profile.ts).
// - Errors: WHERE (file and line of a script error, the address of a file that did not load, the directive and address that the content policy blocked) and WHAT (a short cleaned message),
//   plus the screen that was open and the last button that was used. At most 8 per session, every text is cut and cleaned to letters, digits and a few signs. Never what a person typed.
// - Buttons: the first click per session on a button of the toolbar, the rail, the layer button or the header is counted as ui_<name> (at most 40 names).
import * as profile from '../profile';

const STATS_HOST = 'osteoatlas-stats.pwndatomic.workers.dev';
const slug = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 28);
const clean = (s: string, max: number): string => s.replace(/[^\p{L}\p{N} .:_\-\/()|,']/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const trackError = (e: Record<string, string>): void => (profile as unknown as { trackError?: (e: Record<string, string>) => void }).trackError?.(e);

let started = false;
let lastAction = '';
let sent = 0;
let uiCount = 0;
const seen = new Set<string>();

const screenNow = (): string => { const h = document.querySelector('.modal h2, [role="dialog"] h2, .tl-sheet h2'); return slug(h?.textContent ?? ''); };

/** host and the last two parts of the path of an address, without any query. */
function where(u: string): string {
  try { const x = new URL(u, location.href); return clean(x.hostname + '/' + x.pathname.split('/').filter(Boolean).slice(-2).join('/'), 60); } catch { return clean(u, 60); }
}
/** the file name of a script address, without the hash of the build. */
function file(u: string): string {
  try { return (new URL(u, location.href).pathname.split('/').pop() || '').replace(/-[A-Za-z0-9_]{6,}(?=\.)/, ''); } catch { return ''; }
}
function report(k: string, w: string, m: string): void {
  const key = k + '|' + w + '|' + m;
  if (seen.has(key) || sent >= 8) return;
  seen.add(key); sent++;
  trackError({ k, w: clean(w, 60), m: clean(m, 80), s: screenNow(), a: lastAction });
}

function watchErrors(): void {
  window.addEventListener('error', (ev) => {
    const t = ev.target as unknown as HTMLElement | null;
    if (t && typeof t.tagName === 'string') {
      const u = (t as HTMLImageElement).src || (t as HTMLLinkElement).href || '';
      if (u && !u.includes(STATS_HOST)) report('res', where(u), t.tagName.toLowerCase() + ' not loaded');
      return;
    }
    report('js', file(ev.filename || '') + ':' + (ev.lineno || 0), String(ev.message || 'error'));
  }, true);
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev.reason as { message?: string; stack?: string } | string | undefined;
    const msg = typeof r === 'string' ? r : (r?.message ?? 'rejected');
    const m = typeof r === 'object' && r?.stack ? /(https?:[^\s)]+):(\d+)/.exec(r.stack) : null;
    report('promise', m ? file(m[1]!) + ':' + m[2] : '-', String(msg));
  });
  document.addEventListener('securitypolicyviolation', (ev) => { report('csp', ev.effectiveDirective || ev.violatedDirective, where(ev.blockedURI || 'inline')); });
  // a file that cannot be fetched: the address and what came back (the models get their own kind)
  const f = window.fetch.bind(window);
  window.fetch = (...args: Parameters<typeof fetch>) => {
    const first = args[0] as string | Request | URL;
    const url = String(typeof first === 'string' ? first : first instanceof URL ? first.href : (first as Request)?.url ?? '');
    const p = f(...args);
    if (url && !url.includes(STATS_HOST)) {
      const kind = /\.(glb|gltf)(\?|$)/i.test(url) ? 'model' : 'net';
      p.then((r) => { if (!r.ok) report(kind, where(url), 'http ' + r.status); })
        .catch((e: unknown) => { if ((e as { name?: string } | null)?.name !== 'AbortError') report(kind, where(url), 'network error'); });
    }
    return p;
  };
}

function watchClicks(): void {
  document.addEventListener('click', (ev) => {
    const b = (ev.target as Element | null)?.closest?.('.float-toolbar button, .web-rail button, .web-layers-fab, header button, nav button');
    if (!b) return;
    const name = slug(b.getAttribute('aria-label') || b.getAttribute('title') || '');
    if (name.length < 2) return;
    lastAction = name;
    const key = 'ui_' + name;
    if (!seen.has(key) && uiCount < 40) { seen.add(key); uiCount++; profile.track(key); }
  }, true);
}

export function startInsight(): void {
  if (started) return;
  started = true;
  watchErrors();
  watchClicks();
}
