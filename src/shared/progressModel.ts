// Pure model of the user's progress (favorites, learned, search history, recent). No Electron or DOM here,
// so it can be unit tested and shared by the main process and the renderer.

export const ID_RE = /^[A-Za-z0-9._@-]{1,200}$/;
export const LIMITS = { favorites: 2000, learned: 5000, history: 30, recent: 20 };

export interface Progress {
  version: 1;
  favorites: string[];
  learned: Record<string, number>; // structure id -> time it was marked learned (ms since epoch)
  searchHistory: string[];
  recent: string[];
}

export type ProgressOp =
  | { type: 'toggleFavorite'; id: string }
  | { type: 'setLearned'; id: string; learned: boolean }
  | { type: 'addSearch'; query: string }
  | { type: 'addRecent'; id: string }
  | { type: 'clearHistory' }
  | { type: 'replace'; progress: Progress }
  | { type: 'merge'; progress: Progress };

export const defaultProgress = (): Progress => ({ version: 1, favorites: [], learned: {}, searchHistory: [], recent: [] });

const uniqueIds = (v: unknown, max: number): string[] => {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of v) {
    if (typeof x === 'string' && ID_RE.test(x) && !seen.has(x)) { seen.add(x); out.push(x); if (out.length >= max) break; }
  }
  return out;
};

/** Returns a clean Progress, or null when the input is not a progress object of version 1 (treated as corrupt). */
export function sanitizeProgress(raw: unknown): Progress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return null;
  const out = defaultProgress();
  out.favorites = uniqueIds(r.favorites, LIMITS.favorites);
  out.recent = uniqueIds(r.recent, LIMITS.recent);
  if (r.learned && typeof r.learned === 'object' && !Array.isArray(r.learned)) {
    for (const [k, v] of Object.entries(r.learned as Record<string, unknown>)) {
      if (Object.keys(out.learned).length >= LIMITS.learned) break;
      if (ID_RE.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) out.learned[k] = v;
    }
  }
  if (Array.isArray(r.searchHistory)) {
    const seen = new Set<string>();
    for (const q of r.searchHistory) {
      if (typeof q !== 'string') continue;
      const s = q.trim().slice(0, 120);
      if (s && !seen.has(s.toLowerCase()) && out.searchHistory.length < LIMITS.history) { seen.add(s.toLowerCase()); out.searchHistory.push(s); }
    }
  }
  return out;
}

/** Validates an operation received over IPC. */
export function sanitizeOp(raw: unknown): ProgressOp | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  switch (o.type) {
    case 'toggleFavorite': case 'addRecent':
      return typeof o.id === 'string' && ID_RE.test(o.id) ? { type: o.type, id: o.id } : null;
    case 'setLearned':
      return typeof o.id === 'string' && ID_RE.test(o.id) && typeof o.learned === 'boolean' ? { type: 'setLearned', id: o.id, learned: o.learned } : null;
    case 'addSearch':
      return typeof o.query === 'string' && o.query.trim().length > 0 ? { type: 'addSearch', query: o.query.trim().slice(0, 120) } : null;
    case 'clearHistory': return { type: 'clearHistory' };
    case 'replace': case 'merge': {
      const p = sanitizeProgress(o.progress);
      return p ? { type: o.type, progress: p } : null;
    }
    default: return null;
  }
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const out = defaultProgress();
  out.favorites = uniqueIds([...a.favorites, ...b.favorites], LIMITS.favorites);
  out.recent = uniqueIds([...b.recent, ...a.recent], LIMITS.recent);
  out.learned = { ...a.learned };
  for (const [k, v] of Object.entries(b.learned)) out.learned[k] = Math.max(out.learned[k] ?? 0, v);
  const hist: string[] = [];
  for (const q of [...a.searchHistory, ...b.searchHistory]) if (!hist.some((h) => h.toLowerCase() === q.toLowerCase())) hist.push(q);
  out.searchHistory = hist.slice(0, LIMITS.history);
  return out;
}

export function applyOp(p: Progress, op: ProgressOp, now = Date.now()): Progress {
  switch (op.type) {
    case 'toggleFavorite':
      return { ...p, favorites: p.favorites.includes(op.id) ? p.favorites.filter((x) => x !== op.id) : [...p.favorites, op.id].slice(-LIMITS.favorites) };
    case 'setLearned': {
      const learned = { ...p.learned };
      if (op.learned) learned[op.id] = now; else delete learned[op.id];
      return { ...p, learned };
    }
    case 'addSearch': {
      const q = op.query.trim();
      return { ...p, searchHistory: [q, ...p.searchHistory.filter((h) => h.toLowerCase() !== q.toLowerCase())].slice(0, LIMITS.history) };
    }
    case 'addRecent':
      return { ...p, recent: [op.id, ...p.recent.filter((x) => x !== op.id)].slice(0, LIMITS.recent) };
    case 'clearHistory':
      return { ...p, searchHistory: [], recent: [] };
    case 'replace': return op.progress;
    case 'merge': return mergeProgress(p, op.progress);
  }
}

export interface ProgressExport { app: string; format: 'vesalio-progress'; version: 1; exportedAt: string; progress: Progress }

export function makeExport(app: string, p: Progress, now = new Date()): ProgressExport {
  return { app, format: 'vesalio-progress', version: 1, exportedAt: now.toISOString(), progress: p };
}

/** Accepts an exported file (or a bare progress object) and returns clean progress, or null. */
export function parseImport(raw: unknown): Progress | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  return sanitizeProgress(r.format === 'vesalio-progress' ? r.progress : raw);
}
