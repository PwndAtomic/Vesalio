// Rules for loading and measuring (points "only the necessary models", "watch the memory", "cancel what is no longer needed", "repair failed downloads" and "measure by itself"). Pure: no DOM, no imports.
// The numbers are starting values: they say what a device of that class can probably carry, not what it can measure. Tested in scripts/test-perf.mjs.
export interface Device { memGB: number; cores: number; coarse: boolean; saveData: boolean; cellular: boolean; slow: boolean }
export interface Budget { triangles: number; heapFrac: number }
export interface Sample { triangles: number; heapUsed: number; heapLimit: number }
export interface Verdict { ok: boolean; why: string }
export interface FrameStats { n: number; p50: number; p95: number }
export type Pressure = 'ok' | 'high' | 'critical';

/** How many triangles may be loaded at once on this kind of device, and how much of the JavaScript heap may be in use. */
export function budgetFor(d: Device): Budget {
  let t = d.coarse ? 2500000 : 9000000;
  if (d.memGB > 0 && d.memGB <= 2) t = Math.min(t, 1200000);
  else if (d.memGB > 0 && d.memGB <= 4) t = Math.min(t, 4000000);
  if (d.cores > 0 && d.cores <= 2) t = Math.round(t * 0.7);
  return { triangles: t, heapFrac: 0.7 };
}

export function pressureOf(s: Sample, b: Budget): Pressure {
  const heap = s.heapLimit > 0 ? s.heapUsed / s.heapLimit : 0;
  if (s.triangles > b.triangles * 1.25 || heap > 0.85) return 'critical';
  if (s.triangles > b.triangles || heap > b.heapFrac) return 'high';
  return 'ok';
}

/** May a layer be loaded in the background (nobody asked for it yet)? A layer that is asked for is always loaded. */
export function preloadVerdict(d: Device, p: Pressure, loadedTriangles: number, b: Budget): Verdict {
  if (d.saveData) return { ok: false, why: 'data saver is on' };
  if (d.cellular || d.slow) return { ok: false, why: 'slow or metered connection' };
  if (p !== 'ok') return { ok: false, why: 'memory pressure is ' + p };
  if (loadedTriangles >= b.triangles * 0.8) return { ok: false, why: 'close to the memory budget' };
  return { ok: true, why: '' };
}

/** The viewer loads layers in the background from a method called preloadAll: a call that has it in its stack is such a call. */
export function isBackgroundPreload(intent: 'foreground' | 'background', visible: boolean): boolean {
  return intent === 'background' && !visible;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort(function (a, b) { return a - b; });
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

export function frameStats(ms: number[]): FrameStats {
  return { n: ms.length, p50: percentile(ms, 50), p95: percentile(ms, 95) };
}

/** How long to wait before trying a failed download again (attempt 0 is the first retry). */
export function retryDelay(attempt: number): number {
  const d = [1500, 4000, 9000];
  return d[Math.min(Math.max(attempt, 0), 2)];
}

/** A missing file is not worth another try; everything else (network, a damaged copy) is. */
export function retriable(error: string): boolean {
  return !/\b404\b|not found|unavailable|not available|no model|file not found/i.test(error || '');
}

/** The next level below the current one on a ladder, or '' when there is none. */
export function nextLower(ladder: string[], current: string): string {
  const i = ladder.indexOf(current);
  return i >= 0 && i < ladder.length - 1 ? ladder[i + 1] : '';
}

export function trimHistory(list: object[], max: number): object[] {
  return list.length > max ? list.slice(list.length - max) : list;
}

/** The files of the anatomy model that is NOT in use (Z-Anatomy or BodyParts3D): the first to go when the storage is nearly full. */
export function inactiveSetPath(path: string, active: string): boolean {
  const other = active === 'bodyparts3d' ? '/models/z-anatomy/' : '/models/bodyparts3d-set/';
  return (path || '').indexOf(other) >= 0;
}

/** A binary glTF file starts with the four letters glTF. */
export function validModelHead(bytes: number[]): boolean {
  return bytes.length >= 4 && bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46;
}

/** The address of a file without its query and fragment (to compare requests). */
export function addressOf(u: string, base: string): string {
  try { const x = new URL(u, base); return x.origin + x.pathname; } catch { return u; }
}
