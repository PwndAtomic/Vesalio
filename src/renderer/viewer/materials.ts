// Physically based materials per anatomical kind. No toon shading, no outlines, no toy colours.
import * as THREE from 'three';
import type { LayerId, Structure } from '../../shared/types';

export type MaterialKind = 'bone' | 'cartilage' | 'ligament' | 'muscle' | 'tendon' | 'nerve' | 'artery' | 'vein' | 'organ';

interface Palette { color: number; roughness: number; clearcoat: number; clearcoatRoughness: number; sheen: number; sheenColor: number; vary: number }

const PALETTES: Record<MaterialKind, Palette> = {
  bone:      { color: 0xe8dcc0, roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.45, sheen: 0.18, sheenColor: 0xfff4dc, vary: 0.06 },
  cartilage: { color: 0xc6d1d6, roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.0, sheenColor: 0xffffff, vary: 0.02 },
  ligament:  { color: 0xd8cdb4, roughness: 0.48, clearcoat: 0.12, clearcoatRoughness: 0.5, sheen: 0.3, sheenColor: 0xfff4dc, vary: 0.02 },
  muscle:    { color: 0x7d2f2b, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.45, sheen: 0.45, sheenColor: 0xb05a50, vary: 0.04 },
  tendon:    { color: 0xe6dac6, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.4, sheen: 0.3, sheenColor: 0xffffff, vary: 0.02 },
  nerve:     { color: 0xf2d24b, roughness: 0.4, clearcoat: 0.15, clearcoatRoughness: 0.4, sheen: 0.0, sheenColor: 0xffffff, vary: 0.02 },
  artery:    { color: 0xc8252b, roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.3, sheen: 0.0, sheenColor: 0xffffff, vary: 0.02 },
  vein:      { color: 0x2f62b8, roughness: 0.38, clearcoat: 0.28, clearcoatRoughness: 0.3, sheen: 0.0, sheenColor: 0xffffff, vary: 0.02 },
  organ:     { color: 0xa45f58, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35, sheen: 0.2, sheenColor: 0xd9958c, vary: 0.05 },
};

export function kindOf(layer: LayerId, s: Structure | null): MaterialKind {
  const text = s ? `${s.latin} ${s.category}` : '';
  switch (layer) {
    case 'skeleton': return 'bone';
    case 'joints': return 'cartilage';
    case 'ligaments': return 'ligament';
    case 'insertions': return 'tendon';
    case 'bodyregions': case 'reference': return 'organ';
    case 'muscles': return /tendo|tendin|aponeur|fascia|retinacul/i.test(text) ? 'tendon' : 'muscle';
    case 'nerves': return 'nerve';
    case 'vessels': return /arteri/i.test(text) ? 'artery' : 'vein';
    default: return 'organ';
  }
}

/** Stable pseudo-random number 0..1 from a string, so each bone keeps its own subtle colour variation. */
export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

let bumpTexture: THREE.CanvasTexture | null = null;

/** Tileable fine-grain noise used as a bump map for untextured meshes that have UV coordinates. */
function getBump(): THREE.CanvasTexture {
  if (bumpTexture) return bumpTexture;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available');
  const img = ctx.createImageData(size, size);
  const grid = (n: number): Float32Array => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return g; };
  const octaves = [{ n: 8, a: 0.5 }, { n: 16, a: 0.3 }, { n: 32, a: 0.2 }].map((o) => ({ ...o, g: grid(o.n) }));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const o of octaves) {
        const fx = (x / size) * o.n, fy = (y / size) * o.n;
        const x0 = Math.floor(fx) % o.n, y0 = Math.floor(fy) % o.n, x1 = (x0 + 1) % o.n, y1 = (y0 + 1) % o.n;
        const tx = smooth(fx - Math.floor(fx)), ty = smooth(fy - Math.floor(fy));
        const a = o.g[y0 * o.n + x0] * (1 - tx) + o.g[y0 * o.n + x1] * tx;
        const b = o.g[y1 * o.n + x0] * (1 - tx) + o.g[y1 * o.n + x1] * tx;
        v += (a * (1 - ty) + b * ty) * o.a;
      }
      const i = (y * size + x) * 4;
      const g = Math.round(v * 255);
      img.data[i] = g; img.data[i + 1] = g; img.data[i + 2] = g; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bumpTexture = new THREE.CanvasTexture(c);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.RepeatWrapping;
  bumpTexture.repeat.set(5, 5);
  bumpTexture.colorSpace = THREE.NoColorSpace;
  return bumpTexture;
}

