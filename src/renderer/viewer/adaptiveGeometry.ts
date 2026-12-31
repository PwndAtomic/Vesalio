// Lazy, reversible mesh LOD. Shared vertex buffers, only a new simplified index buffer.
// Never decimate small or very complex meshes on the main thread.
import * as THREE from 'three';
import type { Entry } from './entry';
import type { DetailMode } from './state';

type Simplifier = typeof import('meshoptimizer').MeshoptSimplifier;
interface Variant { mesh: THREE.Mesh; full: THREE.BufferGeometry; low: THREE.BufferGeometry | null | undefined }

export class AdaptiveGeometry {
  private variants = new Map<THREE.Mesh, Variant>();
  private simplifier: Simplifier | null = null;
  private loading = false;
  private nextScan = 0;
  private disposed = false;

  private prepare(): void {
    if (this.loading) return;
    this.loading = true;
    void import('meshoptimizer').then(async ({ MeshoptSimplifier }) => {
      if (!MeshoptSimplifier.supported) return;
      await MeshoptSimplifier.ready;
      if (!this.disposed) this.simplifier = MeshoptSimplifier;
    }).catch(() => { /* preserve original geometry when WASM is unavailable */ });
  }

  private simplify(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
    const index = g.index, pos = g.getAttribute('position');
    if (!this.simplifier || !index || !pos || index.count < 1500 || index.count > 240000 || g.groups.length > 1 || pos.itemSize !== 3) return null;
    const points = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { points[3*i] = pos.getX(i); points[3*i+1] = pos.getY(i); points[3*i+2] = pos.getZ(i); }
    try {
      const [reduced] = this.simplifier.simplify(new Uint32Array(index.array), points, 3, Math.floor(index.count * 0.30 / 3) * 3, 0.008, ['LockBorder']);
      if (reduced.length >= index.count * 0.85 || reduced.length < 3) return null;
      const low = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(g.attributes)) low.setAttribute(name, attr);
      low.setIndex(new THREE.BufferAttribute(pos.count < 65536 ? new Uint16Array(reduced) : reduced, 1));
      low.boundingBox = g.boundingBox?.clone() ?? null; low.boundingSphere = g.boundingSphere?.clone() ?? null;
      if (g.groups.length === 1) low.addGroup(0, reduced.length, g.groups[0].materialIndex);
      return low;
    } catch { return null; }
  }

  /** Scan as camera distance changes. Create at most one variant per scan, with hysteresis. */
  update(time: number, entries: Iterable<Entry>, camera: THREE.PerspectiveCamera, mode: DetailMode, selection: string | null, fullRequired: boolean, eco: boolean): boolean {
    if (this.disposed || time < this.nextScan) return false;
    this.nextScan = time + 90;
    if (mode !== 'full' && !fullRequired) this.prepare();
    let changed = false, built = false;
    for (const e of entries) {
      if (!e.root.visible && e.id !== selection) continue;
      const distance = Math.max(0.001, e.baseCenter.distanceTo(camera.position));
      for (const mesh of e.meshes) {
        if (mesh.parent instanceof THREE.LOD || mesh.userData.lodDone || !mesh.visible) continue;
        let v = this.variants.get(mesh);
        const ratio = e.radius / distance;
        const want = !fullRequired && e.id !== selection && mode !== 'full' && (mode === 'overview' || eco || ratio < (v?.low && mesh.geometry === v.low ? 0.065 : 0.04));
        if (!v && !want) continue;
        if (!v) { v = { mesh, full: mesh.geometry, low: undefined }; this.variants.set(mesh, v); }
        if (want && v.low === undefined && this.simplifier && !built) { v.low = this.simplify(v.full); built = true; }
        const desired = want && v.low ? v.low : v.full;
        if (mesh.geometry !== desired) { mesh.geometry = desired; changed = true; }
      }
    }
    return changed;
  }

  release(mesh: THREE.Mesh): void {
    const v = this.variants.get(mesh);
    if (!v) return;
    mesh.geometry = v.full;
    v.low?.dispose();
    this.variants.delete(mesh);
  }

  dispose(): void {
    this.disposed = true;
    for (const v of this.variants.values()) { v.mesh.geometry = v.full; v.low?.dispose(); }
    this.variants.clear();
  }
}
