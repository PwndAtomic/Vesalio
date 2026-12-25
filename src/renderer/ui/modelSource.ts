// Reads the optional models/<layer>/source.json (creator, license, link) for the "Source" line of the info panel.
import { useEffect, useState } from 'react';
import type { LayerInfo } from '../../shared/types';

export interface ModelSource { model?: string; author?: string; license?: string; url?: string }
const cache = new Map<string, ModelSource | null>();

export function useModelSource(layer: LayerInfo | undefined): ModelSource | null | undefined {
  const [src, setSrc] = useState<ModelSource | null | undefined>(undefined);
  useEffect(() => {
    if (!layer || !layer.modelUrl) { setSrc(null); return; }
    const url = layer.modelUrl.replace(/[^/]+$/, 'source.json');
    if (cache.has(url)) { setSrc(cache.get(url)); return; }
    let alive = true;
    fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j: unknown) => {
      const clean: ModelSource | null = j && typeof j === 'object'
        ? { model: str((j as ModelSource).model), author: str((j as ModelSource).author), license: str((j as ModelSource).license), url: str((j as ModelSource).url) }
        : null;
      cache.set(url, clean);
      if (alive) setSrc(clean);
    });
    return () => { alive = false; };
  }, [layer]);
  return src;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length < 300 ? v : undefined);
