// Pure label placement (no three.js, no DOM): collision avoidance between labels, avoidance of the model's
// screen silhouette, leader-line clearance, fading by distance and level of detail by importance.

export interface LabelInput {
  id: string;
  text: string;
  ax: number;          // anchor x in CSS pixels
  ay: number;          // anchor y in CSS pixels
  w: number;           // label box width
  h: number;           // label box height
  importance: number;  // higher = placed first, survives crowding
  fade: number;        // 0..1 opacity from distance fading
  prevDx?: number;     // previous offset of the label box centre (hysteresis, avoids jumping)
  prevDy?: number;
}

export interface LabelOutput {
  id: string;
  text: string;
  x: number;           // box left
  y: number;           // box top
  w: number;
  h: number;
  ax: number;
  ay: number;
  lx: number;          // leader line end on the box edge
  ly: number;
  opacity: number;
}

export interface Mask {
  w: number;           // mask width in cells
  h: number;
  sx: number;          // mask cells per CSS pixel (x)
  sy: number;
  sat: Uint32Array;    // summed-area table, (w+1)*(h+1)
}

export interface LayoutOptions {
  viewW: number;
  viewH: number;
  maxLabels: number;
  margin: number;          // keep labels this far from the viewport edge
  maxCoverage: number;     // maximum fraction of the label box allowed over the model
  radii: number[];         // candidate distances from the anchor
  directions: number;      // candidate directions per radius
  pad: number;             // extra spacing between labels
}

export const DEFAULT_LAYOUT: Omit<LayoutOptions, 'viewW' | 'viewH' | 'maxLabels'> = {
  margin: 14, maxCoverage: 0.03, radii: [30, 56, 90, 132, 182, 242], directions: 16, pad: 16,
};

/** Converts three.js RGBA-packed depth bytes (0..255) to a 0..1 depth value. */
export function unpackDepth(r: number, g: number, b: number, a: number): number {
  return (255 / 256) * (a / 255 + b / 255 / 256 + g / 255 / 65536 + r / 255 / 16777216);
}

/** Perspective depth (0..1, as stored in the depth buffer) to distance along the view axis. */
export function linearizeDepth(d: number, near: number, far: number): number {
  const z = d * 2 - 1;
  return (2 * near * far) / (far + near - z * (far - near));
}

/** Builds a coverage mask (summed-area table) from a boolean coverage array of cells. */
export function buildMask(covered: Uint8Array, w: number, h: number, viewW: number, viewH: number): Mask {
  const sat = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      rowSum += covered[y * w + x] ? 1 : 0;
      sat[(y + 1) * (w + 1) + (x + 1)] = sat[y * (w + 1) + (x + 1)] + rowSum;
    }
  }
  return { w, h, sx: w / viewW, sy: h / viewH, sat };
}

/** Fraction (0..1) of the CSS-pixel rectangle that lies over covered cells. */
export function maskCoverage(mask: Mask, x: number, y: number, w: number, h: number): number {
  const x0 = Math.max(0, Math.min(mask.w, Math.floor(x * mask.sx)));
  const y0 = Math.max(0, Math.min(mask.h, Math.floor(y * mask.sy)));
  const x1 = Math.max(x0, Math.min(mask.w, Math.ceil((x + w) * mask.sx)));
  const y1 = Math.max(y0, Math.min(mask.h, Math.ceil((y + h) * mask.sy)));
  const area = (x1 - x0) * (y1 - y0);
  if (area <= 0) return 0;
  const s = mask.w + 1;
  const sum = mask.sat[y1 * s + x1] - mask.sat[y0 * s + x1] - mask.sat[y1 * s + x0] + mask.sat[y0 * s + x0];
  return sum / area;
}

interface Box { x: number; y: number; w: number; h: number }

const overlaps = (a: Box, b: Box, pad: number): boolean =>
  a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

