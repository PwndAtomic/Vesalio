// Loads layers, regions and structures from JSON and checks which models exist.
import fs from 'node:fs';
import path from 'node:path';
import { dirs, resolveDataFile, resolveModelFile } from './paths';
import { log } from './logger';
import { modelUrlFor } from './protocolPath';
import type { AnatomyStandardData, Bootstrap, Landmark, LandmarkAnchor, LayerInfo, LayerStatus, Structure } from '../shared/types';

interface LayerDef {
  id: LayerInfo['id']; latin: string; dutch: string; english: string; order: number; dataFile: string;
  modelFile: string; modelFolder: string; availability: string; unavailableReason: string | null; extraModelFiles?: string[];
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

const dutchFile = () => path.join(dirs.data, 'dutch-names.json');

/** Dutch names typed in by the user (id -> name); validated, because the file lives in the user's folder. */
export function validateDutchNames(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return out;
  let n = 0;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (++n > 8000 || key.length > 160 || !/^[a-z0-9.-]+$/.test(key)) continue;
    if (typeof value !== 'string') continue;
    const name = value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
    if (name) out[key] = name;
  }
  return out;
}

export function loadDutchNames(): Record<string, string> {
  try { return validateDutchNames(JSON.parse(fs.readFileSync(dutchFile(), 'utf8'))); } catch { return {}; }
}

/** An empty name removes the user's name again. */
export function saveDutchName(id: unknown, name: unknown): void {
  if (typeof id !== 'string' || typeof name !== 'string') return;
  const all = loadDutchNames();
  const clean = validateDutchNames({ [id]: name });
  if (clean[id]) all[id] = clean[id]; else delete all[id];
  fs.mkdirSync(dirs.data, { recursive: true });
  fs.writeFileSync(dutchFile(), JSON.stringify(all, null, 1), 'utf8');
}

export function loadLayers(): LayerInfo[] {
  const dutchNames = loadDutchNames();
  const defs = readJson<{ layers: LayerDef[] }>(resolveDataFile('layers.json')).layers;
  return defs.sort((a, b) => a.order - b.order).map((def) => {
    let structures: Structure[] = [];
    try {
      structures = readJson<{ structures: Structure[] }>(resolveDataFile(def.dataFile)).structures;
    } catch (e) {
      log('error', `Cannot read data for layer ${def.id}: ${String(e)}`);
    }
    for (const st of structures) { const own = dutchNames[st.id]; if (own) st.dutch = own; }
    const modelPath = resolveModelFile(def.modelFolder, def.modelFile);
    let status: LayerStatus;
    if (modelPath) status = 'ready';
    else status = def.availability === 'not-available' ? 'not-available' : 'models-missing';
    return {
      id: def.id, latin: def.latin, dutch: def.dutch, english: def.english, order: def.order,
      modelFile: def.modelFile, modelFolder: def.modelFolder, availability: def.availability,
      unavailableReason: def.unavailableReason, status,
      modelUrl: modelPath ? modelUrlFor(def.modelFolder, def.modelFile) : null,
      extraModelUrls: modelPath ? (def.extraModelFiles ?? []).filter((f) => resolveModelFile(def.modelFolder, f) !== null).map((f) => modelUrlFor(def.modelFolder, f)) : [],
      structures,
    };
  });
}

export function loadRegions(): Bootstrap['regions'] {
  return readJson<{ regions: Bootstrap['regions'] }>(resolveDataFile('regions.json')).regions;
}

export function loadAnatomyStandard(): AnatomyStandardData | null {
  try {
    const d = readJson<AnatomyStandardData>(resolveDataFile('anatomy-standard.json'));
    return Array.isArray(d.pages) && d.pages.length > 0 ? d : null;
  } catch { return null; }
}

export function loadLandmarks(): Landmark[] {
  try { return readJson<{ landmarks: Landmark[] }>(resolveDataFile('landmarks.json')).landmarks; } catch (e) { log('error', 'Cannot read landmarks.json: ' + String(e)); return []; }
}

const anchorsFile = () => path.join(dirs.data, 'landmark-anchors.json');

/** Landmark positions are placed by the user on the real model and stored per user (they depend on the model). */
export function loadAnchors(): Record<string, LandmarkAnchor> {
  // Positions that came with the model data first, then the user's own corrections on top.
  let shipped: Record<string, LandmarkAnchor> = {};
  try { shipped = validateAnchors(JSON.parse(fs.readFileSync(resolveDataFile('landmark-anchors.default.json'), 'utf8'))); } catch { shipped = {}; }
  try { return { ...shipped, ...validateAnchors(JSON.parse(fs.readFileSync(anchorsFile(), 'utf8'))) }; } catch { return shipped; }
}

export function validateAnchors(input: unknown): Record<string, LandmarkAnchor> {
  const out: Record<string, LandmarkAnchor> = {};
  if (!input || typeof input !== 'object') return out;
  let n = 0;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (++n > 5000 || key.length > 200 || !/^[A-Za-z0-9._@-]+$/.test(key)) continue;
    const l = (value as { local?: unknown } | null)?.local;
    if (Array.isArray(l) && l.length === 3 && l.every((x) => typeof x === 'number' && Number.isFinite(x))) out[key] = { local: [l[0], l[1], l[2]] };
  }
  return out;
}

export function saveAnchors(input: unknown): void {
  fs.mkdirSync(dirs.data, { recursive: true });
  fs.writeFileSync(anchorsFile(), JSON.stringify(validateAnchors(input), null, 1), 'utf8');
}

/** Identifies the exact model files in use (size and modification time); thumbnails are cached per signature. */
export function modelSignatures(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (const def of readJson<{ layers: LayerDef[] }>(resolveDataFile('layers.json')).layers) {
      const f = resolveModelFile(def.modelFolder, def.modelFile);
      if (f) { const st = fs.statSync(f); out[def.id] = `${st.size}-${Math.round(st.mtimeMs)}`; }
    }
  } catch (e) { log('warn', 'modelSignatures: ' + String(e)); }
  return out;
}
