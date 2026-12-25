// Progress, session, thumbnail cache, cache clearing, reset, export/import (all in %LOCALAPPDATA%\Vesalio).
import { app, BrowserWindow, dialog, session as electronSession } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import appConfig from '../../app.config.json';
import { dirs } from './paths';
import { log } from './logger';
import { SafeJsonStore, type Recovery } from './safeStore';
import { applyOp, defaultProgress, makeExport, parseImport, sanitizeOp, sanitizeProgress, type Progress } from '../shared/progressModel';
import { defaultSession, sanitizeSession, type Session } from '../shared/sessionModel';
import { defaultQuizData, sanitizeQuizData, type QuizData } from '../shared/quizModel';
import { destroySettings } from './settings';

let progressStore: SafeJsonStore<Progress> | null = null;
let sessionStore: SafeJsonStore<Session> | null = null;
let progress: Progress | null = null;
let hadSession = false;
export const recovered: { progress: Recovery; session: Recovery; quiz: Recovery } = { progress: 'none', session: 'none', quiz: 'none' };
let quizStore: SafeJsonStore<QuizData> | null = null;
const qStore = (): SafeJsonStore<QuizData> => (quizStore ??= new SafeJsonStore<QuizData>(path.join(dirs.progress, 'quiz.json'), defaultQuizData, sanitizeQuizData));

const pStore = (): SafeJsonStore<Progress> => (progressStore ??= new SafeJsonStore<Progress>(path.join(dirs.progress, 'progress.json'), defaultProgress, sanitizeProgress));
const sStore = (): SafeJsonStore<Session> => (sessionStore ??= new SafeJsonStore<Session>(path.join(dirs.progress, 'session.json'), defaultSession, sanitizeSession));

export function getProgress(): Progress {
  if (!progress) {
    const r = pStore().read();
    progress = r.value;
    recovered.progress = r.recovered;
    if (r.recovered !== 'none') log('warn', 'progress.json was corrupt, recovery: ' + r.recovered);
  }
  return progress;
}

function writeProgress(p: Progress): Progress {
  progress = p;
  try { pStore().write(p); } catch (e) { log('error', 'Cannot write progress: ' + String(e)); }
  return p;
}

export function progressOp(raw: unknown): Progress {
  const op = sanitizeOp(raw);
  return op ? writeProgress(applyOp(getProgress(), op)) : getProgress();
}

export function clearHistory(): Progress { return writeProgress(applyOp(getProgress(), { type: 'clearHistory' })); }

/** Returns the saved session, or null when none exists yet (first run). */
export function getSession(): Session | null {
  const r = sStore().read();
  recovered.session = r.recovered;
  hadSession = fs.existsSync(path.join(dirs.progress, 'session.json')) || r.recovered === 'backup';
  return hadSession ? r.value : null;
}

export function saveSession(raw: unknown): void {
  const s = sanitizeSession(raw);
  if (!s) return;
  try { sStore().write(s); } catch (e) { log('error', 'Cannot write session: ' + String(e)); }
}

// ---- quiz (sessions, statistics, resumable session, last settings)

export function getQuiz(): QuizData {
  const r = qStore().read();
  recovered.quiz = r.recovered;
  if (r.recovered !== 'none') log('warn', 'quiz.json was corrupt, recovery: ' + r.recovered);
  return r.value;
}

export function saveQuiz(raw: unknown): void {
  const d = sanitizeQuizData(raw);
  if (!d) return;
  try { qStore().write(d); } catch (e) { log('error', 'Cannot write quiz data: ' + String(e)); }
}

/** Prints the (escaped, script-free) report HTML to a PDF in a hidden window and saves it. */
export async function exportReportPdf(html: unknown, win: BrowserWindow | null): Promise<string | null> {
  if (typeof html !== 'string' || html.length === 0 || html.length > 600_000) return null;
  const stamp = new Date().toISOString().slice(0, 10);
  const options = { title: appConfig.fullName, defaultPath: path.join(app.getPath('documents'), `${appConfig.fileSafeName}-quiz-${stamp}.pdf`), filters: [{ name: 'PDF', extensions: ['pdf'] }] };
  const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
  if (r.canceled || !r.filePath) return null;
  const pdfWin = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false, contextIsolation: true, nodeIntegration: false } });
  pdfWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    await pdfWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    const pdf = await pdfWin.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
    await fs.promises.writeFile(r.filePath, pdf);
    return r.filePath;
  } finally { pdfWin.destroy(); }
}

// ---- thumbnails

const thumbDir = () => path.join(dirs.cache, 'thumbnails');
const KEY_RE = /^[A-Za-z0-9._@|:-]{1,240}$/;
const thumbFile = (key: string) => path.join(thumbDir(), key.replace(/[^A-Za-z0-9._@-]/g, '_') + '.png');
const PNG = 'data:image/png;base64,';
const MAX_THUMB_BYTES = 600_000;
const CACHE_CAP = 200 * 1024 * 1024;
let puts = 0;

