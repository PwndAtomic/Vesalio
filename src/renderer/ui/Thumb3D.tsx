// Small picture of a structure for the lists of the 3D atlas: made from the 3D model when the row comes into view, one at a time, and kept between sessions.
import { useEffect, useRef, useState } from 'react';
import type { Structure } from '../../shared/types';
import type { ViewerEngine } from '../viewer/engine';
import { tissueColor } from '../viewer/tissue';
import { getCached, putCached } from '../ios/diskCache';

interface Thumbable { renderThumbnail(target: { kind: 'structure'; id: string }, size?: number, layer?: string): string | null; ensureLayer(id: string): Promise<void> }
const mem = new Map<string, string>();
let chain: Promise<void> = Promise.resolve();
const modelKey = (): string => { try { return localStorage.getItem('osteo.modelSet') === 'bodyparts3d' ? 'bp' : 'z'; } catch { return 'z'; } };
const hex = (c: number | null): string => '#' + (c ?? 0xc97a70).toString(16).padStart(6, '0');

export function Thumb3D({ engine, s }: { engine: ViewerEngine; s: Structure }) {
  const ref = useRef<HTMLElement>(null);
  const key = `th:${modelKey()}|${s.id}`;
  const [src, setSrc] = useState<string | null>(mem.get(key) ?? null);
  useEffect(() => {
    if (src) return;
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      chain = chain.then(async () => {
        if (!alive) return;
        const hit = await getCached<string>(key);
        if (hit) { mem.set(key, hit); if (alive) setSrc(hit); return; }
        try {
          const ae = engine as unknown as Thumbable;
          await ae.ensureLayer(s.layer);
          if (s.layer !== 'skeleton') await ae.ensureLayer('skeleton');
          await new Promise((r) => window.setTimeout(r, 20));
          if (!alive) return;
          const url = ae.renderThumbnail({ kind: 'structure', id: s.id }, 96, s.layer);
          if (url) { mem.set(key, url); void putCached(key, url); if (alive) setSrc(url); }
        } catch { /* no picture for this structure */ }
      });
    }, { rootMargin: '160px' });
    io.observe(el);
    return () => { alive = false; io.disconnect(); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return src ? <img className="atlas-thumb" src={src} alt="" draggable={false} /> : <i ref={ref} className="atlas-thumb dot" style={{ background: hex(tissueColor(s.layer, s)) }} />;
}
