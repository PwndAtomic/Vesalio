// Reads the legal files that ship with the app (credits, third-party licenses, license texts) for the About page.
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { log } from './logger';
import type { CreditsFile, LegalBundle } from '../shared/types';

/** Packaged: <resources>/legal. Development: build/legal (created by `npm run generate-legal`). */
export function legalRoot(): string {
  return app.isPackaged ? path.join(process.resourcesPath, 'legal') : path.join(app.getAppPath(), 'build', 'legal');
}

function readText(file: string, max: number): string {
  try {
    const st = fs.statSync(file);
    if (st.size > max) return fs.readFileSync(file, 'utf8').slice(0, max) + '\n\n[truncated]';
    return fs.readFileSync(file, 'utf8');
  } catch { return ''; }
}

export function getLegal(): LegalBundle {
  const root = legalRoot();
  let credits: CreditsFile | null = null;
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(root, 'CREDITS.json'), 'utf8')) as CreditsFile;
    if (parsed && parsed.schema === 1 && Array.isArray(parsed.entries)) credits = parsed;
  } catch (e) { log('warn', 'CREDITS.json not readable: ' + String(e)); }
  const licenses: LegalBundle['licenses'] = [];
  try {
    const dir = path.join(root, 'LICENSES');
    for (const name of fs.readdirSync(dir).filter((n) => /^[A-Za-z0-9._-]+\.txt$/.test(n)).sort().slice(0, 80)) licenses.push({ name, text: readText(path.join(dir, name), 300_000) });
  } catch { /* folder missing */ }
  return { credits, thirdParty: readText(path.join(root, 'THIRD_PARTY_LICENSES.txt'), 3_000_000), licenses };
}
