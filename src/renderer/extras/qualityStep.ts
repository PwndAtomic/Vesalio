// One step down on the quality ladder of the viewer (high, balanced, low, eco), with a message that says why. Used by the load governor when the memory runs short.
// extras/autoQuality.ts steps down for a low frame rate; both only ever go down and never without saying so.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { nextLower } from './perfCore';
import { T, toast } from './ui18';

export const LADDER = ['high', 'balanced', 'low', 'eco'];

/** Returns the new level, or '' when there is no lower level or the viewer cannot change it. */
export function stepDownQuality(e: any, whyNl: string, whyEn: string): string {
  if (typeof e.setQuality !== 'function') return '';
  const next = nextLower(LADDER, String(e.quality));
  if (!next) return '';
  e.setQuality(next);
  try { (window as any).osteo?.log?.('info', `quality lowered to ${next}: ${whyEn}`); } catch { /* the log is only a help */ }
  toast(T(`Weergave verlaagd naar ${next}: ${whyNl}. Wijzigen kan bij Instellingen, Prestaties.`, `Picture lowered to ${next}: ${whyEn}. You can change this in Settings, Performance.`));
  return next;
}
