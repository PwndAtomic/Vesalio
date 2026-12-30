// Touch fixes in front of the viewer's own pointer handlers (viewer/engine.ts listens to pointerdown and pointerup on the canvas, not to pointercancel). Touch only; the mouse is not touched.
// - After a gesture with two fingers (a pinch, a two-finger move) the lifting of the fingers must not count as a tap: no accidental selection. The viewer still gets a pointerup (so turning and pinching end
//   properly, OrbitControls too), but at a place far away from where the finger came down, so it sees a drag and not a tap.
// - A finger is never perfectly still: a tap that moved 6 to 10 px within 350 ms is passed on at the place where the finger came down (the viewer itself accepts 5 px).
// - pointercancel (the system takes over a touch) ends the gesture without a tap.
// - Forgiving tap: when nothing was selected before a tap and the tap selected nothing, rays are cast at 8 spots 10 to 14 px around the finger. If the front-most hit there is not a bone (nerves, vessels,
//   ligaments ...), the viewer is handed a tap at that spot and selects it as for a normal tap. A tap that was meant to clear a selection never becomes a new selection.
// - Choice menu: a long press (0.5 s, finger still) lists up to 6 structures under the finger, front to back, when there are at least two. Not with the new phone layer (html.m2), which has its own menu.
// The viewer is reached through window.__vesalioEngine; when something it needs is missing, the added parts do nothing. Events made here are not trusted, so this script ignores them.
import * as THREE from 'three';

const TAP_PX = 10;
const TAP_MS = 350;
const LONG_MS = 520;
const NEAR: ReadonlyArray<readonly [number, number]> = [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, 10], [10, -10], [-10, -10]];

interface EntryLite { id: string; layer: string; pickable: boolean; meshes: THREE.Mesh[]; structure: { latin: string; dutch: string } }
interface EngineLite {
  raycaster?: THREE.Raycaster; camera?: THREE.PerspectiveCamera; renderer?: THREE.WebGLRenderer; entries?: Map<string, EntryLite>;
  isMoveMode?: () => boolean; quizMode?: boolean; cancelTapGesture?: () => void;
  getSelectionId?: () => string | null; focusTarget?: (t: unknown) => void;
  onPointerDown?: (e: PointerEvent) => void; onPointerUp?: (e: PointerEvent) => void;
}
interface Hit { id: string; layer: string; latin: string; dutch: string }
interface Down { x: number; y: number; t: number; sel: string | null | undefined }

const engineNow = (): EngineLite | null => (window as unknown as { __vesalioEngine?: EngineLite }).__vesalioEngine ?? null;

/** The structures under a point of the screen, front to back (each one once). */
function hitsAt(eng: EngineLite, x: number, y: number): Hit[] {
  const canvas = eng.renderer?.domElement;
  if (!canvas || !eng.raycaster || !eng.camera || !eng.entries) return [];
  const r = canvas.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return [];
  eng.raycaster.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), eng.camera);
  const list: THREE.Object3D[] = [];
  for (const e of eng.entries.values()) { if (!e.pickable) continue; for (const m of e.meshes) if (m.visible) list.push(m); }
  const out: Hit[] = [];
  const seen = new Set<string>();
  for (const h of eng.raycaster.intersectObjects(list, false)) {
    const id = String(h.object.userData.entryId);
    if (seen.has(id)) continue;
    seen.add(id);
    const en = eng.entries.get(id);
    if (en) out.push({ id, layer: en.layer, latin: en.structure.latin, dutch: en.structure.dutch });
    if (out.length >= 6) break;
  }
  return out;
}

