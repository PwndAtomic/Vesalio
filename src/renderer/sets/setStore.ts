// The library of study sets on this device, and the ways in and out: a file, a link, the clipboard (points 17 to 20 of the plan).
// A set is kept in localStorage osteo.sets.v1 (at most 100). Links look like <page>#sz=... (compressed) or #sv=... (plain) and are made with the same codec as the view links (extras/shareCodec.ts).
import { decodeSession, encodeSession } from '../extras/shareCodec';
import { SET_LIMITS, sanitizeSet, type StudySet } from '../../shared/studySet';

const KEY = 'osteo.sets.v1';
const LINK = /[#&]s(v|z)=([A-Za-z0-9_-]+)/;
export const LONG_LINK = 6000;

export function listSets(): StudySet[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.map(sanitizeSet).filter((s): s is StudySet => s !== null).slice(0, SET_LIMITS.sets) : [];
  } catch { return []; }
}

function save(list: StudySet[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, SET_LIMITS.sets))); return true; } catch { return false; }
}

export type Upsert = 'added' | 'updated' | 'same' | 'older' | 'full' | 'failed';

/** Adds a set, or replaces the one with the same id when this one has a higher revision. */
export function upsertSet(s: StudySet): Upsert {
  const list = listSets();
  const at = list.findIndex((x) => x.id === s.id);
  if (at < 0) {
    if (list.length >= SET_LIMITS.sets) return 'full';
    return save([...list, s]) ? 'added' : 'failed';
  }
  const old = list[at];
  if (old.rev === s.rev) return 'same';
  if (old.rev > s.rev) return 'older';
  list[at] = s;
  return save(list) ? 'updated' : 'failed';
}

export function removeSet(id: string): void { save(listSets().filter((s) => s.id !== id)); }

const base = (): string => (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : 'https://pwndatomic.github.io/Vesalio-Old/');

/** A link that carries the whole set (no server is involved). */
export async function makeSetLink(s: StudySet): Promise<{ link: string; long: boolean }> {
  const link = base() + '#s' + (await encodeSession(s));
  return { link, long: link.length > LONG_LINK };
}

/** Reads a set from a pasted link or address; null when it is not one or is damaged. */
export async function readSetLink(text: string): Promise<StudySet | null> {
  const m = LINK.exec(text.trim());
  if (!m) return null;
  return sanitizeSet(await decodeSession(m[1]!, m[2]!));
}

export async function readSetFile(file: File): Promise<StudySet | null> {
  if (file.size > SET_LIMITS.fileBytes) return null;
  try { return sanitizeSet(JSON.parse(await file.text())); } catch { return null; }
}

export function downloadSet(s: StudySet): void {
  const name = (s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'studieset') + '.vesalio-set.json';
  const blob = new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
