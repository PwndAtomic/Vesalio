// Light vibration for taps, selections and sheet snaps. Works where the browser has the Vibration API (most Android browsers); iPhone Safari has none, so nothing happens there.
const KEY = 'osteo.m2.haptics';
const PATTERN = { tap: 6, select: 12, snap: 8 } as const;

export const hapticsOn = (): boolean => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export function setHaptics(on: boolean): void { try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, '0'); } catch { /* storage not available */ } }

export function buzz(kind: keyof typeof PATTERN): void {
  try { if (hapticsOn() && typeof navigator.vibrate === 'function') navigator.vibrate(PATTERN[kind]); } catch { /* not supported */ }
}
