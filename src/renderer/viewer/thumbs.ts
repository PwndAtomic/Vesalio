// Thumbnail service: renders structure and region previews with the real 3D engine, caches them in memory
// and on disk (keyed by the model files' signatures), and serialises rendering so the UI never stalls.
// Region and division pictures: first drawn by our own small renderer (regionThumb.ts), which shows only the structures of that region in one layer; only when that gives nothing
// the engine's own thumbnail call is tried. The layer is loaded first (with a time limit), an empty picture is never kept, nothing is stored when no picture could be made,
// and the row asks again later. What went wrong is written to window.__thumbLog (last 50 entries) for diagnosis.
import type { LayerId } from '../../shared/types';
import { focusKey, type FocusTarget } from './regionIndex';
import type { ViewerEngine } from './engine';
import { renderGroupThumb } from './regionThumb';

const SIZE = 160;
const CACHE_VERSION = 'v4'; // a new number throws away pictures that were stored by the earlier versions
const LAYER_WAIT_MS = 8000;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function note(line: string): void {
  try {
    const w = window as unknown as { __thumbLog?: string[] };
    const log = (w.__thumbLog = w.__thumbLog || []);
    log.push(new Date().toISOString().slice(11, 19) + ' ' + line);
    if (log.length > 50) log.shift();
  } catch { /* logging is optional */ }
}

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

/** True when the picture is one flat colour or fully transparent: nothing was drawn. */
async function isBlank(url: string): Promise<boolean> {
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 24; c.height = 24;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, 24, 24);
    const d = ctx.getImageData(0, 0, 24, 24).data;
    const min = [255, 255, 255, 255], max = [0, 0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 4; k++) { const v = d[i + k]!; if (v < min[k]!) min[k] = v; if (v > max[k]!) max[k] = v; }
    return max.every((m, k) => m - min[k]! < 10);
  } catch { return false; } // cannot tell: keep the picture
}

interface Renderable {
  renderThumbnail(target: FocusTarget, size?: number, layer?: LayerId): string | null;
  ensureLayer(id: LayerId): Promise<void>;
  index?: { structuresOfTarget(t: FocusTarget): { id: string; layer: LayerId }[] };
}

// The service that the app made last. The search bar sits in the title bar, far from where the service is made, and asks for it here instead of through a long chain of props.
let shared: ThumbService | null = null;
export const sharedThumbs = (): ThumbService | null => shared;

export class ThumbService {
  private readonly mem = new Map<string, string>();
  private readonly pending = new Map<string, Promise<string | null>>();
  private chain: Promise<unknown> = Promise.resolve();
  private readonly signature: string;

  constructor(private readonly engine: ViewerEngine, signatures: Record<string, string>) {
    this.signature = hash(JSON.stringify(Object.entries(signatures).sort())) + CACHE_VERSION;
    shared = this;
  }

  keyFor(target: FocusTarget, layer: LayerId): string {
    return `${this.signature}|${layer}|${focusKey(target)}`;
  }

  cached(target: FocusTarget, layer: LayerId): string | null {
    return this.mem.get(this.keyFor(target, layer)) ?? null;
  }

  /** The layer that one structure belongs to, or undefined when the app does not know it. */
  layerOf(id: string): LayerId | undefined {
    return this.structuresOf({ kind: 'structure', id } as FocusTarget).find((s) => s.id === id)?.layer;
  }

  private structuresOf(target: FocusTarget): { id: string; layer: LayerId }[] {
    try { const idx = (this.engine as unknown as Renderable).index; return idx ? idx.structuresOfTarget(target) : []; } catch { return []; }
  }

  /** Layers to try, best first. A single structure uses its own layer. */
  private candidates(target: FocusTarget, wanted: LayerId): LayerId[] {
    if (target.kind === 'structure') return [wanted];
    const counts = new Map<LayerId, number>();
    for (const s of this.structuresOf(target)) counts.set(s.layer, (counts.get(s.layer) ?? 0) + 1);
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
    const out: LayerId[] = [];
    if ((counts.get('skeleton' as LayerId) ?? 0) >= 3) out.push('skeleton' as LayerId);
    for (const l of ranked) if (!out.includes(l)) out.push(l);
    if (!out.includes(wanted)) out.push(wanted);
    return out.slice(0, 3);
  }

  /** Loads a layer, but never waits longer than a few seconds (the next picture must not be held up by one slow file). */
  private async ready(layer: LayerId): Promise<void> {
    try { await Promise.race([(this.engine as unknown as Renderable).ensureLayer(layer), wait(LAYER_WAIT_MS)]); } catch { /* the layer could not be loaded */ }
  }

  private async render(target: FocusTarget, wanted: LayerId): Promise<string | null> {
    const eng = this.engine as unknown as Renderable;
    const name = focusKey(target);
    for (const layer of this.candidates(target, wanted)) {
      await this.ready(layer);
      if (layer !== 'skeleton') await this.ready('skeleton' as LayerId);
      await wait(30);
      if (target.kind === 'region' || target.kind === 'division') {
        try {
          const ids = this.structuresOf(target).filter((s) => s.layer === layer).map((s) => s.id);
          const own = renderGroupThumb(this.engine, ids, layer, SIZE);
          if (own && !(await isBlank(own))) return own;
          note(`${name} ${layer}: own picture ${own ? 'blank' : 'not possible'} (${ids.length} structures)`);
        } catch (e) { note(`${name} ${layer}: own picture failed: ${String(e)}`); }
      }
      let url: string | null = null;
      try { url = eng.renderThumbnail(target, SIZE, layer); } catch (e) { note(`${name} ${layer}: engine picture failed: ${String(e)}`); }
      if (url && !(await isBlank(url))) return url;
      note(`${name} ${layer}: engine picture ${url ? 'blank' : 'empty'}`);
    }
    return null;
  }

  get(target: FocusTarget, layer: LayerId = 'skeleton'): Promise<string | null> {
    const key = this.keyFor(target, layer);
    const hit = this.mem.get(key);
    if (hit) return Promise.resolve(hit);
    const running = this.pending.get(key);
    if (running) return running;
    const job = this.chain.then(async () => {
      const disk = (await window.osteo.getThumbs([key]))[key];
      if (disk) { this.mem.set(key, disk); return disk; }
      const url = await this.render(target, layer);
      if (url) { this.mem.set(key, url); void window.osteo.putThumb(key, url); }
      return url;
    }).catch(() => null).finally(() => { this.pending.delete(key); });
    this.pending.set(key, job);
    this.chain = job;
    return job;
  }
}
