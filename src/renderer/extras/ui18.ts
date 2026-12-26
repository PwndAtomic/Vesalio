// Small helpers shared by the 1.8 features (v18.ts, offline.ts, a11y.ts): text in the chosen language, local storage as JSON, element builder, short message, window.
export const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
export const T = (a: string, b: string): string => (isNl() ? a : b);
export const readJson = <V,>(k: string, fallback: V): V => { try { const raw = localStorage.getItem(k); return raw ? (JSON.parse(raw) as V) : fallback; } catch { return fallback; } };
export const writeJson = (k: string, v: unknown): boolean => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function toast(msg: string): void {
  document.querySelector('.ex18-toast')?.remove();
  const t = el('div', 'ex18-toast', msg);
  t.setAttribute('role', 'status');
  document.body.appendChild(t);
  window.setTimeout(() => t.remove(), 2800);
}

/** A window with a title and a close button; Esc and a click next to it close it. Returns the close function. */
export function modal(title: string, build: (body: HTMLElement, foot: HTMLElement, close: () => void) => void, wide = false, onClose?: () => void): () => void {
  const back = el('div', 'ex18-back');
  const box = el('div', 'ex18-box glass' + (wide ? ' wide' : ''));
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
  const head = el('div', 'ex18-head');
  head.appendChild(el('h2', '', title));
  const x = el('button', 'ex18-x', '\u00d7'); x.type = 'button'; x.setAttribute('aria-label', T('Sluiten', 'Close'));
  head.appendChild(x);
  const body = el('div', 'ex18-body'); const foot = el('div', 'ex18-foot');
  box.append(head, body, foot);
  back.appendChild(box);
  const prevFocus = document.activeElement as HTMLElement | null;
  let closed = false;
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = (): void => { if (closed) return; closed = true; window.removeEventListener('keydown', onKey, true); back.remove(); try { prevFocus?.focus(); } catch { /* ignore */ } onClose?.(); };
  window.addEventListener('keydown', onKey, true);
  x.addEventListener('click', close);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  build(body, foot, close);
  if (!foot.childNodes.length) foot.remove();
  document.body.appendChild(back);
  x.focus();
  return close;
}
