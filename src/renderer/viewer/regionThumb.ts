// Draws the picture of a region or a division on its own, without the engine's thumbnail call (which came out empty for regions).
// How: the structures of that region in ONE layer are shown for a moment on a private drawing layer (layer 7), a camera is placed so that they fill the picture,
// the picture is drawn into a small off-screen target (the screen is not touched, nothing flickers), the pixels are read back, given the same filmic tone curve and gamma as the main view,
// and everything is put back exactly as it was. The whole thing runs in one go (no waiting inside), so the normal drawing of the viewer can never see the temporary state.
// The materials are replaced by plain opaque ones in the same colour, so a structure that is faded out or ghosted at that moment still shows.
// It reaches the viewer's own parts (renderer, scene, entries, layers) the same way the Extra menu does.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three';

const PRIVATE_LAYER = 7;

const aces = (x: number): number => Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));

export function renderGroupThumb(engine: unknown, ids: string[], layer: string, size: number): string | null {
  const e = engine as any;
  const renderer = e?.renderer as THREE.WebGLRenderer | undefined;
  const scene = e?.scene as THREE.Scene | undefined;
  const entries = e?.entries as Map<string, any> | undefined;
  if (!renderer || !scene || !entries || typeof entries.get !== 'function') return null;

  const chosen: any[] = [];
  for (const id of ids) {
    const en = entries.get(id);
    if (en && en.layer === layer && Array.isArray(en.meshes) && en.meshes.length > 0 && en.root) chosen.push(en);
    if (chosen.length >= 400) break;
  }
  if (chosen.length === 0) return null;

  const box = new THREE.Box3();
  for (const en of chosen) { en.root.updateWorldMatrix(true, true); box.expandByObject(en.root); }
  if (box.isEmpty()) return null;
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  if (!(sphere.radius > 0) || !Number.isFinite(sphere.radius)) return null;

  const fov = 32;
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(fov / 2))) * 1.08;
  const cam = new THREE.PerspectiveCamera(fov, 1, Math.max(0.001, dist - sphere.radius * 1.6), dist + sphere.radius * 2);
  cam.position.copy(sphere.center).addScaledVector(new THREE.Vector3(0.38, 0.2, 1).normalize(), dist);
  cam.lookAt(sphere.center);
  cam.updateMatrixWorld(true);
  cam.layers.set(PRIVATE_LAYER);

  const S = Math.max(64, Math.round(size * 2));
  const target = new THREE.WebGLRenderTarget(S, S, { samples: 4, type: THREE.UnsignedByteType });
  const group = e.layers?.get?.(layer)?.group as THREE.Object3D | undefined;
  const lights = scene.children.filter((c: any) => c.isLight);
  const temps = new Map<string, THREE.MeshStandardMaterial>();
  const swapped: { mesh: THREE.Mesh; material: THREE.Material | THREE.Material[] }[] = [];
  const rootVisible = chosen.map((en) => en.root.visible);
  const groupVisible = group ? group.visible : true;
  const prevTarget = renderer.getRenderTarget();
  const prevClip = renderer.clippingPlanes;
  const prevBg = scene.background;
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  const buf = new Uint8Array(S * S * 4);
  let ok = false;
  try {
    if (group) group.visible = true;
    for (const l of lights) l.layers.enable(PRIVATE_LAYER);
    chosen.forEach((en) => {
      en.root.visible = true;
      for (const mesh of en.meshes as THREE.Mesh[]) {
        mesh.layers.enable(PRIVATE_LAYER);
        const orig = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as any;
        const color = orig && orig.color && orig.color.isColor ? (orig.color as THREE.Color) : new THREE.Color(0xd9c9b0);
        const vc = !!(mesh.geometry && (mesh.geometry as THREE.BufferGeometry).attributes && (mesh.geometry as THREE.BufferGeometry).attributes.color);
        const key = color.getHexString() + '|' + (vc ? 1 : 0) + '|' + (orig && orig.side === THREE.DoubleSide ? 2 : 0);
        let tm = temps.get(key);
        if (!tm) { tm = new THREE.MeshStandardMaterial({ color: color.clone(), roughness: 0.55, metalness: 0, vertexColors: vc, side: orig && orig.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide }); temps.set(key, tm); }
        swapped.push({ mesh, material: mesh.material });
        mesh.material = tm;
      }
    });
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.clippingPlanes = [];
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    renderer.setRenderTarget(prevTarget);
    renderer.readRenderTargetPixels(target, 0, 0, S, S, buf);
    ok = true;
  } catch { ok = false; } finally {
    // put everything back exactly as it was
    renderer.setRenderTarget(prevTarget);
    renderer.clippingPlanes = prevClip;
    renderer.setClearColor(prevClear, prevAlpha);
    scene.background = prevBg;
    for (const s of swapped) { s.mesh.material = s.material; s.mesh.layers.disable(PRIVATE_LAYER); }
    chosen.forEach((en, i) => { en.root.visible = rootVisible[i]; });
    if (group) group.visible = groupVisible;
    for (const l of lights) l.layers.disable(PRIVATE_LAYER);
    for (const m of temps.values()) m.dispose();
    target.dispose();
  }
  if (!ok) return null;

  // linear light -> the viewer's filmic curve and gamma; the picture is upside down in the buffer
  const ex = (renderer.toneMappingExposure || 1) / 0.6;
  const img = new ImageData(S, S);
  for (let y = 0; y < S; y++) {
    const src = (S - 1 - y) * S * 4, dst = y * S * 4;
    for (let x = 0; x < S; x++) {
      const i = src + x * 4, o = dst + x * 4;
      const a = buf[i + 3]! / 255;
      for (let k = 0; k < 3; k++) {
        const v = aces((buf[i + k]! / 255) * ex);
        img.data[o + k] = Math.round(255 * Math.pow(v, 1 / 2.2));
      }
      img.data[o + 3] = Math.round(255 * (a > 0.02 ? 1 : 0) * Math.min(1, a * 1.0 + 0.0)) || (a > 0.02 ? 255 : 0);
    }
  }
  const big = document.createElement('canvas');
  big.width = S; big.height = S;
  big.getContext('2d')!.putImageData(img, 0, 0);
  const out = document.createElement('canvas');
  out.width = size; out.height = size;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(big, 0, 0, size, size);
  try { e.invalidate?.(); } catch { /* the viewer draws its own frame again on its own */ }
  return out.toDataURL('image/png');
}