/** A tap handed to the viewer's own handlers (no OrbitControls involved), as if the finger had touched here. */
function tapAt(eng: EngineLite, canvas: HTMLElement, x: number, y: number): void {
  const make = (type: string): PointerEvent => {
    const ev = new PointerEvent(type, { pointerId: 4242, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerdown' ? 1 : 0, clientX: x, clientY: y });
    Object.defineProperty(ev, 'target', { value: canvas });
    return ev;
  };
  try { eng.onPointerDown?.(make('pointerdown')); eng.onPointerUp?.(make('pointerup')); } catch { /* the viewer works differently here: nothing happens */ }
}

function closePicker(): void { document.querySelectorAll('.tg-picker').forEach(e=>e.remove()); }

function showPicker(eng: EngineLite, hits: Hit[], x: number, y: number): void {
  closePicker();
  const nl = (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
  const box = document.createElement('div');
  box.className = 'tg-picker';
  box.setAttribute('role', 'menu');
  box.style.cssText = 'position:fixed;z-index:2500;min-width:200px;max-width:min(320px,calc(100vw - 16px));padding:6px;border-radius:16px;background:var(--glass-strong,rgba(20,24,31,.97));color:var(--text,#fff);box-shadow:0 10px 30px rgba(0,0,0,.45);font:14px system-ui,sans-serif';
  box.style.left = Math.min(Math.max(8, x - 100), window.innerWidth - 220) + 'px';
  box.style.top = Math.min(Math.max(8, y - 60), window.innerHeight - 56 * hits.length - 60) + 'px';
  const head = document.createElement('div');
  head.textContent = nl ? 'Onder je vinger' : 'Under your finger';
  head.style.cssText = 'padding:6px 10px;font-size:12px;opacity:.65';
  box.appendChild(head);
  for (const h of hits) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.textContent = h.dutch && h.dutch !== h.latin && nl ? h.dutch : h.latin;
    b.style.cssText = 'display:block;width:100%;min-height:48px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer';
    b.addEventListener('click', () => { closePicker(); eng.focusTarget?.({ kind: 'structure', id: h.id }); });
    box.appendChild(b);
  }
  const scrim = document.createElement('div');
  scrim.className = 'tg-picker';
  scrim.style.cssText = 'position:fixed;inset:0;z-index:2499';
  scrim.addEventListener('pointerdown', closePicker);
  document.body.append(scrim, box);
}

export function installTouchGuard(): void {
  if (typeof window === 'undefined' || typeof PointerEvent === 'undefined') return;
  const down = new Map<number, Down>();
  const longPressed = new Set<number>();
  let multi = false;
  let generation = 0;
  const blocked = () => document.hidden || !!document.querySelector('.vs-mobile-tour,.tour-overlay,.modal-backdrop,.m2-sheet,.vs-mw,.crs-sheet,.tl-sheet') || !!engineNow()?.quizMode;
  let longTimer = 0;
  const onCanvas = (t: EventTarget | null): boolean => t instanceof HTMLCanvasElement && t.classList.contains('viewer-canvas');
  const clearLong = (): void => { window.clearTimeout(longTimer); longTimer = 0; };

  const pass = (target: EventTarget, e: PointerEvent, x: number, y: number): void => {
    target.dispatchEvent(new PointerEvent('pointerup', {
      pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, button: e.button, buttons: 0,
      clientX: x, clientY: y, screenX: e.screenX, screenY: e.screenY, bubbles: true, cancelable: true, composed: true,
    }));
  };

  window.addEventListener('pointerdown', (e) => {
    if(e.isTrusted)generation++;
    if (!e.isTrusted || e.pointerType !== 'touch' || !onCanvas(e.target) || engineNow()?.isMoveMode?.()) return;
    const eng = engineNow();
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), sel: eng?.getSelectionId ? eng.getSelectionId() : undefined });
    if (down.size > 1) { multi = true; clearLong(); return; }
    clearLong();
    const x = e.clientX, y = e.clientY;
    longTimer = window.setTimeout(() => {
      longTimer = 0;
      if (down.size !== 1 || multi || blocked()) return;
      const en = engineNow();
      if (!en) return;
      const hits = hitsAt(en, x, y);
      if (document.documentElement.classList.contains('m2') && hits.length) {
        longPressed.add(e.pointerId);
        window.dispatchEvent(new CustomEvent('vesalio:mobile-context',{detail:hits}));
      } else if (hits.length >= 2) { longPressed.add(e.pointerId); showPicker(en, hits, x, y); }
    }, LONG_MS);
  }, true);

  window.addEventListener('pointermove', (e) => {
    const d = down.get(e.pointerId);
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_PX) {clearLong();generation++;}
  }, true);

  window.addEventListener('pointerup', (e) => {
    if (!e.isTrusted || e.pointerType !== 'touch') return;
    clearLong();
    const d = down.get(e.pointerId);
    const held = longPressed.delete(e.pointerId);
    if (!d) return;
    down.delete(e.pointerId);
    const last = down.size === 0;
    const wasMulti = multi;
    if (last) multi = false;
    if (!e.target || !onCanvas(e.target)) return;
    const canvas = e.target as HTMLCanvasElement;
    if (wasMulti || held) { e.stopPropagation(); pass(canvas, e, e.clientX + 10000, e.clientY + 10000); return; }
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    const quick = performance.now() - d.t < TAP_MS;
    if (moved > 5 && moved <= TAP_PX && quick) { e.stopPropagation(); pass(canvas, e, d.x, d.y); }
    // forgiving tap: nothing was selected before, the tap selected nothing, a small structure lies right next to the finger
    if (moved <= TAP_PX && quick && d.sel === null && !blocked()) {
      const ticket=generation, original=engineNow();
      window.setTimeout(() => {
        const eng = engineNow();
        if (ticket!==generation || original!==eng || blocked() || !canvas.isConnected || !eng || !eng.getSelectionId || eng.getSelectionId() !== null) return;
        for (const [dx, dy] of NEAR) {
          const front = hitsAt(eng, d.x + dx, d.y + dy)[0];
          if (front && front.layer !== 'skeleton') { tapAt(eng, canvas, d.x + dx, d.y + dy); return; }
        }
      }, 90);
    }
  }, true);

  window.addEventListener('pointercancel', (e) => {
    generation++;clearLong();
    if(down.has(e.pointerId))engineNow()?.cancelTapGesture?.();
    down.delete(e.pointerId);longPressed.delete(e.pointerId);
    if (down.size === 0) multi = false;
  }, true);
  const reset=()=>{generation++;clearLong();down.clear();longPressed.clear();multi=false;engineNow()?.cancelTapGesture?.();};
  window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
}
