import { anatomyGroups } from './anatomyGroups';
// Pure model of the saved view session (active layers, opacities, last region, camera, panel sizes).

export const LAYER_IDS = ['skeleton', 'joints', 'ligaments', 'muscles', 'nerves', 'vessels', 'organs', 'skin', 'insertions', 'bodyregions', 'reference'] as const;
export type LeftTab = 'layers' | 'regions' | 'mylist';

export interface Session {
  version: 1;
  layers: Record<string, { visible: boolean; opacity: number }>;
  focus: { kind: 'body' | 'division' | 'region' | 'structure'; id?: string };
  camera: { pos: [number, number, number]; target: [number, number, number] } | null;
  panels: { left: number; info: number; infoOpen: boolean; toolsOpen: boolean; leftTab: LeftTab };
  tools: { structureOpacity?: Record<string,number>; anatomyGroupsOff?: string[]; labels: boolean; landmarks: boolean; ambientOcclusion: boolean; difficulty: 'beginner' | 'intermediate' | 'expert' };
}

export const defaultSession = (): Session => ({
  version: 1, layers: {}, focus: { kind: 'body' }, camera: null,
  panels: { left: 320, info: 380, infoOpen: true, toolsOpen: false, leftTab: 'layers' },
  tools: { labels: true, landmarks: true, ambientOcclusion: true, difficulty: 'expert' },
});

const clamp = (n: unknown, lo: number, hi: number, fallback: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

const vec3 = (v: unknown): [number, number, number] | null =>
  Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e4) ? [v[0], v[1], v[2]] : null;

export function sanitizeSession(raw: unknown): Session | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return null;
  const out = defaultSession();
  if (r.layers && typeof r.layers === 'object') {
    for (const id of LAYER_IDS) {
      const l = (r.layers as Record<string, unknown>)[id] as { visible?: unknown; opacity?: unknown } | undefined;
      if (l && typeof l === 'object') out.layers[id] = { visible: l.visible === true, opacity: clamp(l.opacity, 0, 1, 1) };
    }
  }
  const f = r.focus as { kind?: unknown; id?: unknown } | undefined;
  if (f && (f.kind === 'body' || f.kind === 'division' || f.kind === 'region' || f.kind === 'structure')) {
    if (f.kind === 'body') out.focus = { kind: 'body' };
    else if (typeof f.id === 'string' && /^[A-Za-z0-9._@-]{1,200}$/.test(f.id)) out.focus = { kind: f.kind, id: f.id };
  }
  const c = r.camera as { pos?: unknown; target?: unknown } | null | undefined;
  const pos = c ? vec3(c.pos) : null, target = c ? vec3(c.target) : null;
  out.camera = pos && target ? { pos, target } : null;
  const p = r.panels as Record<string, unknown> | undefined;
  if (p && typeof p === 'object') {
    out.panels.left = clamp(p.left, 240, 480, 320);
    out.panels.info = clamp(p.info, 300, 720, 380);
    out.panels.infoOpen = p.infoOpen !== false;
    out.panels.toolsOpen = p.toolsOpen === true;
    if (p.leftTab === 'layers' || p.leftTab === 'regions' || p.leftTab === 'mylist') out.panels.leftTab = p.leftTab;
  }
  const t = r.tools as Record<string, unknown> | undefined;
  if (t && typeof t === 'object') {
    if (t.structureOpacity && typeof t.structureOpacity === 'object' && !Array.isArray(t.structureOpacity)) {
      const pairs = Object.entries(t.structureOpacity).filter(([id,v])=>/^[A-Za-z0-9._@-]{1,200}$/.test(id)&&typeof v==='number'&&Number.isFinite(v)).slice(0,10000);
      out.tools.structureOpacity=Object.fromEntries(pairs.map(([id,v])=>[id,clamp(v,0.05,1,1)]));
    }
    if (Array.isArray(t.anatomyGroupsOff)) {
      const valid = new Set(anatomyGroups.flatMap(g=>g.layers.map(l=>l+':'+g.id)));
      out.tools.anatomyGroupsOff = [...new Set(t.anatomyGroupsOff.filter((x): x is string=>typeof x==='string' && valid.has(x)))];
    }
    out.tools.labels = t.labels !== false;
    out.tools.landmarks = t.landmarks !== false;
    out.tools.ambientOcclusion = t.ambientOcclusion !== false;
    if (t.difficulty === 'beginner' || t.difficulty === 'intermediate' || t.difficulty === 'expert') out.tools.difficulty = t.difficulty;
  }
  return out;
}
