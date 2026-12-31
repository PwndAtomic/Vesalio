import type * as THREE from 'three';

// Model layers can share geometry and texture objects. Release only detached resources.
export function releaseTree(root: THREE.Object3D, retained: THREE.Object3D[]) {
  const geo = new Set<THREE.BufferGeometry>();
  const mat = new Set<THREE.Material>();
  const tex = new Set<THREE.Texture>();
  function visit(tree: THREE.Object3D, keep: boolean) {
    tree.traverse(obj => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (keep) geo.delete(mesh.geometry); else geo.add(mesh.geometry);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (keep) mat.delete(m); else mat.add(m);
        for (const value of Object.values(m)) {
          const t = value as THREE.Texture;
          if (!t?.isTexture || t.isRenderTargetTexture) continue;
          if (keep) tex.delete(t); else tex.add(t);
        }
      }
    });
  }
  visit(root,false);
  retained.forEach(g=>visit(g,true));
  root.clear();
  geo.forEach(g=>g.dispose());
  mat.forEach(m=>m.dispose());
  tex.forEach(t=>t.dispose());
}

export function wantsPreload() {
  const nav = navigator as Navigator & {deviceMemory?:number;connection?:{saveData?:boolean;effectiveType?:string}};
  return !nav.connection?.saveData && !['2g','slow-2g'].includes(nav.connection?.effectiveType || '') &&
    (nav.deviceMemory ?? 8)>4 && !window.matchMedia('(pointer: coarse)').matches;
}
