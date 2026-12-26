// Thumbnail service: renders structure and region previews with the real 3D engine, caches them in memory
// and on disk (keyed by the model files' signatures), and serialises rendering so the UI never stalls.
// Region, division and body pictures used to be drawn from the skeleton layer only, and before that layer was loaded. A region without bones, or a picture asked for too early, came out empty and
// that empty picture was kept for good. Now: the layer is loaded first (with a time limit so one slow layer cannot block the others), the layer is the one that has most structures in the region
// (the skeleton when it has a few), an empty picture is never kept, the next layer is tried, and nothing is stored when no picture could be made (the row asks again later).
import type { LayerId } from '../../shared/types';
import { focusKey, type FocusTarget } from './regionIndex';
import type { ViewerEngine } from './engine';

const SIZE = 160;
const CACHE_VERSION = 'v3'; // a new number throws away pictures that were stored empty by the earlier versions
const LAYER_WAIT_MS = 8000;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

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
  index?: { structuresOfTarget(t: FocusTarget): { layer: LayerId }[] };
}

export class ThumbService {
  private readonly mem = new Map<string, string>();
  private readonly pending = new Map<string, Promise<string | null>>();
  private chain: Promise<unknown> = Promise.resolve();
  private readonly signature: string;

  constructor(private readonly engine: ViewerEngine, signatures: Record<string, string>) {
    this.signature = hash(JSON.stringify(Object.entries(signatures).sort())) + CACHE_VERSION;
  }

  keyFor(target: FocusTarget, layer: LayerId): string {
    return `${this.signature}|${layer}|${focusKey(target)}`;
  }

  cached(target: FocusTarget, layer: LayerId): string | null {
    return this.mem.get(this.keyFor(target, layer)) ?? null;
  }

  /** Layers to try, best first. A single structure uses its own layer. */
  private candidates(target: FocusTarget, wanted: LayerId): LayerId[] {
    if (target.kind === 'structure') return [wanted];
    const out: LayerId[] = [];
    try {
      const idx = (this.engine as unknown as Renderable).index;
      const counts = new Map<LayerId, number>();
      for (const s of idx ? idx.structuresOfTarget(target) : []) counts.set(s.layer, (counts.get(s.layer) ?? 0) + 1);
      const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
      if ((counts.get('skeleton' as LayerId) ?? 0) >= 3) out.push('skeleton' as LayerId);
      for (const l of ranked) if (!out.includes(l)) out.push(l);
    } catch { /* no index: fall back to the asked layer */ }
    if (!out.includes(wanted)) out.push(wanted);
    return out.slice(0, 3);
  }

  /** Loads a layer, but never waits longer than a few seconds (the next picture must not be held up by one slow file). */
  private async ready(layer: LayerId): Promise<void> {
    try { await Promise.race([(this.engine as unknown as Renderable).ensureLayer(layer), wait(LAYER_WAIT_MS)]); } catch { /* the layer could not be loaded */ }
  }

  private async render(target: FocusTarget, wanted: LayerId): Promise<string | null> {
    const eng = this.engine as unknown as Renderable;
    for (const layer of this.candidates(target, wanted)) {
      await this.ready(layer);
      if (layer !== 'skeleton') await this.ready('skeleton' as LayerId);
      await wait(30);
      let url: string | null = null;
      try { url = eng.renderThumbnail(target, SIZE, layer); } catch { url = null; }
      if (url && !(await isBlank(url))) return url;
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
