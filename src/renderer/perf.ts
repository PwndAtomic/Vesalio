// Performance helpers that work from outside the 3D engine.
// 1. A first-run quality suggestion from what the device reports (cores, memory, graphics card). It is applied once, on a new installation only, and can be changed in the settings.
// 2. A memory guard: a layer that has been switched off for a long time gives its graphics memory back. Nothing is deleted: the shapes stay in the app and are uploaded again when the layer is shown.
export type Tier = 'eco' | 'low' | 'medium' | 'high';
export interface DeviceInfo { cores: number; memoryGb: number; gpu: string; coarse: boolean }

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const INTEGRATED = /intel\(r\)|intel .*(uhd|hd graphics|iris)|mesa intel|radeon\(tm\) graphics|radeon vega|adreno|mali-|powervr/i;
const DEDICATED_INTEL = /intel.*arc/i;

/** The quality level that fits what the device reports. Only the speed of drawing changes; the shapes of the model never do. */
export function suggestQuality(d: DeviceInfo): Tier {
  if (SOFTWARE.test(d.gpu)) return 'eco';
  if (d.cores <= 2 || d.memoryGb <= 2) return 'low';
  if (d.coarse && d.memoryGb <= 4) return 'low';
  const integrated = INTEGRATED.test(d.gpu) && !DEDICATED_INTEL.test(d.gpu);
  if (integrated || d.cores <= 4 || d.memoryGb <= 4 || d.coarse) return 'medium';
  return 'high';
}

/** What this device reports. Values that are not available count as a strong device, so nothing is lowered on a guess. */
export function readDevice(): DeviceInfo {
  const nav = navigator as Navigator & { deviceMemory?: number };
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    if (gl && ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  } catch { /* the graphics card name is optional */ }
  return { cores: nav.hardwareConcurrency || 8, memoryGb: nav.deviceMemory || 8, gpu, coarse: !!window.matchMedia?.('(pointer: coarse)').matches };
}

export interface LayerLike {
  info: { id: string };
  group: { traverse(cb: (o: { geometry?: { dispose?: () => void } }) => void): void };
  state: { visible: boolean; load: string };
}

/** Which layers have been off for at least `idleMs` and still hold graphics memory. The skeleton and every visible layer never count. `seen` remembers when a layer was last on. */
export function releasable(layers: Iterable<LayerLike>, now: number, seen: Map<string, number>, released: Set<string>, idleMs: number): string[] {
  const out: string[] = [];
  for (const L of layers) {
    const id = L.info.id;
    if (L.state.visible || id === 'skeleton') { seen.set(id, now); released.delete(id); continue; }
    if (L.state.load !== 'loaded') continue;
    if (!seen.has(id)) seen.set(id, now);
    if (now - (seen.get(id) ?? now) >= idleMs && !released.has(id)) out.push(id);
  }
  return out;
}

/** Starts the guard; returns the function that stops it. Without the engine's layer list it does nothing. */
export function startMemoryGuard(engine: unknown, idleMs = 5 * 60_000, everyMs = 30_000): () => void {
  const seen = new Map<string, number>();
  const released = new Set<string>();
  const timer = window.setInterval(() => {
    const layers = (engine as { layers?: Map<string, LayerLike> }).layers;
    if (!layers || typeof layers.values !== 'function') return;
    for (const id of releasable(layers.values(), Date.now(), seen, released, idleMs)) {
      layers.get(id)?.group.traverse((o) => { try { o.geometry?.dispose?.(); } catch { /* already released */ } });
      released.add(id);
    }
  }, everyMs);
  return () => window.clearInterval(timer);
}
