// Settings and window-state persistence. Settings use a backed-up store (recovery from corruption).
import fs from 'node:fs';
import path from 'node:path';
import { screen } from 'electron';
import { dirs } from './paths';
import { log } from './logger';
import { SafeJsonStore, type Recovery } from './safeStore';
import type { Settings } from '../shared/types';

const DEFAULTS: Settings = {
  language: 'nl', theme: 'system', nameDisplay: 'both', backdrop: 'mica', accent: 'coral', reduceMotion: 'system', onboardingDone: false, pronunciation: true,
  quality: 'high', sounds: false, showFps: false, parallax: true, cursorGlow: true, preloadAll: true, qualityDefaultV2: true,
};
const stateFile = () => path.join(dirs.settings, 'window-state.json');

// Only these values are accepted, everything else is ignored (renderer input is never trusted).
const ALLOWED = {
  language: ['nl', 'en'], theme: ['system', 'dark', 'light'], nameDisplay: ['latin', 'dutch', 'both', 'english'], backdrop: ['mica', 'acrylic', 'none'],
  accent: ['teal', 'blue', 'violet', 'rose', 'amber', 'green'], reduceMotion: ['system', 'on', 'off'], quality: ['eco', 'low', 'medium', 'high'],
} as const;
const BOOLEANS = ['onboardingDone', 'pronunciation', 'sounds', 'showFps', 'parallax', 'cursorGlow', 'preloadAll'] as const;

function sanitize(input: unknown): Settings {
  const out: Settings = { ...DEFAULTS };
  if (!input || typeof input !== 'object') return out;
  const src = input as Record<string, unknown>;
  for (const k of Object.keys(ALLOWED) as (keyof typeof ALLOWED)[]) {
    const v = src[k];
    if (typeof v === 'string' && (ALLOWED[k] as readonly string[]).includes(v)) (out as unknown as Record<string, unknown>)[k] = v;
  }
  for (const k of BOOLEANS) if (typeof src[k] === 'boolean') out[k] = src[k] as boolean;
  if (src.qualityDefaultV2 !== true) out.quality = 'high'; // one time: High is the default now
  out.qualityDefaultV2 = true;
  return out;
}

let store: SafeJsonStore<Settings> | null = null;
export let settingsRecovered: Recovery = 'none';
const getStore = (): SafeJsonStore<Settings> =>
  (store ??= new SafeJsonStore<Settings>(path.join(dirs.settings, 'settings.json'), () => ({ ...DEFAULTS }), (raw) => (raw && typeof raw === 'object' && !Array.isArray(raw) ? sanitize(raw) : null)));

export function loadSettings(): Settings {
  const r = getStore().read();
  if (r.recovered !== 'none') { settingsRecovered = r.recovered; log('warn', 'settings.json was corrupt, recovery: ' + r.recovered); }
  return r.value;
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = sanitize({ ...loadSettings(), ...patch });
  try { getStore().write(next); } catch (e) { log('error', 'Cannot write settings: ' + String(e)); }
  return next;
}

export function destroySettings(): void {
  getStore().destroy();
  fs.rmSync(stateFile(), { force: true });
}

export interface WindowState { x?: number; y?: number; width: number; height: number; maximized: boolean }

function readJson<T>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) as T; } catch { return fallback; }
}

/** Returns the saved window state; position is dropped if it is no longer on a connected monitor (multi-monitor safe). */
export function loadWindowState(): WindowState {
  const fallback: WindowState = { width: 1360, height: 860, maximized: false };
  const s = readJson<WindowState | null>(stateFile(), null);
  if (!s || !(s.width >= 800) || !(s.height >= 500)) return fallback;
  if (typeof s.x !== 'number' || typeof s.y !== 'number') return { ...fallback, width: s.width, height: s.height, maximized: !!s.maximized };
  const { x, y } = s;
  const visible = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return x < a.x + a.width - 100 && x + s.width > a.x + 100 && y < a.y + a.height - 50 && y + s.height > a.y;
  });
  return visible ? s : { width: s.width, height: s.height, maximized: !!s.maximized };
}

export function saveWindowState(state: WindowState): void {
  try { fs.mkdirSync(path.dirname(stateFile()), { recursive: true }); fs.writeFileSync(stateFile(), JSON.stringify(state, null, 2), 'utf8'); }
  catch (e) { log('error', 'Cannot write window state: ' + String(e)); }
}
