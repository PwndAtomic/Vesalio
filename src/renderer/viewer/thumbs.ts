// Thumbnail service: renders structure and region previews with the real 3D engine, caches them in memory
// and on disk (keyed by the model files' signatures), and serialises rendering so the UI never stalls.
import type { LayerId } from '../../shared/types';
import { focusKey, type FocusTarget } from './regionIndex';
import type { ViewerEngine } from './engine';

const SIZE = 160;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

export class ThumbService {
  private readonly mem = new Map<string, string>();
  private readonly pending = new Map<string, Promise<string | null>>();
  private chain: Promise<unknown> = Promise.resolve();
  private readonly signature: string;

  constructor(private readonly engine: ViewerEngine, signatures: Record<string, string>) {
    this.signature = hash(JSON.stringify(Object.entries(signatures).sort()));
  }

  keyFor(target: FocusTarget, layer: LayerId): string {
    return `${this.signature}|${layer}|${focusKey(target)}`;
  }

  cached(target: FocusTarget, layer: LayerId): string | null {
    return this.mem.get(this.keyFor(target, layer)) ?? null;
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
      await wait(30);
      const url = this.engine.renderThumbnail(target, SIZE, layer);
      if (url) { this.mem.set(key, url); void window.osteo.putThumb(key, url); }
      return url;
    }).catch(() => null).finally(() => { this.pending.delete(key); });
    this.pending.set(key, job);
    this.chain = job;
    return job;
  }
}
