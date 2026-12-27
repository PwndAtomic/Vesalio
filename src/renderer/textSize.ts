// Adjustable text size for the side panels (left panel and info panel). The 3D view is not scaled.
// The step is kept on this device only (localStorage) and applied as the CSS variable --ui-zoom (see ui-extras.css).
export const TEXT_STEPS = [0.85, 1, 1.15, 1.3, 1.5] as const;
export const DEFAULT_STEP = 1;
const KEY = 'vesalio.textStep';

export const clampStep = (n: number): number => (Number.isInteger(n) ? Math.min(TEXT_STEPS.length - 1, Math.max(0, n)) : DEFAULT_STEP);
export const stepUp = (n: number): number => clampStep(n + 1);
export const stepDown = (n: number): number => clampStep(n - 1);
export const zoomFor = (n: number): number => TEXT_STEPS[clampStep(n)];

export function readTextStep(storage?: Pick<Storage, 'getItem'>): number {
  try {
    const raw = (storage ?? localStorage).getItem(KEY);
    return raw === null ? DEFAULT_STEP : clampStep(Number(raw));
  } catch { return DEFAULT_STEP; }
}
export function writeTextStep(n: number, storage?: Pick<Storage, 'setItem'>): void {
  try { (storage ?? localStorage).setItem(KEY, String(clampStep(n))); } catch { /* storage not available: the size is kept for this session only */ }
}