export function getThumbs(keys: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(keys)) return out;
  for (const k of keys.slice(0, 400)) {
    if (typeof k !== 'string' || !KEY_RE.test(k)) continue;
    try { out[k] = PNG + fs.readFileSync(thumbFile(k)).toString('base64'); } catch { /* not cached yet */ }
  }
  return out;
}

export function putThumb(key: unknown, dataUrl: unknown): void {
  if (typeof key !== 'string' || !KEY_RE.test(key) || typeof dataUrl !== 'string' || !dataUrl.startsWith(PNG)) return;
  const buf = Buffer.from(dataUrl.slice(PNG.length), 'base64');
  if (buf.length === 0 || buf.length > MAX_THUMB_BYTES) return;
  fs.mkdirSync(thumbDir(), { recursive: true });
  fs.writeFileSync(thumbFile(key), buf);
  if (++puts % 50 === 0) pruneThumbs();
}

function dirSize(dir: string): number {
  let total = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      total += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
    }
  } catch { /* missing folder */ }
  return total;
}

/** Keeps the thumbnail cache below the cap by deleting the oldest files first. */
function pruneThumbs(): void {
  try {
    const files = fs.readdirSync(thumbDir()).map((n) => ({ p: path.join(thumbDir(), n), s: fs.statSync(path.join(thumbDir(), n)) }));
    let total = files.reduce((a, f) => a + f.s.size, 0);
    for (const f of files.sort((a, b) => a.s.mtimeMs - b.s.mtimeMs)) {
      if (total <= CACHE_CAP) break;
      fs.rmSync(f.p, { force: true });
      total -= f.s.size;
    }
  } catch { /* best effort */ }
}

export const cacheSize = (): number => dirSize(dirs.cache);

export async function clearCache(): Promise<void> {
  fs.rmSync(thumbDir(), { recursive: true, force: true });
  try { await electronSession.defaultSession.clearCache(); await electronSession.defaultSession.clearCodeCaches({}); } catch (e) { log('warn', 'clearCache: ' + String(e)); }
  log('info', 'Cache cleared');
}

/** Deletes progress, session, settings, window state and cache, then restarts. Models and landmark positions are kept. */
export async function resetApp(win: BrowserWindow | null): Promise<boolean> {
  const box = { type: 'warning' as const, buttons: ['Reset', 'Cancel'], defaultId: 1, cancelId: 1, title: appConfig.fullName, message: 'Reset Vesalio?', detail: 'Progress, favorites, settings and cache are deleted. Your models and landmark positions stay.' };
  const r = win ? await dialog.showMessageBox(win, box) : await dialog.showMessageBox(box);
  if (r.response !== 0) return false;
  pStore().destroy(); sStore().destroy(); qStore().destroy(); destroySettings();
  progress = null;
  fs.rmSync(path.join(dirs.cache, 'thumbnails'), { recursive: true, force: true });
  log('info', 'App reset by user');
  app.relaunch();
  app.exit(0);
  return true;
}

export async function exportProgress(win: BrowserWindow | null): Promise<string | null> {
  const stamp = new Date().toISOString().slice(0, 10);
  const options = { title: appConfig.fullName, defaultPath: path.join(app.getPath('documents'), `${appConfig.fileSafeName}-progress-${stamp}.json`), filters: [{ name: 'JSON', extensions: ['json'] }] };
  const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
  if (r.canceled || !r.filePath) return null;
  await fs.promises.writeFile(r.filePath, JSON.stringify(makeExport(appConfig.fullName, getProgress()), null, 2), 'utf8');
  return r.filePath;
}

export async function importProgress(win: BrowserWindow | null): Promise<{ ok: boolean; message: string; progress: Progress | null }> {
  const options = { title: appConfig.fullName, properties: ['openFile' as const], filters: [{ name: 'JSON', extensions: ['json'] }] };
  const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
  if (r.canceled || r.filePaths.length === 0) return { ok: false, message: 'cancelled', progress: null };
  try {
    const stat = await fs.promises.stat(r.filePaths[0]);
    if (stat.size > 5_000_000) return { ok: false, message: 'File too large', progress: null };
    const imported = parseImport(JSON.parse(await fs.promises.readFile(r.filePaths[0], 'utf8')));
    if (!imported) return { ok: false, message: 'Not a valid Vesalio progress file', progress: null };
    const box = { type: 'question' as const, buttons: ['Merge', 'Replace', 'Cancel'], defaultId: 0, cancelId: 2, title: appConfig.fullName, message: 'Import progress', detail: 'Merge keeps your current favorites and learned structures and adds the imported ones. Replace overwrites everything.' };
    const choice = win ? await dialog.showMessageBox(win, box) : await dialog.showMessageBox(box);
    if (choice.response === 2) return { ok: false, message: 'cancelled', progress: null };
    const next = applyOp(getProgress(), { type: choice.response === 0 ? 'merge' : 'replace', progress: imported });
    return { ok: true, message: choice.response === 0 ? 'merged' : 'replaced', progress: writeProgress(next) };
  } catch (e) {
    return { ok: false, message: 'Cannot read file: ' + String(e), progress: null };
  }
}
