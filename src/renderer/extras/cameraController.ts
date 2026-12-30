// One place for the rules of the camera (point 12 of the plan): the moment the person last moved it, the moment the program last moved it,
// where a structure is on the screen, whether a selection needs the camera to move at all, and the keyboard moves (turn, shift, zoom, home).
// It is a facade on the running viewer (window.__vesalioEngine), made without changing the engine: extras/cameraPolicy.ts and extras/a11y.ts use it, and extras/phoneCamera.ts can move to it step by step
// (it keeps its own "manual zoom" time for now).
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from 'three';

export interface ViewOf { onScreen: boolean; frac: number }

const MANUAL_MS = 5000, CLICK_MS = 300, MIN_FRAC = 0.1, MAX_FRAC = 0.95;

export class CameraController {
  private manualAt = 0;
  private programAt = 0;
  private clickAt = 0;
  private readonly box = new THREE.Box3();
  private readonly v = new THREE.Vector3();

  constructor(private readonly e: any) {}

  // ---- who moved the camera, and when
  markManual(): void { this.manualAt = Date.now(); }
  markProgram(): void { this.programAt = Date.now(); }
  markClick(): void { this.clickAt = performance.now(); }
  get lastManualAt(): number { return this.manualAt; }
  get lastProgramAt(): number { return this.programAt; }
  manualRecent(ms = MANUAL_MS): boolean { return Date.now() - this.manualAt < ms; }
  clickRecent(ms = CLICK_MS): boolean { return performance.now() - this.clickAt < ms; }

  // ---- where is a structure on the screen
  viewOf(id: string): ViewOf | null {
    const en = this.e.entries?.get(id);
    if (!en?.root) return null;
    en.root.updateWorldMatrix?.(true, true);
    this.box.makeEmpty();
    this.box.setFromObject(en.root);
    if (this.box.isEmpty()) return null;
    const b = this.box, v = this.v;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, behind = false;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(this.e.camera);
      if (v.z > 1 || v.z < -1 || !Number.isFinite(v.z)) behind = true;
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    return { onScreen: !behind && x0 >= -1 && x1 <= 1 && y0 >= -1 && y1 <= 1, frac: (y1 - y0) / 2 };
  }

  /** Should a selection leave the camera where it is? Yes after a click on the model, and when the part is on the screen and either you moved the camera yourself a moment ago or it is neither tiny nor huge. */
  shouldKeep(id: string, byClick: boolean): boolean {
    if (byClick) return true;
    const w = this.viewOf(id);
    return !!w && w.onScreen && (this.manualRecent() || (w.frac >= MIN_FRAC && w.frac <= MAX_FRAC));
  }

  // ---- moves (the keyboard uses these; the numbers are the ones a11y.ts always used)
  orbit(dTheta: number, dPhi: number): void {
    const { camera: cam, controls: c } = this.e;
    if (!c || !cam) return;
    const target = c.target as THREE.Vector3;
    const off = cam.position.clone().sub(target);
    const sph = new THREE.Spherical().setFromVector3(off);
    sph.theta += dTheta;
    sph.phi = Math.min(Math.PI - 0.05, Math.max(0.05, sph.phi + dPhi));
    off.setFromSpherical(sph);
    cam.position.copy(target).add(off);
    cam.lookAt(target);
    c.update?.(); this.e.invalidate?.();
  }

  pan(dx: number, dy: number): void {
    const { camera: cam, controls: c } = this.e;
    if (!c || !cam) return;
    const target = c.target as THREE.Vector3;
    const dist = cam.position.distanceTo(target);
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1);
    const move = right.multiplyScalar(dx * dist).add(up.multiplyScalar(dy * dist));
    target.add(move); cam.position.add(move);
    c.update?.(); this.e.invalidate?.();
  }

  zoom(factor: number): void {
    const { camera: cam, controls: c } = this.e;
    if (!c || !cam) return;
    const target = c.target as THREE.Vector3;
    const off = cam.position.clone().sub(target);
    let len = off.length() * factor;
    if (typeof c.minDistance === 'number') len = Math.max(c.minDistance, len);
    if (typeof c.maxDistance === 'number' && Number.isFinite(c.maxDistance)) len = Math.min(c.maxDistance, len);
    off.setLength(len);
    cam.position.copy(target).add(off);
    c.update?.(); this.e.invalidate?.();
  }

  /** Back to the whole body. False when this viewer cannot do that. */
  home(): boolean {
    if (typeof this.e.backToBody !== 'function') return false;
    this.e.backToBody();
    return true;
  }
}

export function getCameraController(): CameraController | null {
  const e = (window as any).__vesalioEngine;
  if (!e?.camera || !e.controls) return null;
  if (!e.__vsCamCtl) e.__vsCamCtl = new CameraController(e);
  return e.__vsCamCtl as CameraController;
}
