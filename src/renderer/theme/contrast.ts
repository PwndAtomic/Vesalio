// WCAG 2.x contrast helpers (pure).
export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function luminance([r, g, b]: RGB): number {
  const f = (v: number): number => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrastRatio(a: RGB, b: RGB): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Colour `fg` with opacity `alpha` composited over `bg`. */
export function blend(fg: RGB, alpha: number, bg: RGB): RGB {
  return [Math.round(fg[0] * alpha + bg[0] * (1 - alpha)), Math.round(fg[1] * alpha + bg[1] * (1 - alpha)), Math.round(fg[2] * alpha + bg[2] * (1 - alpha))];
}
