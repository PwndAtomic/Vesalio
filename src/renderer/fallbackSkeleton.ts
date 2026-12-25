// Simplified procedural fallback skeleton. It exists ONLY so the app can start without the real model.
// It is flagged in the UI and is never the final result (REALISM RULE).
import * as THREE from 'three';

export function buildFallbackSkeleton(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'FALLBACK_SKELETON';
  g.userData.fallback = true;
  const bone = new THREE.MeshStandardMaterial({ color: 0xe6dcc3, roughness: 0.62, metalness: 0 });
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z = 0, rx = 0, rz = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, bone);
    m.position.set(x, y, z); m.rotation.set(rx, 0, rz);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.SphereGeometry(0.11, 32, 24), 0, 1.68);
  add(new THREE.CapsuleGeometry(0.05, 0.04, 8, 16), 0, 1.56, 0.05);
  // Repeated shapes use GPU instancing: one draw call for all vertebrae, one for all ribs.
  const spine = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.034, 0.03, 16), bone, 24);
  const ribs = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.008 / 0.15, 8, 40), bone, 10);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 24; i++) spine.setMatrixAt(i, m4.makeTranslation(0, 1.5 - i * 0.026, -0.02));
  for (let i = 0; i < 10; i++) {
    const r = 0.12 + Math.sin((i / 10) * Math.PI) * 0.06;
    m4.compose(new THREE.Vector3(0, 1.34 - i * 0.045, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(r, r, r));
    ribs.setMatrixAt(i, m4);
  }
  for (const im of [spine, ribs]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; g.add(im); }
  add(new THREE.TorusGeometry(0.15, 0.03, 12, 32), 0, 0.92, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.022, 0.26, 8, 16), s * 0.25, 1.22, 0, 0, s * 0.08);
    add(new THREE.CapsuleGeometry(0.02, 0.24, 8, 16), s * 0.31, 0.93, 0, 0, s * 0.06);
    add(new THREE.CapsuleGeometry(0.03, 0.38, 8, 16), s * 0.1, 0.62, 0);
    add(new THREE.CapsuleGeometry(0.025, 0.38, 8, 16), s * 0.1, 0.22, 0);
  }
  g.position.y = -0.1;
  return g;
}