/**
 * Shader guard for every kind of tissue, added to the material's own shader. Nothing is ever black, whatever the cause (black vertex colours, a black base colour, lighting that goes wrong on the back of an open sheet):
 * 1. Where the colour of the model is almost black, it fades into the tissue colour of its kind.
 * 2. The back of a face (muscle and tendon meshes are open sheets, drawn on both sides) is a flat, slightly darker version of its own colour instead of being lit.
 * 3. The finished pixel is never darker than 40 % of the tissue colour of its kind. Shading and shadow still show, but no pixel can turn black.
 */
function guardShader(m: THREE.Material, kind: MaterialKind): void {
  const base = new THREE.Color(PALETTES[kind].color);
  const out = base.clone().convertLinearToSRGB();
  const f = (n: number): string => n.toFixed(4);
  const lift = `{ float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(vec3(${f(base.r)}, ${f(base.g)}, ${f(base.b)}), diffuseColor.rgb, smoothstep(0.02, 0.08, lum)); }`;
  const floor = `gl_FragColor.rgb = max(gl_FragColor.rgb, vec3(${f(out.r * 0.4)}, ${f(out.g * 0.4)}, ${f(out.b * 0.4)}));`;
  const thin = kind === 'muscle' || kind === 'tendon';
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    const NL = String.fromCharCode(10);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + NL + '  ' + lift);
    const tail = (thin ? '  if (!gl_FrontFacing) gl_FragColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)) * 0.55, vec3(0.4545));' + NL : '') + '  ' + floor;
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>' + NL + tail);
  };
  m.needsUpdate = true;
}

/**
 * Creates the render material for one mesh. The model's own textures (colour, normal, roughness) always win:
 * a textured source material is cloned and only tuned. Untextured meshes get the layer palette with
 * a per-structure colour variation and, when UVs exist, a fine bump.
 */
/** keepColor: use the colour that came with the model (Z-Anatomy colours its structures) instead of the generated palette. */
export function makeMaterial(original: THREE.Material | THREE.Material[], kind: MaterialKind, seed: string, hasUv: boolean, hasVertexColors: boolean, keepColor = false): THREE.MeshStandardMaterial {
  const src = Array.isArray(original) ? original[0] : original;
  const std = src as THREE.MeshStandardMaterial;
  const thin = kind === 'muscle' || kind === 'tendon';
  if (std && std.isMeshStandardMaterial && (std.map || std.normalMap || hasVertexColors || (keepColor && kind !== 'nerve' && kind !== 'artery' && kind !== 'vein'))) {
    const m = std.clone();
    m.envMapIntensity = 1.2;
    m.roughness = Math.min(0.92, Math.max(0.3, std.roughnessMap ? 1 : std.roughness));
    m.metalness = 0;
    m.vertexColors = hasVertexColors;
    { const j = hash01(seed) - 0.5; m.color.offsetHSL(j * 0.03, j * 0.12, j * 0.16); } // own shade per part
    const ph = m as THREE.MeshPhysicalMaterial;
    if (ph.isMeshPhysicalMaterial) { // a little wet shine on bone and cartilage; none on muscle and tendon (see guardShader)
      if (kind === 'bone' || kind === 'cartilage') { ph.clearcoat = Math.max(ph.clearcoat, 0.18); ph.clearcoatRoughness = Math.min(ph.clearcoatRoughness || 0.5, 0.45); }
      if (thin) { ph.sheen = 0; ph.clearcoat = 0; }
    }
    guardShader(m, kind);
    return m;
  }
  const p = PALETTES[kind];
  const r = hash01(seed), r2 = hash01(seed + '#');
  const color = new THREE.Color(p.color);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  color.setHSL(hsl.h + (r - 0.5) * p.vary * 0.4, Math.max(0, hsl.s + (r2 - 0.5) * p.vary * 1.5), Math.min(1, Math.max(0, hsl.l + (r - 0.5) * p.vary * 2)));
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: Math.min(1, Math.max(0.2, p.roughness + (r2 - 0.5) * 0.12)), metalness: 0,
    clearcoat: thin ? 0 : p.clearcoat, clearcoatRoughness: p.clearcoatRoughness,
    sheen: thin ? 0 : p.sheen, sheenColor: new THREE.Color(p.sheenColor), sheenRoughness: 0.6,
    envMapIntensity: 1,
  });
  if (hasUv) { m.bumpMap = getBump(); m.bumpScale = kind === 'bone' ? 0.7 : 0.25; }
  guardShader(m, kind);
  return m;
}
