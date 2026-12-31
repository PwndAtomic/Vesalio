// 3D labels with leader lines. Latin names only (Dutch names live in the info panel).
// Heavy work (occlusion test, collision-free placement) runs at about 6-10 Hz; every frame the labels
// only follow their 3D anchors, so they glide with the camera without jumping.
import * as THREE from 'three';
import {
  DEFAULT_LAYOUT, buildMask, distanceFade, labelBudget, linearizeDepth, placeLabels,
  type LabelInput, type LabelOutput,
} from './labelLayout';
import type { ZoomLevel } from './state';

export interface LabelCandidate {
  id: string;
  text: string;
  world: THREE.Vector3;
  radius: number;       // world-space radius of the structure (occlusion tolerance, pixel size)
  importance: number;   // extra importance (selection, hover, difficulty)
  pinned: boolean;      // always considered, ignores the minimum pixel size
}

export interface DepthCapture { w: number; h: number; depth: Float32Array; near: number; far: number }

interface Placed { el: HTMLDivElement; line: SVGLineElement; world: THREE.Vector3; dx: number; dy: number; w: number; h: number; opacity: number }

const FONT = '600 13px "Segoe UI Variable", "Segoe UI", system-ui, sans-serif';
const MAX_LABEL_WIDTH = 340;

export class LabelSystem {
  private readonly svg: SVGSVGElement;
  private readonly measureCtx: CanvasRenderingContext2D;
  private readonly widthCache = new Map<string, number>();
  private readonly placed = new Map<string, Placed>();
  private readonly hoverEl: HTMLDivElement;
  private readonly tmp = new THREE.Vector3();
  private padL = 0; private padR = 0; // room taken by the panels on the left and right (CSS variables --lab-left and --lab-right of the label host)
  private readonly dots = new Map<string, { el: HTMLDivElement; world: THREE.Vector3 }>();
  /** Called when a dot is tapped: the engine then shows the name of that part. */
  onDot: ((id: string) => void) | null = null;