/** True if the segment (x1,y1)-(x2,y2) passes through the rectangle (slab method). */
export function segmentHitsBox(x1: number, y1: number, x2: number, y2: number, b: Box): boolean {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - b.x, b.x + b.w - x1, y1 - b.y, b.y + b.h - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

/** Point on the box edge closest to (px,py). */
function edgePoint(b: Box, px: number, py: number): [number, number] {
  const cx = Math.min(Math.max(px, b.x), b.x + b.w);
  const cy = Math.min(Math.max(py, b.y), b.y + b.h);
  return [cx, cy];
}

export function placeLabels(inputs: LabelInput[], mask: Mask | null, opt: LayoutOptions): LabelOutput[] {
  const sorted = [...inputs].sort((a, b) => b.importance - a.importance || (a.id < b.id ? -1 : 1));
  const accepted: Box[] = [];
  const out: LabelOutput[] = [];
  const cxView = opt.viewW / 2, cyView = opt.viewH / 2;

  const valid = (box: Box, input: LabelInput): boolean => {
    if (box.x < opt.margin || box.y < opt.margin || box.x + box.w > opt.viewW - opt.margin || box.y + box.h > opt.viewH - opt.margin) return false;
    if (mask && maskCoverage(mask, box.x, box.y, box.w, box.h) > opt.maxCoverage) return false;
    for (const other of accepted) if (overlaps(box, other, opt.pad)) return false;
    const [ex, ey] = edgePoint(box, input.ax, input.ay);
    for (const other of accepted) if (segmentHitsBox(input.ax, input.ay, ex, ey, other)) return false;
    return true;
  };

  for (const input of sorted) {
    if (out.length >= opt.maxLabels) break;
    if (input.ax < 0 || input.ay < 0 || input.ax > opt.viewW || input.ay > opt.viewH) continue;
    let chosen: Box | null = null;

    // Keep the previous position when it is still valid: labels do not jump around while the camera moves.
    if (input.prevDx !== undefined && input.prevDy !== undefined) {
      const b: Box = { x: input.ax + input.prevDx - input.w / 2, y: input.ay + input.prevDy - input.h / 2, w: input.w, h: input.h };
      if (valid(b, input)) chosen = b;
    }
    if (!chosen) {
      // Prefer directions that point away from the middle of the view (outwards, over empty background).
      const base = Math.atan2(input.ay - cyView, input.ax - cxView);
      search:
      for (const r of opt.radii) {
        for (let k = 0; k < opt.directions; k++) {
          const sign = k % 2 === 0 ? 1 : -1;
          const step = Math.ceil(k / 2);
          const ang = base + sign * step * ((Math.PI * 2) / opt.directions);
          const dx = Math.cos(ang), dy = Math.sin(ang);
          const bx = input.ax + dx * r - (dx < -0.3 ? input.w : dx > 0.3 ? 0 : input.w / 2);
          const by = input.ay + dy * r - (dy < -0.3 ? input.h : dy > 0.3 ? 0 : input.h / 2);
          const b: Box = { x: bx, y: by, w: input.w, h: input.h };
          if (valid(b, input)) { chosen = b; break search; }
        }
      }
    }
    if (!chosen) continue;
    accepted.push(chosen);
    const [lx, ly] = edgePoint(chosen, input.ax, input.ay);
    out.push({ id: input.id, text: input.text, x: chosen.x, y: chosen.y, w: chosen.w, h: chosen.h, ax: input.ax, ay: input.ay, lx, ly, opacity: input.fade });
  }
  return out;
}

/** Smooth 0..1 fade between two distances (1 near, 0 far). */
export function distanceFade(distance: number, fullUntil: number, goneAt: number): number {
  if (distance <= fullUntil) return 1;
  if (distance >= goneAt) return 0;
  const t = (distance - fullUntil) / (goneAt - fullUntil);
  return 1 - t * t * (3 - 2 * t);
}

/** Level of detail by zoom: how many labels may be shown and how large an object must appear (in pixels) to get one. */
export function labelBudget(zoom: 'body' | 'region' | 'structure' | 'detail'): { maxLabels: number; minPixels: number } {
  switch (zoom) {
    case 'body': return { maxLabels: 12, minPixels: 90 };
    case 'region': return { maxLabels: 24, minPixels: 40 };
    case 'structure': return { maxLabels: 16, minPixels: 22 };
    default: return { maxLabels: 30, minPixels: 10 };
  }
}