  constructor(private readonly host: HTMLElement) {
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'label-lines');
    host.appendChild(this.svg);
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) throw new Error('2D canvas not available');
    ctx.font = FONT;
    this.measureCtx = ctx;
    this.hoverEl = document.createElement('div');
    this.hoverEl.className = 'hover-tag';
    this.hoverEl.style.display = 'none';
    host.appendChild(this.hoverEl);
  }

  private textWidth(text: string): number {
    let w = this.widthCache.get(text);
    if (w === undefined) { w = Math.min(MAX_LABEL_WIDTH, Math.ceil(this.measureCtx.measureText(text).width) + 24); this.widthCache.set(text, w); }
    return w;
  }

  /** Number of labels currently shown. */
  get count(): number { return this.placed.size; }

  clear(): void {
    for (const p of this.placed.values()) { p.el.remove(); p.line.remove(); }
    this.placed.clear();
    for (const d of this.dots.values()) d.el.remove();
    this.dots.clear();
  }

  /**
   * Re-runs the placement. `depth` is a low-resolution depth capture of the visible scene
   * (used to hide labels of occluded structures and to keep labels off the model).
   */
  relayout(candidates: LabelCandidate[], depth: DepthCapture | null, camera: THREE.PerspectiveCamera, viewW: number, viewH: number,
           zoom: ZoomLevel, focusDistance: number): void {
    const cs = getComputedStyle(this.host); this.padL = parseFloat(cs.getPropertyValue('--lab-left')) || 0; this.padR = parseFloat(cs.getPropertyValue('--lab-right')) || 0;
    const budget = labelBudget(zoom);
    const inputs: LabelInput[] = [];
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const covered = depth ? new Uint8Array(depth.w * depth.h) : null;
    if (depth && covered) for (let i = 0; i < covered.length; i++) covered[i] = depth.depth[i] < 0.99999 ? 1 : 0;
    const mask = depth && covered ? buildMask(covered, depth.w, depth.h, viewW, viewH) : null;

    // only labels on the side of the model that faces the camera: the structures behind the middle of the shown set are skipped
    const centre = new THREE.Vector3();
    for (const c of candidates) centre.add(c.world);
    if (candidates.length > 0) centre.multiplyScalar(1 / candidates.length);
    const toCam = camera.position.clone().sub(centre).normalize();

    for (const c of candidates) {
      if (!c.pinned && candidates.length > 3 && c.world.clone().sub(centre).dot(toCam) < 0) continue;
      this.tmp.copy(c.world).project(camera);
      if (this.tmp.z < -1 || this.tmp.z > 1 || Math.abs(this.tmp.x) > 1 || Math.abs(this.tmp.y) > 1) continue;
      const dist = camera.position.distanceTo(c.world);
      const pixels = (c.radius * 2 * viewH) / (2 * dist * tanHalf);
      if (!c.pinned && pixels < budget.minPixels) continue;
      const ax = (this.tmp.x * 0.5 + 0.5) * viewW;
      const ay = (-this.tmp.y * 0.5 + 0.5) * viewH;
      if (depth) {
        const px = Math.min(depth.w - 1, Math.max(0, Math.floor((ax / viewW) * depth.w)));
        const py = Math.min(depth.h - 1, Math.max(0, Math.floor((ay / viewH) * depth.h)));
        const buf = depth.depth[py * depth.w + px];
        if (buf < 0.99999) {
          const bufLin = linearizeDepth(buf, depth.near, depth.far);
          const anchorLin = linearizeDepth(this.tmp.z * 0.5 + 0.5, depth.near, depth.far);
          if (anchorLin > bufLin + c.radius * 1.1 + 0.002) continue; // hidden behind another structure
        }
      }
      const fade = distanceFade(dist, focusDistance * 1.4, focusDistance * 3.4);
      if (fade < 0.05) continue;
      const prev = this.placed.get(c.id);
      inputs.push({
        id: c.id, text: c.text, ax, ay, w: this.textWidth(c.text), h: 26,
        importance: c.importance + pixels * 0.05, fade,
        prevDx: prev ? prev.dx : undefined, prevDy: prev ? prev.dy : undefined,
      });
    }

    const outs: LabelOutput[] = placeLabels(inputs, mask, { ...DEFAULT_LAYOUT, viewW, viewH, maxLabels: Math.min(budget.maxLabels, viewW < 380 ? 3 : viewW < 600 || viewH < 500 ? 5 : 8) });
    const byId = new Map(candidates.map((c) => [c.id, c]));
    const keep = new Set<string>();
    for (const o of outs) {
      const cand = byId.get(o.id);
      if (!cand) continue;
      keep.add(o.id);
      let p = this.placed.get(o.id);
      if (!p) {
        const el = document.createElement('div');
        el.className = 'osteo-label';
        el.textContent = o.text;
        this.host.appendChild(el);
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('class', 'label-line');
        this.svg.appendChild(line);
        p = { el, line, world: cand.world.clone(), dx: 0, dy: 0, w: o.w, h: o.h, opacity: 0 };
        this.placed.set(o.id, p);
      }
      p.world.copy(cand.world);
      p.w = o.w; p.h = o.h;
      p.dx = o.x + o.w / 2 - o.ax;
      p.dy = o.y + o.h / 2 - o.ay;
      p.opacity = o.opacity;
      p.el.style.width = o.w + 'px';
    }
    for (const [id, p] of this.placed) {
      if (!keep.has(id)) { p.el.remove(); p.line.remove(); this.placed.delete(id); }
    }
    // names that did not fit (or would crowd the picture) become small dots: tap a dot to see its name
    const wanted = new Set<string>();
    const dotLimit = viewW < 600 || viewH < 500 ? 4 : viewW < 900 ? 10 : 24;
    const dotsPlaced: {ax:number;ay:number}[] = [];
    for (const i of [...inputs].sort((a,b)=>b.importance-a.importance)) {
      if (wanted.size >= dotLimit) break;
      if (keep.has(i.id) || dotsPlaced.some(d=>Math.hypot(i.ax-d.ax,i.ay-d.ay)<44)) continue;
      dotsPlaced.push(i); wanted.add(i.id);
    }
    let made = 0;
    for (const id of wanted) {
      const cand = byId.get(id);
      if (!cand || made >= 80) continue;
      made++;
      let d = this.dots.get(id);
      if (!d) {
        const el = document.createElement('div');
        el.className = 'osteo-dot';
        el.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        el.addEventListener('click', (ev) => { ev.stopPropagation(); this.onDot?.(id); });
        this.host.appendChild(el);
        d = { el, world: cand.world.clone() };
        this.dots.set(id, d);
      }
      d.world.copy(cand.world);
    }
    for (const [id, d] of this.dots) if (!wanted.has(id) || keep.has(id)) { d.el.remove(); this.dots.delete(id); }
  }

  /** Cheap per-frame update: labels follow their anchors using the offsets chosen by the last layout. */
  follow(camera: THREE.PerspectiveCamera, viewW: number, viewH: number, pointer: { x: number; y: number } | null = null, hideAll = false): void {
    for (const p of this.placed.values()) {
      this.tmp.copy(p.world).project(camera);
      const behind = this.tmp.z > 1 || this.tmp.z < -1;
      const ax = (this.tmp.x * 0.5 + 0.5) * viewW;
      const ay = (-this.tmp.y * 0.5 + 0.5) * viewH;
      let bx = ax + p.dx - p.w / 2; const by = ay + p.dy - p.h / 2;
      if (this.padL || this.padR) bx = Math.min(Math.max(bx, this.padL), Math.max(this.padL, viewW - this.padR - p.w));
      p.el.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
      // labels step aside while the camera moves and when the pointer is over them or next to them (they must not hide what you look at)
      const near = !!pointer && pointer.x > bx - 36 && pointer.x < bx + p.w + 36 && pointer.y > by - 30 && pointer.y < by + p.h + 30;
      const fade = hideAll ? 0 : near ? 0.08 : 1;
      p.el.style.opacity = behind ? '0' : String(p.opacity * fade);
      const ex = Math.min(Math.max(ax, bx), bx + p.w);
      const ey = Math.min(Math.max(ay, by), by + p.h);
      p.line.setAttribute('x1', ax.toFixed(1)); p.line.setAttribute('y1', ay.toFixed(1));
      p.line.setAttribute('x2', ex.toFixed(1)); p.line.setAttribute('y2', ey.toFixed(1));
      p.line.style.opacity = behind ? '0' : String(p.opacity * 0.8 * fade);
    }
    for (const d of this.dots.values()) {
      this.tmp.copy(d.world).project(camera);
      const off = this.tmp.z > 1 || this.tmp.z < -1;
      d.el.style.transform = `translate(${((this.tmp.x * 0.5 + 0.5) * viewW - 11).toFixed(1)}px, ${((-this.tmp.y * 0.5 + 0.5) * viewH - 11).toFixed(1)}px)`;
      d.el.style.opacity = off || hideAll ? '0' : '1';
    }
  }

  /** Small tag next to the pointer (Latin name of the hovered structure or landmark). */
  setHover(text: string | null, x: number, y: number): void {
    if (!text) { this.hoverEl.style.display = 'none'; return; }
    this.hoverEl.textContent = text;
    this.hoverEl.style.display = 'block';
    this.hoverEl.style.transform = `translate(${Math.round(x + 14)}px, ${Math.round(y + 16)}px)`;
  }

  dispose(): void {
    this.clear();
    this.svg.remove();
    this.hoverEl.remove();
  }
}
